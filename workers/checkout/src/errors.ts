export const statuses = {
  AUTH: 401, METHOD: 405, ORIGIN: 403, INVALID: 400, LARGE: 413, NOT_FOUND: 404,
  UNAVAILABLE: 409, QUOTE_CHANGED: 409, KEY_CONFLICT: 409, CLOSED: 409, MINIMUM: 409,
  LIMITED: 429, UPSTREAM: 503, TIMEOUT: 504, CONFLICT: 503,
}
export class Failure extends Error {
  readonly code: keyof typeof statuses
  readonly quote?: unknown
  constructor(code: keyof typeof statuses, quote?: unknown) {
    super(code)
    this.code = code
    this.quote = quote
  }
}
