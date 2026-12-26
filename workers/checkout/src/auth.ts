import { importPKCS8, importX509, jwtVerify, SignJWT } from 'jose'
import { Failure } from './errors.ts'

export type Env = {
  ALLOWED_ORIGINS: string
  FIREBASE_PROJECT_ID: string
  GOOGLE_CLIENT_EMAIL: string
  GOOGLE_PRIVATE_KEY: string
}

const certURL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
const tokenURL = 'https://oauth2.googleapis.com/token'
const algorithm = 'RS256'
let certificates: Record<string, string> = {}
let expires = 0
let lastFetch = 0
const imported = new Map<string, CryptoKey>()

async function signingKey(kid: string | undefined) {
  if (!kid || !/^[a-zA-Z0-9_-]{1,128}$/.test(kid)) throw new Failure('AUTH')
  const now = Date.now()
  if (now >= expires || (!Object.hasOwn(certificates, kid) && now - lastFetch > 30000)) {
    const response = await fetch(certURL, { signal: AbortSignal.timeout(4000), redirect: 'manual' })
    if (!response.ok) throw new Failure('UPSTREAM')
    const ttl = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/i)?.[1] ?? 0)
    const age = Number(response.headers.get('age') ?? 0)
    certificates = await response.json()
    lastFetch = now
    expires = now + Math.max(0, ttl - age) * 1000
    imported.clear()
  }
  if (!Object.hasOwn(certificates, kid)) throw new Failure('AUTH')
  const key = imported.get(kid) ?? await importX509(certificates[kid], algorithm)
  imported.set(kid, key)
  return key
}

export async function verifyIdentity(token: string, project: string,
  resolve: (kid: string | undefined) => Promise<CryptoKey>) {
  try {
    const { payload } = await jwtVerify(token, header => resolve(header.kid), {
      algorithms: [algorithm], audience: project, issuer: 'https://securetoken.google.com/' + project,
      requiredClaims: ['exp', 'iat', 'sub', 'auth_time'],
    })
    const now = Math.floor(Date.now() / 1000)
    if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128 ||
        payload.aud !== project || typeof payload.iat !== 'number' || payload.iat > now ||
        typeof payload.auth_time !== 'number' || payload.auth_time > now) throw new Failure('AUTH')
    return payload.sub
  } catch (error) {
    if (error instanceof Failure || error instanceof DOMException) throw error
    throw new Failure('AUTH')
  }
}

export function identity(token: string, project: string) {
  return verifyIdentity(token, project, signingKey)
}

let cached: { email: string, value: string, expires: number } | undefined
export async function access(env: Env) {
  const email = env.GOOGLE_CLIENT_EMAIL
  const now = Math.floor(Date.now() / 1000)
  if (cached && cached.email === email && cached.expires > now + 90) return cached.value
  const key = await importPKCS8(env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'), algorithm)
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore' })
    .setProtectedHeader({ alg: algorithm, typ: 'JWT' }).setIssuer(email).setAudience(tokenURL)
    .setIssuedAt(now).setExpirationTime(now + 3600).sign(key)
  const result = await fetch(tokenURL, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(4000),
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  })
  if (!result.ok) throw new Failure('UPSTREAM')
  const data = await result.json()
  if (typeof data.access_token !== 'string' || !Number.isFinite(data.expires_in)) throw new Failure('UPSTREAM')
  cached = { email, value: data.access_token, expires: now + data.expires_in }
  return cached.value
}
