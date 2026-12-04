// Deathloom fork (NeverSink tiers): the tier line in the price check. Asks main for
// today's tiers (main refreshes them from NeverSink's GitHub at most once a day); until
// main answers, or on a phone, or when main has none yet, the copy bundled with the app
// (public/data/neversink-tiers.json, public/data/poe2/neversink-tiers.json) is used.
// MIT, (c) NeverSink: credited on the line's hover and in Settings → About.
import { Host } from '@/web/background/IPC'
import { isNsTable, type NsGame, type NsItem, type NsTable } from '@ipc/neversink-tiers'

export interface NsLoaded { table: NsTable, checkedAt?: number, bundled: boolean }

const loads = new Map<NsGame, Promise<NsLoaded | null>>()
let reqId = 0

function bundled (game: NsGame): Promise<NsTable | null> {
  const file = game === 'poe2' ? 'data/poe2/neversink-tiers.json' : 'data/neversink-tiers.json'
  return fetch(`${import.meta.env.BASE_URL}${file}`)
    .then(r => r.ok ? r.json() : null)
    .then(d => isNsTable(d, game) ? d : null)
    .catch(() => null)
}

function fromMain (game: NsGame): Promise<{ table: NsTable, checkedAt?: number } | null> {
  return new Promise((resolve) => {
    const id = ++reqId
    // a download can take a while; the bundled copy is shown meanwhile
    const timer = setTimeout(() => { off.abort(); resolve(null) }, 45_000)
    const off = Host.onEvent('MAIN->CLIENT::neversink-tiers', (e) => {
      if (e.requestId !== id) return
      clearTimeout(timer)
      off.abort()
      resolve(e.table && isNsTable(e.table, game) ? { table: e.table, checkedAt: e.checkedAt } : null)
    })
    Host.sendEvent({ name: 'CLIENT->MAIN::neversink-tiers', payload: { requestId: id, game } })
  })
}

// cb: called with the bundled copy first, then with main's when it comes
export function loadNsTiers (game: NsGame, cb: (t: NsLoaded) => void): void {
  bundled(game).then(t => { if (t) cb({ table: t, bundled: true }) }, () => {})
  let job = loads.get(game)
  if (!job) {
    job = fromMain(game).then(r => r ? { ...r, bundled: false } : null)
    loads.set(game, job)
    // main keeps its own daily timer; ask it again after an hour
    const mine = job
    mine.then(() => setTimeout(() => { if (loads.get(game) === mine) loads.delete(game) }, 60 * 60 * 1000), () => {})
  }
  job.then(r => { if (r) cb(r) }, () => {})
}

// what the line needs of a parsed item (PoE1's and PoE2's parsers both give it)
export interface NsSource {
  info: { namespace: string, refName: string, unique?: { base: string } }
  uniqueBase?: { refName: string }
  rarity?: string
  category?: string
  itemLevel?: number
}

export function nsItem (item: NsSource): NsItem {
  const unique = item.info.namespace === 'UNIQUE' || item.rarity === 'Unique'
  if (unique) return { unique, base: item.uniqueBase?.refName ?? item.info.unique?.base, category: 'gear' }
  if (item.info.namespace === 'DIVINATION_CARD') return { unique, base: item.info.refName, category: 'divination' }
  if (item.info.namespace !== 'ITEM') return { unique, category: 'other' }
  if (item.rarity === undefined || item.category === 'Currency') return { unique, base: item.info.refName, category: 'currency' }
  if (item.category === 'Map' || item.category === 'Gem') return { unique, category: 'other' }
  return { unique, base: item.info.refName, category: 'gear', ilvl: item.itemLevel, rarity: item.rarity }
}
