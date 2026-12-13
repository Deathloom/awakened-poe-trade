// Deathloom fork (backlog #11, 11 Dec 2026): a short card over the game when your
// own character levels up, while you play: passive points waiting to be spent,
// gems of your Path of Building build you can use from this level (and where to
// get them), and the levelling tree and gem swap that start at this level.
// Read only: it never moves the levelling planner's step (Gerhard 27 Nov 2026: no
// automatic tree tracking). Data: the game's log (level, passives taken) and the
// active build's levelling plan from Path of Building. Nothing is sent anywhere.
// Pure: tests/level-ping.test.mjs.
import type { PobPlan, PobPlanGem } from '@ipc/types'
import type { QuestGemPlan } from './quest-gems'

export interface LevelPingGem { name: string, support: boolean, where: string }
export interface LevelPing {
  level: number
  // passive points not spent yet (null: not known, the log didn't follow this character from level 2)
  unspent: number | null
  // the next passive(s) on the plan (names), for the points
  next: string[]
  gems: LevelPingGem[]
  // a new levelling tree starts at this level
  swap: { title: string, add: string[], drop: string[] } | null
}

const ON_KEY = 'deathloom.level-ping.on.v1'
export function levelPingOn (): boolean {
  try { return localStorage.getItem(ON_KEY) !== '0' } catch { return true }
}
export function setLevelPingOn (on: boolean) {
  try { localStorage.setItem(ON_KEY, on ? '1' : '0') } catch {}
}
export const LEVEL_PING_ON_KEY = ON_KEY

const norm = (s: string) => s.toLowerCase().replace(/ support$/, '').trim()

// where a gem comes from, from the quest gem plan ('Quest reward: Mercy Mission (Nessa)', 'Buy from Nessa')
function whereOf (name: string, quests: QuestGemPlan | null): string {
  if (!quests) return ''
  const k = norm(name)
  for (const s of quests.steps) {
    if ((s.take && norm(s.take.name) === k) || s.alsoOffered.some(n => norm(n) === k)) return `quest reward: ${s.quest}`
    const b = s.buy.find(g => norm(g.name) === k)
    if (b) return `buy from ${b.vendor}`
  }
  return quests.notFromQuests.some(g => norm(g.name) === k) ? 'not sold by vendors' : ''
}

// passives spent according to the log (null when it didn't follow the character from level 2)
export function spentPassives (p: { firstLevel: number, alloc?: Record<string, number>, passivesSnap?: { total: number, allocated: number, logCount: number } } | null | undefined): number | null {
  if (!p) return null
  const logCount = Object.values(p.alloc ?? {}).reduce((n, c) => n + (Number.isFinite(c) ? c : 0), 0)
  // /passives gave the exact count: that plus what the log saw since
  if (p.passivesSnap) return Math.max(0, p.passivesSnap.allocated + logCount - p.passivesSnap.logCount)
  return p.firstLevel <= 2 ? logCount : null
}

// level: the new level; from: the level before (several level-ups can come at once);
// available: points you should have (level - 1 + quest points; null: quest points not
// known); spent: from spentPassives; plan: the active build's levelling plan for this
// level (null when Path of Building isn't there); quests: quest gem plan for the class
export function levelPing (level: number, from: number, available: number | null, spent: number | null, plan: PobPlan | null, quests: QuestGemPlan | null): LevelPing {
  const unspent = spent == null || available == null ? null : Math.max(0, available - spent)
  const gems: LevelPingGem[] = []
  const seen = new Set<string>()
  for (const g of (plan?.gems ?? []) as PobPlanGem[]) {
    if (!(g.reqLevel > from && g.reqLevel <= level) || seen.has(norm(g.name))) continue
    seen.add(norm(g.name))
    gems.push({ name: g.name, support: g.support, where: whereOf(g.name, quests) })
  }
  gems.sort((a, b) => Number(a.support) - Number(b.support) || a.name.localeCompare(b.name))

  // the plan's nodes that this level (and the points not spent) should go to
  const next: string[] = []
  if (plan && Array.isArray(plan.order) && plan.order.length) {
    // the first node not taken yet: points you have (taken by level) minus the ones left
    const end = Math.min(plan.order.length, Math.max(0, plan.taken ?? 0))
    const first = Math.max(0, end - Math.max(1, unspent ?? 1))
    for (const n of plan.order.slice(first, Math.min(end, first + 3))) if (n?.name) next.push(n.name)
  }

  let swap: LevelPing['swap'] = null
  // phase is 1-based (the tree picked by hand): [phase] is the one after it, which
  // starts one level past the picked tree's level (same rule as the planner's swap box)
  const curLevel = plan?.phases?.[plan.phase - 1]?.level
  const nextPhase = plan?.phases?.[plan.phase]
  if (plan && nextPhase && typeof curLevel === 'number' && curLevel >= from && curLevel < level) {
    const cur = new Set((plan.gems ?? []).map(g => norm(g.name)))
    const nxt = new Set((plan.nextGems ?? []).map(g => norm(g.name)))
    const named = (list: PobPlanGem[] | undefined, keep: (k: string) => boolean) =>
      [...new Map((list ?? []).filter(g => keep(norm(g.name))).map(g => [norm(g.name), g.name])).values()]
    swap = {
      title: nextPhase.title,
      add: plan.nextGems ? named(plan.nextGems, k => !cur.has(k)) : [],
      drop: plan.nextGems ? named(plan.gems, k => !nxt.has(k)) : []
    }
  }
  return { level, unspent, next, gems, swap }
}

// worth a card: something to do beyond the one point of every level
export function pingWorthShowing (p: LevelPing): boolean {
  return p.gems.length > 0 || p.swap != null || (p.unspent != null && p.unspent >= 2)
}
