// Deathloom fork (new-player mode, first cut, 22 Dec 2026): Learning mode. One switch
// for people new to Path of Exile: the window opens on Learn → Start here and Learn
// moves to the front of the tab row. Asked once on first run (setup guide: New /
// Played a bit / Experienced); also Settings → General → Tips, the switch at the top
// of Learn and Ctrl+K "Learning mode". Turning it off keeps all progress. This PC
// only, both games. Layout review page, Part 3 (Notion).

export const LEARNING_KEY = 'orbhoarder-local.learning-mode.v1'
export type Experience = 'new' | 'some' | 'experienced'

export interface LearningState { on: boolean, experience?: Experience }

export function parseLearning (raw: string | null): LearningState {
  try {
    const v = JSON.parse(raw ?? 'null')
    const exp = v?.experience
    return { on: v?.on === true, ...(exp === 'new' || exp === 'some' || exp === 'experienced' ? { experience: exp } : {}) }
  } catch { return { on: false } }
}

// the first-run answer: New turns Learning mode on; the others leave it off
export function fromExperience (experience: Experience): LearningState {
  return { on: experience === 'new', experience }
}

// the window's tab row with Learn first while Learning mode is on
export function orderTabs<T extends { key: string }> (tabs: readonly T[], learning: boolean, learn?: T): T[] {
  const rest = tabs.filter(t => t.key !== 'learn')
  return learning && learn ? [learn, ...rest] : rest
}

export function loadLearning (): LearningState {
  try { return parseLearning(localStorage.getItem(LEARNING_KEY)) } catch { return { on: false } }
}
export function saveLearning (s: LearningState) {
  try { localStorage.setItem(LEARNING_KEY, JSON.stringify(s)) } catch {}
}
