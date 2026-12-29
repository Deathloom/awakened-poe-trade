// Deathloom fork (new-player mode, 22 Dec 2026): the coaching cards switch (on unless
// turned off). Learning mode, which also gated them, was removed 29 Dec 2026.
import { COACH_ON_KEY, MAP_CHECK_ON_KEY } from './coach'

export function coachOn (): boolean {
  try { return localStorage.getItem(COACH_ON_KEY) !== '0' } catch { return true }
}
export function setCoachOn (on: boolean) {
  try { localStorage.setItem(COACH_ON_KEY, on ? '1' : '0') } catch {}
}

// 100 ideas #25: the first-map checklist card (off until you turn it on)
export function mapCheckOn (): boolean {
  try { return localStorage.getItem(MAP_CHECK_ON_KEY) === '1' } catch { return false }
}
export function setMapCheckOn (on: boolean) {
  try { localStorage.setItem(MAP_CHECK_ON_KEY, on ? '1' : '0') } catch {}
}
