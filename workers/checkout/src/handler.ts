import { Failure, statuses } from './errors.ts'
import { readBody } from './validation.ts'
import { createOrder } from './orders.ts'
import type { Database } from './firestore.ts'

export async function checkout(request: Request, allowed: string,
  verify: (token: string) => Promise<string>, connect: (signal: AbortSignal) => Promise<Database>) {
  const origin = request.headers.get('Origin')
  const headers = new Headers({
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
  })
  const signal = AbortSignal.timeout(15000)
  try {
    const url = new URL(request.url)
    if (url.pathname !== '/api/orders' || url.search) throw new Failure('NOT_FOUND')
    if (!origin || origin === 'null' || !allowed.split(',').map(s => s.trim()).includes(origin)) {
      throw new Failure('ORIGIN')
    }
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Max-Age', '600')
      return new Response(null, { status: 204, headers })
    }
    if (request.method !== 'POST') {
      headers.set('Allow', 'POST, OPTIONS')
      throw new Failure('METHOD')
    }
    const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]{1,8192})$/i)?.[1]
    if (!token) throw new Failure('AUTH')
    const uid = await verify(token)
    const input = await Promise.race([readBody(request), new Promise<never>((_, reject) => {
      const expired = () => reject(new Failure('TIMEOUT'))
      if (signal.aborted) expired()
      else signal.addEventListener('abort', expired, { once: true })
    })])
    const result = await createOrder(await connect(signal), uid, request.headers.get('CF-Connecting-IP'), input)
    return Response.json(result, { status: result.replayed ? 200 : 201, headers })
  } catch (error) {
    const failure = error instanceof Failure ? error :
      new Failure(signal.aborted || (error instanceof DOMException && error.name === 'TimeoutError')
        ? 'TIMEOUT' : 'UPSTREAM')
    return Response.json({ code: failure.code, quote: failure.quote }, { status: statuses[failure.code], headers })
  }
}
