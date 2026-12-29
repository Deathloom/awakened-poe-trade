// Deathloom fork (new-player mode, 22 Dec 2026): loads Learn's content for a game once:
// the copy main refreshed (/learn-data/), else the one bundled with the app.
import { ref, shallowRef, type ShallowRef } from 'vue'
import type { Game } from '@ipc/game'
import { isLearnData, learnDataPath, newerLearn, underlineTerms, type LearnData } from './learn-data'
import { cleanGuides, type Guide } from './guides'
import type { GlossaryEntry } from '../glossary/glossary'

const cache: Partial<Record<Game, ShallowRef<LearnData | null>>> = {}

async function getJson (url: string): Promise<unknown> {
  try {
    const res = await fetch(url, { cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch { return null }
}

async function load (game: Game): Promise<LearnData | null> {
  const [fresh, bundled] = await Promise.all([
    getJson(`/learn-data/learn-${game}.json`),
    getJson(`${import.meta.env.BASE_URL}${learnDataPath(game)}`)
  ])
  const b = isLearnData(bundled, game) ? bundled : null
  if (isLearnData(fresh, game) && newerLearn(fresh, b)) return fresh
  return b
}

export function useLearnData (game: Game): ShallowRef<LearnData | null> {
  let r = cache[game]
  if (!r) {
    r = cache[game] = shallowRef<LearnData | null>(null)
    const ref = r
    load(game).then(d => { ref.value = d }, () => {})
  }
  return r
}

// the underlined words of a loaded copy, built once (every guide line shares the list)
const underlined = new WeakMap<LearnData, GlossaryEntry[]>()
export function underlineFor (d: LearnData): GlossaryEntry[] {
  let u = underlined.get(d)
  if (!u) { u = underlineTerms(d.glossary); underlined.set(d, u) }
  return u
}

// 100 ideas #54: a word picked in Jump to anything in this window (the other window
// hears it through localStorage, GLOSSARY_OPEN_KEY)
export const glossaryOpen = ref<{ term: string, at: number } | null>(null)

// new-player guides (29 Dec 2026): the checked guides of a loaded copy, built once
const guideLists = new WeakMap<LearnData, Guide[]>()
export function guidesFor (d: LearnData | null | undefined): Guide[] {
  if (!d) return []
  let g = guideLists.get(d)
  if (!g) { g = cleanGuides(d.guides); guideLists.set(d, g) }
  return g
}

// a guide to open in Learn → Tips and guides (Start here's "Read the guide" sets it)
export const guideOpen = ref<string | null>(null)
