/**
 * Firestore security-rule tests for CHAYON.
 *
 * Run with the emulator:
 *   npm run test:rules
 *
 * Covers the Spark-plan security model: customers can only touch their own
 * profile and orders, anonymous guests own their orders but cannot create a
 * profile, nobody can rewrite totals, payments or statuses from the client,
 * and only staff manage products. There are no orderLookups / orderRequests /
 * rateLimits collections any more. Orders are the single source of truth.
 */
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'

const PROJECT_ID = 'demo-chaion'
const CUSTOMER_A = 'customer-a'
const CUSTOMER_B = 'customer-b'
const ADMIN = 'admin-uid'
const SUPER_ADMIN = 'super-admin-uid'
const DELIVERY = 'delivery-uid'

const deployedSource = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')
// Exercise the proposed callable-only policy in memory. The checked-in Spark
// rules remain the default until both backend and frontend are rolled out.
const trusted = process.env.TEST_TRUSTED_CHECKOUT === 'true'
const rules = trusted
  ? deployedSource.replace('allow create: if isSignedIn() && isNewOrder(orderNumber);', 'allow create: if false;')
  : deployedSource
if (trusted && rules === deployedSource) throw new Error('Recheck the cutover against current rules')
const assertCreation = trusted ? assertFails : assertSucceeds
const port = Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':').pop() || 8080)

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { rules, host: '127.0.0.1', port },
})

let passed = 0
let failed = 0

async function check(name, assertion) {
  try {
    await assertion()
    passed += 1
    console.log(`  PASS  ${name}`)
  } catch (error) {
    failed += 1
    console.error(`  FAIL  ${name}\n        ${error.message}`)
  }
}

await testEnv.clearFirestore()

// Seed data with rules disabled, exactly as the trusted back office would.
await testEnv.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore()

  await setDoc(doc(db, 'products', 'doodh-patti'), {
    name: 'Doodh Patti',
    price: 150,
    isAvailable: true,
    isActive: true,
  })
  await setDoc(doc(db, 'products', 'karak-chai'), {
    name: 'Karak Chai',
    price: 180,
    isAvailable: true,
    isActive: true,
  })
  await setDoc(doc(db, 'products', 'hidden-tea'), {
    name: 'Hidden Tea',
    price: 200,
    isAvailable: true,
    isActive: false,
  })
  await setDoc(doc(db, 'settings', 'store'), {
    businessName: 'CHAYON',
    contactPhone: '03291018591',
    deliveryCharge: 0,
    minimumOrder: 0,
    openingTime: '09:00',
    closingTime: '23:00',
    isOrderingOpen: true,
  })
  await setDoc(doc(db, 'users', CUSTOMER_A), {
    uid: CUSTOMER_A,
    name: 'Ayesha Khan',
    email: 'ayesha@example.com',
    phone: '03001234567',
    role: 'CUSTOMER',
  })
  await setDoc(doc(db, 'users', CUSTOMER_B), {
    uid: CUSTOMER_B,
    name: 'Bilal Ahmed',
    email: 'bilal@example.com',
    phone: '03007654321',
    role: 'CUSTOMER',
  })
  await setDoc(doc(db, 'orders', 'CO-260101-AAAA'), {
    orderId: 'CO-260101-AAAA',
    orderNumber: 'CO-260101-AAAA',
    customerId: CUSTOMER_A,
    customerName: 'Ayesha Khan',
    phone: '+923001234567',
    orderStatus: 'NEW',
    paymentStatus: 'UNPAID',
    subtotal: 300,
    deliveryCharge: 0,
    total: 300,
    assignedTo: null,
    items: [],
  })
  await setDoc(doc(db, 'orders', 'CO-260101-BBBB'), {
    orderId: 'CO-260101-BBBB',
    orderNumber: 'CO-260101-BBBB',
    customerId: CUSTOMER_B,
    customerName: 'Bilal Ahmed',
    phone: '+923007654321',
    orderStatus: 'READY',
    paymentStatus: 'UNPAID',
    subtotal: 180,
    deliveryCharge: 0,
    total: 180,
    assignedTo: DELIVERY,
    items: [],
  })
  await setDoc(doc(db, 'orders', 'CO-260101-GGGG'), {
    orderId: 'CO-260101-GGGG',
    orderNumber: 'CO-260101-GGGG',
    customerId: null,
    customerName: 'Guest Customer',
    phone: '+923009999999',
    orderStatus: 'NEW',
    paymentStatus: 'UNPAID',
    subtotal: 150,
    deliveryCharge: 0,
    total: 150,
    assignedTo: null,
    items: [],
  })
  await setDoc(doc(db, 'orders', 'CO-260101-CCCC'), {
    orderId: 'CO-260101-CCCC',
    orderNumber: 'CO-260101-CCCC',
    customerId: CUSTOMER_B,
    customerName: 'Bilal Ahmed',
    phone: '+923007654321',
    orderStatus: 'READY',
    paymentStatus: 'UNPAID',
    subtotal: 360,
    deliveryCharge: 0,
    total: 360,
    assignedTo: 'another-delivery-uid',
    items: [],
  })
  await setDoc(doc(db, 'adminPushSubscriptions', 'other-admin-subscription'), {
    uid: 'other-admin-uid',
    endpoint: 'https://push.example.com/other-admin',
    keys: { p256dh: 'other-p256dh-key', auth: 'other-auth-key' },
    userAgent: 'Other admin browser',
    createdAt: Timestamp.now(),
  })
})

const guest = testEnv.unauthenticatedContext().firestore()
const customerA = testEnv
  .authenticatedContext(CUSTOMER_A, { role: 'CUSTOMER', email: 'ayesha@example.com' })
  .firestore()
const customerB = testEnv
  .authenticatedContext(CUSTOMER_B, { role: 'CUSTOMER', email: 'bilal@example.com' })
  .firestore()
const anonymous = testEnv.authenticatedContext('anonymous-uid', { role: 'CUSTOMER' }).firestore()
const newAccount = testEnv
  .authenticatedContext('new-account', { email: 'new@example.com' })
  .firestore()
const admin = testEnv.authenticatedContext(ADMIN, { role: 'ADMIN' }).firestore()
const superAdmin = testEnv
  .authenticatedContext(SUPER_ADMIN, { role: 'SUPER_ADMIN' })
  .firestore()
const delivery = testEnv.authenticatedContext(DELIVERY, { role: 'DELIVERY_STAFF' }).firestore()

function orderPayload(orderNumber, customerId = CUSTOMER_A, overrides = {}) {
  return {
    orderId: orderNumber,
    orderNumber,
    customerId,
    customerName: 'Ayesha Khan',
    phone: '+923001234567',
    building: 'Al Ghaffar Mall',
    floor: '3rd Floor',
    officeOrShop: 'Office 302',
    deliveryInstructions: null,
    items: [
      {
        productId: 'doodh-patti',
        name: 'Doodh Patti',
        quantity: 2,
        sugar: 'normal',
        strength: 'normal',
        unitPrice: 150,
        lineTotal: 300,
      },
    ],
    itemCount: 2,
    subtotal: 300,
    deliveryCharge: 50,
    total: 350,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    orderStatus: 'NEW',
    assignedTo: null,
    assignedToName: null,
    statusHistory: [{ status: 'NEW', at: Timestamp.now(), by: 'customer' }],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

function pushSubscription(uid, overrides = {}) {
  return {
    uid,
    endpoint: `https://push.example.com/${uid}`,
    keys: { p256dh: 'test-p256dh-key', auth: 'test-auth-key' },
    userAgent: 'Rules test browser',
    createdAt: serverTimestamp(),
    ...overrides,
  }
}

console.log('\nPublic catalog')
await check('guest can read an active product', () =>
  assertSucceeds(getDoc(doc(guest, 'products', 'doodh-patti'))),
)
await check('guest can list active products only', () =>
  assertSucceeds(getDocs(query(collection(guest, 'products'), where('isActive', '==', true)))),
)
await check('guest cannot read a hidden product', () =>
  assertFails(getDoc(doc(guest, 'products', 'hidden-tea'))),
)
await check('guest cannot list hidden products', () =>
  assertFails(getDocs(query(collection(guest, 'products'), where('isActive', '==', false)))),
)
await check('guest cannot create a product', () =>
  assertFails(
    setDoc(doc(guest, 'products', 'free-tea'), {
      name: 'Free Tea',
      price: 0,
      isAvailable: true,
      isActive: true,
    }),
  ),
)
await check('customer cannot change a price', () =>
  assertFails(updateDoc(doc(customerA, 'products', 'doodh-patti'), { price: 1 })),
)
await check('admin can update a product', () =>
  assertSucceeds(updateDoc(doc(admin, 'products', 'karak-chai'), { price: 190 })),
)
await check('admin can read a hidden product', () =>
  assertSucceeds(getDoc(doc(admin, 'products', 'hidden-tea'))),
)

console.log('\nSettings')
await check('guest can read store settings', () =>
  assertSucceeds(getDoc(doc(guest, 'settings', 'store'))),
)
await check('customer cannot change settings', () =>
  assertFails(updateDoc(doc(customerA, 'settings', 'store'), { deliveryCharge: 50 })),
)
await check('admin can change settings', () =>
  assertSucceeds(
    updateDoc(doc(admin, 'settings', 'store'), {
      businessName: 'CHAYON',
      deliveryCharge: 50,
      minimumOrder: 0,
    }),
  ),
)

console.log('\nProfiles')
await check('customer can read their own profile', () =>
  assertSucceeds(getDoc(doc(customerA, 'users', CUSTOMER_A))),
)
await check('anonymous session cannot read a profile', () =>
  assertFails(getDoc(doc(anonymous, 'users', CUSTOMER_A))),
)
await check("customer cannot read another customer's profile", () =>
  assertFails(getDoc(doc(customerA, 'users', CUSTOMER_B))),
)
await check('customer can update their own name and phone', () =>
  assertSucceeds(
    updateDoc(doc(customerA, 'users', CUSTOMER_A), { name: 'Ayesha K.', phone: '03001112222' }),
  ),
)
await check('customer cannot change their own role', () =>
  assertFails(updateDoc(doc(customerA, 'users', CUSTOMER_A), { role: 'ADMIN' })),
)
await check('a real account can create their own CUSTOMER profile', () =>
  assertSucceeds(
    setDoc(doc(newAccount, 'users', 'new-account'), {
      uid: 'new-account',
      name: 'New User',
      email: 'new@example.com',
      phone: '03001230000',
      role: 'CUSTOMER',
      createdAt: serverTimestamp(),
    }),
  ),
)
await check('anonymous session cannot create a profile', () =>
  assertFails(
    setDoc(doc(anonymous, 'users', 'anonymous-uid'), {
      uid: 'anonymous-uid',
      name: 'Guest User',
      phone: '03001230000',
      role: 'CUSTOMER',
    }),
  ),
)
await check('new signup cannot self-assign ADMIN', () =>
  assertFails(
    setDoc(doc(testEnv.authenticatedContext('new-admin', { email: 'x@example.com' }).firestore(), 'users', 'new-admin'), {
      uid: 'new-admin',
      name: 'New Admin',
      email: 'x@example.com',
      phone: '',
      role: 'ADMIN',
    }),
  ),
)
await check('customer cannot delete their profile', () =>
  assertFails(deleteDoc(doc(customerA, 'users', CUSTOMER_A))),
)
await check('admin can read any profile', () =>
  assertSucceeds(getDoc(doc(admin, 'users', CUSTOMER_B))),
)

console.log('\nOrder creation')
const sample = orderPayload('CO-260101-QQQQ').items[0]
const createQuote = overrides => setDoc(doc(customerA, 'orders', 'CO-260101-QQQQ'),
  orderPayload('CO-260101-QQQQ', CUSTOMER_A, overrides))
for (const [reason, overrides] of [
  ['underpriced second item', { items: [sample, { ...sample, unitPrice: 1, lineTotal: 2 }],
    itemCount: 4, subtotal: 302, total: 352 }],
  ['wrong multi-item subtotal', { items: [sample, sample], itemCount: 4, subtotal: 301, total: 351 }],
  ['invalid last line', { items: [...Array(19).fill(sample), { ...sample, lineTotal: 2 }],
    itemCount: 40, subtotal: 6000, total: 6050 }],
  ['waived delivery', { deliveryCharge: 0, total: 300 }],
  ['inflated delivery', { deliveryCharge: 80, total: 380 }],
  ['false subtotal', { subtotal: 301, total: 351 }],
  ['false quantity', { itemCount: 3 }],
  ['false line total', { items: [{ ...sample, lineTotal: 200 }], subtotal: 200, total: 250 }],
  ['forged price', { items: [{ ...sample, unitPrice: 1, lineTotal: 2 }], subtotal: 2, total: 52 }],
  ['hidden product', { items: [{ ...sample, productId: 'hidden-tea', name: 'Hidden Tea',
    unitPrice: 200, lineTotal: 400 }], subtotal: 400, total: 450 }],
]) {
  await check('rejects ' + reason, () => assertFails(createQuote(overrides)))
}
const storeRef = doc(admin, 'settings', 'store')
await testEnv.withSecurityRulesDisabled(async context => {
  const ref = doc(context.firestore(), 'settings', 'store')
  const saved = (await getDoc(ref)).data()
  await deleteDoc(ref)
  try {
    await check('launch defaults reject a nonzero delivery charge', () => assertFails(createQuote({})))
    await check('launch defaults still reject stale prices', () => assertFails(createQuote({
      items: [{ ...sample, unitPrice: 1, lineTotal: 2 }], subtotal: 2, deliveryCharge: 0, total: 2,
    })))
    const number = 'CO-260101-ZZ10'
    await check('launch defaults allow anonymous checkout with zero delivery', () =>
      assertCreation(setDoc(doc(anonymous, 'orders', number),
        orderPayload(number, 'anonymous-uid', { deliveryCharge: 0, total: 300 }))))
  } finally {
    await setDoc(ref, saved)
  }
})
await updateDoc(storeRef, { minimumOrder: 301 })
await check('rejects below minimum', () => assertFails(createQuote({})))
await updateDoc(storeRef, { minimumOrder: 0, isOrderingOpen: false })
await check('rejects while paused', () => assertFails(createQuote({})))
await updateDoc(storeRef, { isOrderingOpen: true })
const fullCart = Array.from({ length: 20 }, (_, index) => ({
  ...sample, productId: 'tea-' + index, name: 'Tea ' + index,
}))
await testEnv.withSecurityRulesDisabled(async context => {
  const db = context.firestore()
  await Promise.all(fullCart.map(line => setDoc(doc(db, 'products', line.productId), {
    name: line.name, price: line.unitPrice, isActive: true, isAvailable: true,
  })))
})
await check('supports 20 distinct cart lines', () => assertCreation(createQuote({
  items: fullCart, itemCount: 40, subtotal: 6000, total: 6050,
})))
await check(trusted ? 'direct customer creation blocked' : 'customer can create their own order', () =>
  assertCreation(setDoc(doc(customerA, 'orders', 'CO-260101-DDDD'), orderPayload('CO-260101-DDDD'))),
)
await check('customer cannot overwrite an existing order', () =>
  assertFails(setDoc(doc(customerA, 'orders', 'CO-260101-DDDD'), orderPayload('CO-260101-DDDD'))),
)
await check('guest cannot create an order', () =>
  assertFails(
    setDoc(doc(guest, 'orders', 'CO-260101-EEEE'), orderPayload('CO-260101-EEEE', 'someone-else')),
  ),
)
await check(trusted ? 'direct guest creation blocked' : 'anonymous guest session can create their own order', () =>
  assertCreation(
    setDoc(doc(anonymous, 'orders', 'CO-260101-JJJJ'), orderPayload('CO-260101-JJJJ', 'anonymous-uid')),
  ),
)
await check('customer cannot create an order for another customer', () =>
  assertFails(
    setDoc(doc(customerA, 'orders', 'CO-260101-EEEE'), orderPayload('CO-260101-EEEE', CUSTOMER_B)),
  ),
)
await check('a new order cannot start as delivered', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, { orderStatus: 'DELIVERED' }),
    ),
  ),
)
await check('a new order cannot be created already paid', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, { paymentStatus: 'PAID' }),
    ),
  ),
)
await check('a new order cannot use a payment method other than COD', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, { paymentMethod: 'CARD' }),
    ),
  ),
)
await check('order total must match subtotal and delivery', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, { total: 1 }),
    ),
  ),
)
await check('order total must be greater than zero', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, {
        subtotal: 0,
        deliveryCharge: 0,
        total: 0,
        itemCount: 0,
      }),
    ),
  ),
)
await check('an order needs at least one item', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, { items: [] }),
    ),
  ),
)
await check('an order cannot carry more than 20 lines', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, {
        items: Array.from({ length: 21 }, (_, index) => ({
          productId: `tea-${index}`,
          name: 'Tea',
          quantity: 1,
          sugar: 'normal',
          strength: 'normal',
          unitPrice: 1,
          lineTotal: 1,
        })),
      }),
    ),
  ),
)
await check('an order number must match its document id', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-XXXX', CUSTOMER_A),
    ),
  ),
)
await check('a phone number must be present', () =>
  assertFails(
    setDoc(
      doc(customerA, 'orders', 'CO-260101-FFFF'),
      orderPayload('CO-260101-FFFF', CUSTOMER_A, { phone: '' }),
    ),
  ),
)

console.log('\nOrder reads')
await check('guest cannot list all orders', () =>
  assertFails(getDocs(collection(guest, 'orders'))),
)
await check('guest cannot read a single order', () =>
  assertFails(getDoc(doc(guest, 'orders', 'CO-260101-AAAA'))),
)
await check('second customer cannot read first customer order', () =>
  assertFails(getDoc(doc(customerB, 'orders', 'CO-260101-AAAA'))),
)
await check('customer can read their own order', () =>
  assertSucceeds(getDoc(doc(customerA, 'orders', 'CO-260101-AAAA'))),
)
await check("customer cannot read another customer's order", () =>
  assertFails(getDoc(doc(customerA, 'orders', 'CO-260101-BBBB'))),
)
await check('customer can list only their own orders', () =>
  assertSucceeds(
    getDocs(query(collection(customerA, 'orders'), where('customerId', '==', CUSTOMER_A))),
  ),
)
await check("customer cannot list another customer's orders", () =>
  assertFails(
    getDocs(query(collection(customerA, 'orders'), where('customerId', '==', CUSTOMER_B))),
  ),
)
await check('a missing order number reads as null (number probing)', async () => {
  const snapshot = await getDoc(doc(customerA, 'orders', 'CO-260101-ZZZZ'))
  if (snapshot.exists()) throw new Error('Expected a missing document')
})
await check('admin can read any order', () =>
  assertSucceeds(getDoc(doc(admin, 'orders', 'CO-260101-BBBB'))),
)
await check('customer cannot delete an order', () =>
  assertFails(deleteDoc(doc(customerA, 'orders', 'CO-260101-AAAA'))),
)
await check('admin cannot delete an order either', () =>
  assertFails(deleteDoc(doc(admin, 'orders', 'CO-260101-AAAA'))),
)

console.log('\nOrder updates')
await check('admin can accept an order', () =>
  assertSucceeds(
    updateDoc(doc(admin, 'orders', 'CO-260101-AAAA'), {
      orderStatus: 'ACCEPTED',
      statusHistory: [],
      updatedAt: new Date(),
    }),
  ),
)
await check('admin can assign delivery', () =>
  assertSucceeds(
    updateDoc(doc(admin, 'orders', 'CO-260101-AAAA'), {
      assignedTo: DELIVERY,
      assignedToName: 'Delivery',
    }),
  ),
)
await check('customer cannot change an order total', () =>
  assertFails(updateDoc(doc(customerA, 'orders', 'CO-260101-AAAA'), { total: 1 })),
)
await check('customer cannot change payment status', () =>
  assertFails(updateDoc(doc(customerA, 'orders', 'CO-260101-AAAA'), { paymentStatus: 'PAID' })),
)
await check('customer cannot change order status', () =>
  assertFails(updateDoc(doc(customerA, 'orders', 'CO-260101-AAAA'), { orderStatus: 'DELIVERED' })),
)
await check('customer cannot assign themselves as delivery staff', () =>
  assertFails(updateDoc(doc(customerA, 'orders', 'CO-260101-AAAA'), { assignedTo: CUSTOMER_A })),
)
await check('admin cannot write an unknown status', () =>
  assertFails(updateDoc(doc(admin, 'orders', 'CO-260101-AAAA'), { orderStatus: 'TEAPOT' })),
)

console.log('\nDelivery staff')
await check('delivery staff can read an order assigned to them', () =>
  assertSucceeds(getDoc(doc(delivery, 'orders', 'CO-260101-BBBB'))),
)
await check("delivery staff cannot read another staff member's order", () =>
  assertFails(getDoc(doc(delivery, 'orders', 'CO-260101-CCCC'))),
)
await check('delivery staff cannot read an unassigned guest order', () =>
  assertFails(getDoc(doc(delivery, 'orders', 'CO-260101-GGGG'))),
)
await check('delivery staff cannot accept orders (admin-only transition)', () =>
  assertFails(
    updateDoc(doc(delivery, 'orders', 'CO-260101-BBBB'), {
      orderStatus: 'ACCEPTED',
      statusHistory: [],
      updatedAt: new Date(),
    }),
  ),
)
await check('delivery staff can mark their order out for delivery', () =>
  assertSucceeds(
    updateDoc(doc(delivery, 'orders', 'CO-260101-BBBB'), {
      orderStatus: 'OUT_FOR_DELIVERY',
      statusHistory: [],
      updatedAt: new Date(),
    }),
  ),
)
await check('delivery staff cannot change the total', () =>
  assertFails(updateDoc(doc(delivery, 'orders', 'CO-260101-BBBB'), { total: 1 })),
)
await check('delivery staff cannot mark payment as paid', () =>
  assertFails(updateDoc(doc(delivery, 'orders', 'CO-260101-BBBB'), { paymentStatus: 'PAID' })),
)

console.log('\nAdmin push subscriptions')
await check('admin can save their own push subscription', () =>
  assertSucceeds(
    setDoc(
      doc(admin, 'adminPushSubscriptions', 'admin-subscription'),
      pushSubscription(ADMIN),
    ),
  ),
)
await check('admin can read their own push subscription', () =>
  assertSucceeds(getDoc(doc(admin, 'adminPushSubscriptions', 'admin-subscription'))),
)
await check('admin can update their own push subscription', () =>
  assertSucceeds(
    updateDoc(doc(admin, 'adminPushSubscriptions', 'admin-subscription'), {
      userAgent: 'Updated rules test browser',
      createdAt: serverTimestamp(),
    }),
  ),
)
await check('super admin can save their own push subscription', () =>
  assertSucceeds(
    setDoc(
      doc(superAdmin, 'adminPushSubscriptions', 'super-admin-subscription'),
      pushSubscription(SUPER_ADMIN),
    ),
  ),
)
await check("admin cannot read another admin's push subscription", () =>
  assertFails(getDoc(doc(admin, 'adminPushSubscriptions', 'other-admin-subscription'))),
)
await check('admin cannot create a push subscription for another admin', () =>
  assertFails(
    setDoc(
      doc(admin, 'adminPushSubscriptions', 'wrong-uid-subscription'),
      pushSubscription(SUPER_ADMIN),
    ),
  ),
)
await check("admin cannot update another admin's push subscription", () =>
  assertFails(
    updateDoc(doc(admin, 'adminPushSubscriptions', 'other-admin-subscription'), {
      userAgent: 'Hijacked',
      createdAt: serverTimestamp(),
    }),
  ),
)
await check("admin cannot delete another admin's push subscription", () =>
  assertFails(deleteDoc(doc(admin, 'adminPushSubscriptions', 'other-admin-subscription'))),
)
await check('customer cannot save a push subscription', () =>
  assertFails(
    setDoc(
      doc(customerA, 'adminPushSubscriptions', 'customer-subscription'),
      pushSubscription(CUSTOMER_A),
    ),
  ),
)
await check('delivery staff cannot save a push subscription', () =>
  assertFails(
    setDoc(
      doc(delivery, 'adminPushSubscriptions', 'delivery-subscription'),
      pushSubscription(DELIVERY),
    ),
  ),
)
await check('guest cannot read push subscriptions', () =>
  assertFails(getDoc(doc(guest, 'adminPushSubscriptions', 'admin-subscription'))),
)
await check('admin can delete their own push subscription', () =>
  assertSucceeds(deleteDoc(doc(admin, 'adminPushSubscriptions', 'admin-subscription'))),
)

console.log('\nRemoved internal collections')
await check('no client can read the retired order lookups collection', () =>
  assertFails(getDoc(doc(admin, 'orderLookups', 'CO-260101-AAAA_03001234567'))),
)
await check('no client can read order requests', () =>
  assertFails(getDoc(doc(admin, 'orderRequests', 'guest_abc'))),
)
await check('no client can write rate limits', () =>
  assertFails(setDoc(doc(guest, 'rateLimits', 'track_ip_x'), { attempts: [] })),
)

await testEnv.cleanup()

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exit(1)
