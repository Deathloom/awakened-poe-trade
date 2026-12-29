// Deathloom fork (PoE2 parity P3): PoE2 campaign guide (PoE2 1.0: acts 1-6, the
// interludes are gone). PoE1's guide (campaign-route.ts) is not touched.
//
// poe2-route.json comes from Exile UI's PoE2 levelling guide via
// tools/gen-poe2-route.mjs (MIT, (c) 2022 Lailloken; exile-ui.LICENSE.txt), text only.
// A step = what to do in the zone you're in; its last area is where you go next.
// The guide moves on when Client.txt generates that area
// ('Generating level 5 area "G1_4"'). Loaded the first time the guide is shown.

import { lazyOnce } from './lazy-data'

export type Poe2Part = string
  | { k: 'area', id: string, v: string }
  | { k: 'quest', v: string }
  | { k: 'icon', v: string }
  | { k: 'dir', v: number }
  | { k: 'mark', c: string, v: string }
export interface Poe2Line { parts: Poe2Part[], only?: 'start' | 'twink', optional?: boolean, hint?: number }
export interface Poe2Step { zone: string, act: string, lines: Poe2Line[], only?: 'start' | 'twink' }
export interface Poe2Area { name: string, level?: [string, string] }
export interface Poe2Route { source: string, areas: Record<string, Poe2Area>, steps: Poe2Step[] }

// 'start': first character this league (vendor checks, town trips); 'twink': a later one
export type Poe2Mode = 'start' | 'twink'
export interface Poe2Opts { mode: Poe2Mode, optional: boolean }

// v2: the 1.0 route (six acts) has other step numbers; the guide finds your place on the next zone change
export const POE2_STEP_KEY = 'deathloom.poe2-guide.step.v2'
export const POE2_OPTS_KEY = 'deathloom.poe2-guide.opts.v1'

export function parseOpts (raw: string | null): Poe2Opts {
  let o: Record<string, unknown> = {}
  try { const v = JSON.parse(raw ?? 'null'); if (v && typeof v === 'object') o = v } catch {}
  return { mode: o.mode === 'twink' ? 'twink' : 'start', optional: o.optional !== false }
}

export const loadPoe2Route: () => Promise<Poe2Route> = lazyOnce(() =>
  import('./poe2-route.json').then(m => m.default as unknown as Poe2Route))

// the steps for this kind of run (league-start-only steps left out of a twink run)
export function stepsFor (route: Poe2Route, mode: Poe2Mode): Poe2Step[] {
  return route.steps.filter(s => !s.only || s.only === mode)
}

export function linesFor (step: Poe2Step, opts: Poe2Opts): Poe2Line[] {
  return step.lines.filter(l => (!l.only || l.only === opts.mode) && (opts.optional || !l.optional))
}

// where this step goes next: the last area named in its lines for this run
// (optional lines don't count: they're side trips)
export function targetOf (step: Poe2Step, mode: Poe2Mode): string | null {
  const lines = step.lines.filter(l => (!l.only || l.only === mode) && !l.optional)
  for (let i = lines.length - 1; i >= 0; i--) {
    const parts = lines[i].parts
    for (let j = parts.length - 1; j >= 0; j--) {
      const p = parts[j]
      if (typeof p !== 'string' && p.k === 'area') return p.id
    }
  }
  return null
}

const isTown = (code: string) => /_town$/.test(code)

// Client.txt area code -> new step index, or -1 to stay.
// - Entering the current step's target moves on one.
// - Entering any zone the route visits later jumps to the first step for that zone,
//   however far ahead, so skipping or reordering zones never leaves the guide stuck.
// - Towns come up again and again, so a town only jumps ahead when it belongs to a
//   later act than the step you're on (you skipped ahead into the next act).
// - It never moves back by itself: going back to an earlier zone is usually a side trip.
export function advance (steps: Poe2Step[], index: number, code: string, mode: Poe2Mode): number {
  const c = code.toLowerCase()
  if (!steps.length || index >= steps.length - 1) return -1
  if (targetOf(steps[index], mode) === c) return index + 1
  if (steps[index].zone === c) return -1
  const town = isTown(c)
  const act = steps[index].act
  for (let i = index + 1; i < steps.length; i++) {
    const here = steps[i].zone === c || targetOf(steps[i - 1], mode) === c
    if (!here) continue
    if (town && steps[i].act === act) return -1
    return i
  }
  return -1
}

export function clampIndex (i: unknown, steps: Poe2Step[]): number {
  const n = Number(i)
  return Number.isInteger(n) && n >= 0 ? Math.min(n, Math.max(0, steps.length - 1)) : 0
}

// "Suggested level 13+ to 14" for an area (Exile UI's recommendation)
export function levelHint (area: Poe2Area | undefined): string {
  const l = area?.level
  if (!l) return ''
  return l[0] === l[1] ? `suggested level ${l[0]}` : `suggested level ${l[0]} to ${l[1]}`
}

// the act headings in route order, with their first step
export function actStarts (steps: Poe2Step[]): Array<{ act: string, index: number }> {
  const out: Array<{ act: string, index: number }> = []
  steps.forEach((s, i) => { if (!out.length || out[out.length - 1].act !== s.act) out.push({ act: s.act, index: i }) })
  return out
}
