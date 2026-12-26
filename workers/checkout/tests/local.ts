// Test entry only. No production entry imports this file or accepts emulator credentials.
import { checkout } from '../src/handler.ts'
import { database } from '../src/firestore.ts'
import { Failure } from '../src/errors.ts'
import { decodeJwt } from 'jose'

const project = 'demo-chaion'
const origins = 'http://localhost:4173,http://127.0.0.1:4173'
async function verify(token: string) {
  const lookup = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo', {
    method: 'POST', body: JSON.stringify({ idToken: token }), headers: { 'Content-Type': 'application/json' },
  })
  const uid = (await lookup.json()).users?.[0]?.localId
  if (!lookup.ok || !uid) throw new Failure('AUTH')
  const claims = decodeJwt(token)
  if (claims.aud !== project || claims.sub !== uid || !claims.exp || claims.exp <= Date.now() / 1000) {
    throw new Failure('AUTH')
  }
  return String(uid)
}

export default {
  fetch(request: Request) {
    return checkout(request, origins, verify, async signal =>
      database('http://127.0.0.1:8080', project, 'owner', signal))
  },
}
