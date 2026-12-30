// Deathloom fork (30 Dec 2026, milestones): the saved milestones, the check that records new
// ones (every 10 minutes on the shared background clock, desktop window only) and sending
// to the login service. Nothing is sent unless Settings → Milestones and Discord has
// sharing on; in Ask mode nothing is sent until you press Post.
import { shallowRef } from 'vue'
import type { IpcEventPayload } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { useLeagues } from '@/web/background/Leagues'
import { onPriceTick } from '@/web/background/price-tick'
import { loadPaceStore } from '@/web/companion/pace-log'
import { loadFarmRuns } from '@/web/market-history/market-tools'
import { loadBattles } from '@/web/cheats/conquerors-battles'
import {
  MILESTONES_KEY, parseMilestoneStore, milestonesNow, recordEarned, waitingToPost,
  milestonePayload, markSent, type MilestoneStore, type EarnedMilestone
} from './milestones'

export const milestoneStore = shallowRef<MilestoneStore>(load())

function load (): MilestoneStore {
  try { return parseMilestoneStore(localStorage.getItem(MILESTONES_KEY)) } catch { return parseMilestoneStore(null) }
}
export function saveMilestones (s: MilestoneStore) {
  milestoneStore.value = s
  try { localStorage.setItem(MILESTONES_KEY, JSON.stringify(s)) } catch {}
}

// record what is earned now for the game and league you play (no network)
export function checkMilestones (now = Date.now()): MilestoneStore {
  const game = AppConfig().game
  const league = useLeagues().selectedId.value ?? ''
  const found = milestonesNow({
    game,
    league,
    now,
    runs: loadPaceStore().runs,
    farmRuns: loadFarmRuns(),
    battles: game === 'poe2' ? loadBattles().battles : [],
    version: Host.version.value
  })
  const next = recordEarned(milestoneStore.value, found, game, league, now)
  if (next !== milestoneStore.value) saveMilestones(next)
  return next
}

let requestId = 700_000
const pending = new Map<number, (r: IpcEventPayload<'MAIN->CLIENT::milestone'>) => void>()
Host.onEvent('MAIN->CLIENT::milestone', (e) => {
  const cb = pending.get(e.requestId)
  if (cb) { pending.delete(e.requestId); cb(e) }
})
function ask (payload: Omit<IpcEventPayload<'CLIENT->MAIN::milestone'>, 'requestId'>) {
  return new Promise<IpcEventPayload<'MAIN->CLIENT::milestone'>>((resolve) => {
    const id = ++requestId
    pending.set(id, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::milestone', payload: { requestId: id, ...payload } })
    setTimeout(() => {
      if (pending.delete(id)) resolve({ requestId: id, ok: false, reason: 'No answer from Orbhoarder' })
    }, 30_000)
  })
}

export async function postMilestone (m: EarnedMilestone, role: boolean): Promise<{ ok: boolean, reason?: string }> {
  const s = milestoneStore.value
  if (!s.settings.share) return { ok: false, reason: 'Sharing is off' }
  const res = await ask({ op: 'post', ...milestonePayload(m, s.settings, role) })
  if (!res.ok) return { ok: false, reason: res.reason }
  let next = markSent(milestoneStore.value, m)
  if (res.claim) next = { ...next, claim: { code: res.claim, role: m.key, at: Date.now() } }
  saveMilestones(next)
  return { ok: true }
}

export function dismissMilestone (m: EarnedMilestone) {
  saveMilestones(markSent(milestoneStore.value, m))
}

export async function removeMyPosts (): Promise<{ ok: boolean, reason?: string }> {
  const res = await ask({ op: 'remove' })
  return { ok: res.ok, reason: res.reason }
}

let started = false
// desktop window only (DesktopApp): records new milestones, posts them in Auto mode
export function startMilestoneWatch () {
  if (started) return
  started = true
  onPriceTick(10 * 60 * 1000, () => autoTick())
}

async function autoTick () {
  const s = checkMilestones()
  if (!s.settings.share || s.settings.mode !== 'auto') return
  // at most 2 a tick; the service allows 5 a day
  for (const m of waitingToPost(s).slice(0, 2)) {
    const r = await postMilestone(m, false)
    if (!r.ok) break
  }
}
