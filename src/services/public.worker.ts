import { initializeApp } from 'firebase/app'
import { collection, connectFirestoreEmulator, doc, getFirestore, onSnapshot, query, where } from 'firebase/firestore'
import { DEFAULT_STORE_SETTINGS } from '@/data/settings'
import { firebaseConfig, useEmulators } from '@/lib/firebase/environment'
import { mapProduct, mapSettings, sortProducts } from './publicData'

// Only the two public reads belong here. Authentication, private records
// and checkout stay in the application session.
const db = getFirestore(initializeApp(firebaseConfig))
if (useEmulators) connectFirestoreEmulator(db, '127.0.0.1', 8080)
const options = { includeMetadataChanges: true }
const fail = () => self.postMessage({ failed: true })
const products = query(collection(db, 'products'), where('isActive', '==', true))
onSnapshot(products, options, snapshot => {
  if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
  self.postMessage({ products: sortProducts(snapshot.docs.map(d => mapProduct(d.id, d.data()))) })
}, fail)
onSnapshot(doc(db, 'settings/store'), options, snapshot => {
  if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
  self.postMessage({ settings: snapshot.exists() ? mapSettings(snapshot.data()) : DEFAULT_STORE_SETTINGS })
}, fail)
