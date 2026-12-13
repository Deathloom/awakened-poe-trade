// Test helper: the part of Cloudflare D1's API the login service uses, on node:sqlite, with
// the real migrations applied.
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const dir = new URL('../worker/migrations/', import.meta.url)
const schema = readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n')

export function d1 () {
  const db = new DatabaseSync(':memory:')
  db.exec(schema)
  const fix = (v) => v instanceof Uint8Array ? new Uint8Array(v) : v
  const row = (r) => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, fix(v)]))
  class Stmt {
    constructor (sql, args = []) { this.sql = sql; this.args = args }
    bind (...args) { return new Stmt(this.sql, args) }
    _run () {
      const r = db.prepare(this.sql).run(...this.args.map(a => a ?? null))
      return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
    }
    async first () { return row(db.prepare(this.sql).get(...this.args.map(a => a ?? null))) ?? null }
    async all () { return { success: true, results: db.prepare(this.sql).all(...this.args.map(a => a ?? null)).map(row) } }
    async run () { return this._run() }
  }
  return {
    raw: db,
    prepare: (sql) => new Stmt(sql),
    async batch (stmts) {
      db.exec('BEGIN')
      try {
        const out = stmts.map(s => /^\s*select/i.test(s.sql) ? { results: db.prepare(s.sql).all(...s.args) } : s._run())
        db.exec('COMMIT')
        return out
      } catch (e) { db.exec('ROLLBACK'); throw e }
    }
  }
}

