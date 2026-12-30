// Deathloom fork (30 Dec 2026, milestones): saved milestone state and sending to the login
// service (posts, Share to #drops, Remove my posts). Light on purpose: the price check imports
// it. The check that records new milestones is in milestone-store.ts.
import { shallowRef } from 'vue'
import type { IpcEventPayload } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import {
  MILESTONES_KEY, parseMilestoneStore, milestonePayload, markSent, dropBand, nameFromDiscord,
  type MilestoneStore, type EarnedMilestone
} from './milestones'

export const milestoneStore = shallowRef<MilestoneStore>(load())

function load (): MilestoneStore {
  try { return parseMilestoneStore(localStorage.getItem(MILESTONES_KEY)) } catch { return parseMilestoneStore(null) }
}
export function saveMilestones (s: MilestoneStore) {
  milestoneStore.value = s
  try { localStorage.setItem(MILESTONES_KEY, JSON.stringify(s)) } catch {}
}

// the Discord name from the sign-in fills "Post as" until the player sets it themselves
Host.onEvent('MAIN->CLIENT::pob-private-state', (e) => {
  const next = nameFromDiscord(milestoneStore.value.settings, e.discordName)
  if (next) saveMilestones({ ...milestoneStore.value, settings: next })
})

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
  // 30 Dec 2026: the service said no (already posted, or still being taken down)
  if (res.queued === false) {
    saveMilestones(markSent(milestoneStore.value, m))
    return { ok: false, reason: res.reason ?? 'already posted' }
  }
  let next = markSent(milestoneStore.value, m)
  if (res.claim) next = { ...next, claim: { code: res.claim, role: m.key, at: Date.now() } }
  saveMilestones(next)
  return { ok: true }
}

export function dismissMilestone (m: EarnedMilestone) {
  saveMilestones(markSent(milestoneStore.value, m))
}

// idea A4: one press, one post in #drops (name and value band only)
export async function shareDrop (item: string, divs: number): Promise<{ ok: boolean, reason?: string }> {
  const s = milestoneStore.value.settings
  const band = dropBand(divs)
  if (!s.share || !s.drops || !band) return { ok: false, reason: 'Sharing is off' }
  const league = AppConfig().leagueId ?? ''
  const res = await ask({ op: 'drop', item, band, game: AppConfig().game, league, name: s.name.trim() || undefined })
  if (!res.ok) return { ok: false, reason: res.reason }
  return res.queued === false ? { ok: false, reason: 'you shared it today already' } : { ok: true }
}

export async function removeMyPosts (): Promise<{ ok: boolean, reason?: string }> {
  const res = await ask({ op: 'remove' })
  return { ok: res.ok, reason: res.reason }
}
