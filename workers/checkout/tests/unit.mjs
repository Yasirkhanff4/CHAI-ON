import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPair, SignJWT, exportPKCS8 } from 'jose'
import { verifyIdentity, access } from '../src/auth.ts'
import { validate } from '../src/validation.ts'
import { createOrder, quote } from '../src/orders.ts'
import { database } from '../src/firestore.ts'
import { checkout } from '../src/handler.ts'
import { order } from './fixture.mjs'

const origin = 'https://example.test'
const project = 'demo-chaion'
const now = Math.floor(Date.now()/1000)
const keys = await generateKeyPair('RS256',{extractable:true})
const claims = { sub:'guest', auth_time:now, iat:now, exp:now+120, aud:project, iss:'https://securetoken.google.com/'+project }
async function signed(patch, key = keys.privateKey) {
  return new SignJWT({...claims,...patch}).setProtectedHeader({alg:'RS256',kid:'test'}).sign(key)
}
const verify = token => verifyIdentity(token,project,async kid => {
  assert.equal(kid,'test')
  return keys.publicKey
})
test('valid RS256 identity', async () => assert.equal(await verify(await signed({})),'guest'))
for (const [name,patch] of Object.entries({expired:{exp:now-1}, wrongProject:{aud:'other'},
  issuer:{iss:origin}, future:{iat:now+120}, authentication:{auth_time:now+60}, empty:{sub:''}})) {
  test('reject ' + name, async () => assert.rejects(verify(await signed(patch)),/AUTH/))
}
test('reject wrong signature and unsigned tokens',async()=>{
  const other = await generateKeyPair('RS256')
  await assert.rejects(verify(await signed({},other.privateKey)),/AUTH/)
  await assert.rejects(verify('invalid'),/AUTH/)
})
test('service token reused within lifetime',async t=>{
  const mock = t.mock.method(globalThis,'fetch',async()=>Response.json({access_token:'fixture',expires_in:3600}))
  const env={GOOGLE_PRIVATE_KEY:await exportPKCS8(keys.privateKey),GOOGLE_CLIENT_EMAIL:'test@example.test'}
  await access(env)
  await access(env)
  assert.equal(mock.mock.callCount(),1)
})
for(const [name,patch] of Object.entries({
  owner:{customerId:'other'}, payment:{paymentMethod:'CARD'}, injected:{subtotal:1},
  invalidDetails:{details:{...order().details,phone:'0'}}, tooMany:order(21),
  traversal:{items:[{...order().items[0],productId:'other/doc'}]},
  unknown:{items:[{...order().items[0],discount:50}]},
  sugar:{items:[{...order().items[0],sugar:'sweet'}]},
  strength:{items:[{...order().items[0],strength:'weak'}]},
  negative:{items:[{...order().items[0],quantity:-1}]},
  fractional:{items:[{...order().items[0],quantity:1.5}]},
  excessive:{items:[{...order().items[0],quantity:21}]},
}))test('reject '+name,()=>assert.throws(()=>validate({...order(),...patch}),/INVALID/))

const settings = {isOrderingOpen:true, openingTime:'22:00',closingTime:'02:00',minimumOrder:0,deliveryCharge:0}
const docs = new Map([['settings/store',settings],['products/test-tea-0',{price:100,isActive:true,isAvailable:true,name:'Tea'}]])
const midnight = new Date('2026-01-01T19:00:00Z')
test('Karachi overnight hours and merged quantity cap',()=>{
  assert.equal(quote(validate(order()),docs,midnight).total,200)
  assert.throws(()=>quote(validate(order()),docs,new Date('2026-01-01T21:00:00Z')),/CLOSED/)
  const input = order(2)
  input.items[1] = {...input.items[0],quantity:20}
  assert.throws(()=>quote(validate(input),docs,midnight),/INVALID/)
})
test('CORS, method, auth and body limits',async()=>{
  const call = (method, headers={}, body) => checkout(new Request(origin+'/api/orders',
    {method,headers:{origin,...headers},body}),origin,async()=> 'guest',async()=>assert.fail())
  assert.equal((await call('OPTIONS')).status,204)
  assert.equal((await call('POST',{origin:'https://other.invalid'})).status,403)
  assert.equal((await call('GET')).status,405)
  assert.equal((await call('POST')).status,401)
  assert.equal((await call('POST',{authorization:'Bearer fixture','content-type':'application/json'},'x'.repeat(16385))).status,413)
})
for(const [status,code] of [[429,'LIMITED'],[500,'UPSTREAM'],[409,'CONFLICT']]) {
  test('Firestore status '+status,async t=>{
    const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({error:{}},{status}))
    await assert.rejects(createOrder(database(origin,project,'fixture',AbortSignal.timeout(1000)),'guest',null,order()),new RegExp(code))
    assert.equal(mock.mock.callCount(),status===409?3:1)
  })
}
test('timeout is safe, no request details in response',async()=>{
  const result=await checkout(new Request(origin+'/api/orders',{method:'POST',
    headers:{origin,authorization:'Bearer fixture'}}),origin,async()=>{throw new DOMException('hidden','TimeoutError')})
  assert.equal(result.status,504)
  assert.deepEqual(await result.json(),{code:'TIMEOUT'})
})
