import { Failure } from './errors.ts'

type Value = {
  integerValue?: string, doubleValue?: number, stringValue?: string, timestampValue?: string,
  booleanValue?: boolean, nullValue?: null, mapValue?: { fields?: Fields }, arrayValue?: { values?: Value[] }
}
type Fields = Record<string, Value>
export type Data = Record<string, unknown>

function decode(v: Value): unknown {
  if (v.mapValue) return unpack(v.mapValue.fields ?? {})
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(decode)
  if (v.integerValue !== undefined) return Number(v.integerValue)
  return v.stringValue ?? v.booleanValue ?? v.doubleValue ?? v.timestampValue ?? null
}
function unpack(fields: Fields): Data {
  return Object.fromEntries(Object.entries(fields).map(([k,v]) => [k, decode(v)]))
}
function encode(value: unknown): Value {
  if (value === null) return { nullValue: null }
  if (value instanceof Date) return { timestampValue: value.toISOString() }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  if (typeof value === 'object') return { mapValue: { fields: pack(value) } }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number' && Number.isSafeInteger(value)) return { integerValue: String(value) }
  if (typeof value === 'string') return { stringValue: value }
  throw new Failure('UPSTREAM')
}
function pack(data: object): Fields {
  return Object.fromEntries(Object.entries(data).map(([k,v]) => [k, encode(v)]))
}

export function database(host: string, project: string, bearer: string, signal: AbortSignal) {
  const root = 'projects/' + project + '/databases/(default)/documents'
  const full = (path: string) => root + '/' + path
  async function rpc(method: string, payload: object) {
    const response = await fetch(host + '/v1/' + root + ':' + method, {
      method: 'POST', signal, redirect: 'manual',
      headers: { Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) {
      const code = result?.error?.status
      if (['ABORTED', 'ALREADY_EXISTS'].includes(code) || response.status === 409) throw new Failure('CONFLICT')
      if (response.status === 429 || code === 'RESOURCE_EXHAUSTED') throw new Failure('LIMITED')
      throw new Failure('UPSTREAM')
    }
    return result
  }
  return {
    async begin(): Promise<string> {
      const { transaction } = await rpc('beginTransaction', { options: { readWrite: {} } })
      if (!transaction) throw new Failure('UPSTREAM')
      return transaction
    },
    async read(transaction: string, paths: string[], fields?: string[]) {
      const documents = paths.map(full)
      const rows = await rpc('batchGet', {
        transaction, documents, mask: fields ? { fieldPaths: fields } : undefined,
      })
      if (!Array.isArray(rows)) throw new Failure('UPSTREAM')
      const result = new Map<string, Data>()
      const pending = new Set(documents)
      for (const row of rows) {
        const name = row.found?.name ?? row.missing
        if (!pending.delete(name)) throw new Failure('UPSTREAM')
        if (row.found) result.set(name.slice(root.length + 1), unpack(row.found.fields ?? {}))
      }
      if (pending.size) throw new Failure('UPSTREAM')
      return result
    },
    write(path: string, data: Data, create = false) {
      return { update: { name: full(path), fields: pack(data) }, currentDocument: create ? { exists: false } : undefined }
    },
    commit: (transaction: string, writes: object[]) => rpc('commit', { transaction, writes }),
    rollback: (transaction: string) => rpc('rollback', { transaction }),
  }
}
export type Database = ReturnType<typeof database>
