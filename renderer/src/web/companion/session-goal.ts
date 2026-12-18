// Deathloom fork (idea 15, 17 Dec 2026): a goal for this play session, like
// "10 maps" or "5 divines of profit", with progress shown in This session.
// Pure logic (tested in tests/session-goal.test.mjs); stored per game by the
// panel. Profit is the session's typed-in loot minus map costs, as elsewhere.

export type GoalKind = 'maps' | 'divines'
export interface SessionGoal { kind: GoalKind, target: number }
export const SESSION_GOAL_KEY = 'deathloom.session-goal.v1'

export function parseGoal (raw: string | null): SessionGoal | null {
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!v || (v.kind !== 'maps' && v.kind !== 'divines')) return null
    const target = Number(v.target)
    if (!Number.isFinite(target) || target <= 0) return null
    return { kind: v.kind, target: v.kind === 'maps' ? Math.round(target) : Math.round(target * 10) / 10 }
  } catch { return null }
}

export interface GoalProgress { done: number, target: number, pct: number, reached: boolean, text: string }

// maps: finished maps this session. profit: loot − costs in the game's base
// currency; divine: base currency per divine (null when no price yet).
export function goalProgress (goal: SessionGoal, maps: number, profit: number, divine: number | null): GoalProgress | null {
  if (goal.kind === 'maps') {
    const done = Math.max(0, maps)
    return finish(done, goal.target, `${done} of ${goal.target} maps`)
  }
  if (!divine || divine <= 0) return null
  const done = Math.max(0, Math.round((profit / divine) * 10) / 10)
  return finish(done, goal.target, `${fmt(done)} of ${fmt(goal.target)} divines profit`)
}

function finish (done: number, target: number, text: string): GoalProgress {
  const pct = Math.min(100, Math.round((done / target) * 100))
  const reached = done >= target
  return { done, target, pct, reached, text: reached ? `${text}: reached` : text }
}
const fmt = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(1)
