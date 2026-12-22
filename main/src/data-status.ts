// Deathloom fork (100 ideas #86, #93, #99): one place that knows every data file the app
// refreshes by itself (where it comes from, when it was last checked and updated, its
// version, the last error). Shown in Settings → Troubleshooting → Data files, written
// into the diagnostics export, and "Refresh now" runs every refresher at once.
// No Electron here, so tests can load it.

export interface DataRow {
  name: string
  source: string
  // last check, last successful check (ms)
  checkedAt?: number
  okAt?: number
  version?: string
  error?: string
  canRefresh: boolean
}

const rows = new Map<string, DataRow>()
const refreshers = new Map<string, () => Promise<unknown>>()
let lastRefreshAll = 0
export const REFRESH_GAP_MS = 5 * 60 * 1000

export function registerData (name: string, source: string, refresh?: () => Promise<unknown>) {
  const old = rows.get(name)
  rows.set(name, { ...old, name, source, canRefresh: refresh != null })
  if (refresh) refreshers.set(name, refresh)
}

export function noteData (name: string, r: { ok: boolean, version?: string, error?: string }, now = Date.now()) {
  const row = rows.get(name) ?? { name, source: '', canRefresh: false }
  rows.set(name, {
    ...row,
    checkedAt: now,
    okAt: r.ok ? now : row.okAt,
    version: r.version ?? row.version,
    error: r.ok ? undefined : (r.error ?? 'failed').slice(0, 200)
  })
}

export function dataRows (): DataRow[] {
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name))
}

// Runs every refresher once; refused (false) within 5 minutes of the last run
export async function refreshAll (now = Date.now()): Promise<boolean> {
  if (now - lastRefreshAll < REFRESH_GAP_MS) return false
  lastRefreshAll = now
  await Promise.all([...refreshers.values()].map(async (f) => { try { await f() } catch {} }))
  return true
}

// one line per data file for the diagnostics export
export function dataLines (list: readonly DataRow[] = dataRows()): string {
  const t = (ms?: number) => ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) : 'never'
  return list.map(r => `${r.name}: ${r.version ?? 'bundled'}, checked ${t(r.checkedAt)}, updated ok ${t(r.okAt)}${r.error ? `, last error: ${r.error}` : ''}`).join('\n')
}

// tests only
export function resetDataStatus () { rows.clear(); refreshers.clear(); lastRefreshAll = 0 }
