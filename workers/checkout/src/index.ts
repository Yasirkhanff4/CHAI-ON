import { identity, access, type Env } from './auth.ts'
import { checkout } from './handler.ts'
import { database } from './firestore.ts'

export default {
  fetch(request: Request, env: Env) {
    const project = env.FIREBASE_PROJECT_ID
    if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project ?? '') ||
        !env.GOOGLE_CLIENT_EMAIL || !env.GOOGLE_PRIVATE_KEY || !env.ALLOWED_ORIGINS) {
      return Response.json({ code: 'UPSTREAM' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    }
    return checkout(request, env.ALLOWED_ORIGINS, token => identity(token, project),
      async signal => database('https://firestore.googleapis.com', project, await access(env), signal))
  },
}
