// Deathloom fork (new-player guides, 29 Dec 2026): Learn → Tips and guides. Practical
// guides for new players ("what to do and how"), per game, in the Learn data file
// (learn-poe1.json / learn-poe2.json, field "guides"), so the daily refresh brings new
// text without a release. Each guide names the Start here steps it helps with, so the
// checklist can show its tips under each step. Pure (tests/learn-guides.test.mjs).

export type GuideStage = 'start' | 'campaign' | 'endgame' | 'money' | 'always'

export const GUIDE_STAGES: ReadonlyArray<{ id: GuideStage, label: string }> = [
  { id: 'start', label: 'Getting started' },
  { id: 'campaign', label: 'The campaign' },
  { id: 'endgame', label: 'After the campaign' },
  { id: 'money', label: 'Loot, currency and trading' },
  { id: 'always', label: 'Any time' }
]

export interface GuidePart {
  h?: string
  p?: string
  tips?: string[]
}

export interface Guide {
  id: string
  title: string
  // one line under the title
  sum: string
  stage: GuideStage
  // Start here step ids this guide helps with
  steps?: string[]
  parts: GuidePart[]
  // where Orbhoarder helps: 'view/sub' or 'settings/<page>', with a label
  helps?: Array<{ label: string, go: string }>
}

export const GUIDES_READ_KEY = 'orbhoarder-local.guides-read.v1'

const str = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const STAGE_IDS = new Set<string>(GUIDE_STAGES.map(s => s.id))
const GO = /^(settings\/[a-z]+|[a-z]+\/[a-z]+)$/

function cleanPart (x: unknown): GuidePart | null {
  const p = x as Record<string, unknown> | null
  if (!p || typeof p !== 'object') return null
  const out: GuidePart = {}
  if (str(p.h, 80)) out.h = p.h as string
  if (str(p.p, 800)) out.p = p.p as string
  if (Array.isArray(p.tips)) {
    const tips = p.tips.filter((t): t is string => str(t, 300)).slice(0, 12)
    if (tips.length) out.tips = tips
  }
  return out.p != null || out.tips != null ? out : null
}

function cleanGuide (x: unknown): Guide | null {
  const g = x as Record<string, unknown> | null
  if (!g || typeof g !== 'object') return null
  if (!str(g.id, 40) || !str(g.title, 80) || !str(g.sum, 200) || typeof g.stage !== 'string' || !STAGE_IDS.has(g.stage)) return null
  if (!Array.isArray(g.parts)) return null
  const parts = g.parts.map(cleanPart).filter((p): p is GuidePart => p != null).slice(0, 10)
  if (!parts.length) return null
  const out: Guide = { id: g.id as string, title: g.title as string, sum: g.sum as string, stage: g.stage as GuideStage, parts }
  if (Array.isArray(g.steps)) {
    const steps = g.steps.filter((s): s is string => str(s, 40))
    if (steps.length) out.steps = steps
  }
  if (Array.isArray(g.helps)) {
    const helps = (g.helps as Array<Record<string, unknown> | null>)
      .filter((h): h is { label: string, go: string } => h != null && str(h.label, 40) && typeof h.go === 'string' && GO.test(h.go))
      .map(h => ({ label: h.label, go: h.go }))
      .slice(0, 6)
    if (helps.length) out.helps = helps
  }
  return out
}

// the guides of a data file; a broken guide is left out, never the whole file
export function cleanGuides (raw: unknown): Guide[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: Guide[] = []
  for (const x of raw.slice(0, 60)) {
    const g = cleanGuide(x)
    if (g && !seen.has(g.id)) { seen.add(g.id); out.push(g) }
  }
  return out
}

// the guide for a Start here step (the first that names it)
export function guideForStep (guides: readonly Guide[], stepId: string): Guide | undefined {
  return guides.find(g => g.steps?.includes(stepId))
}

// the first few tips of a guide, for the checklist (from its first parts with tips)
export function previewTips (g: Guide | undefined, max = 3): string[] {
  if (!g) return []
  return g.parts.flatMap(p => p.tips ?? []).slice(0, max)
}

// grouped in stage order; stages with no guides left out
export function guidesByStage (guides: readonly Guide[]): Array<{ id: GuideStage, label: string, guides: Guide[] }> {
  return GUIDE_STAGES.map(s => ({ ...s, guides: guides.filter(g => g.stage === s.id) })).filter(s => s.guides.length > 0)
}

// guides whose title, summary, headings, text or tips have every typed word
export function searchGuides (guides: readonly Guide[], query: string): Guide[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...guides]
  return guides.filter(g => {
    const all = [g.title, g.sum, ...g.parts.flatMap(p => [p.h ?? '', p.p ?? '', ...(p.tips ?? [])])].join(' ').toLowerCase()
    return words.every(w => all.includes(w))
  })
}

// the next unread guide, in stage order (for "what to read next")
export function nextUnreadGuide (guides: readonly Guide[], read: ReadonlySet<string>): Guide | undefined {
  return guidesByStage(guides).flatMap(s => s.guides).find(g => !read.has(g.id))
}

// 100 ideas I5 (30 Dec 2026): a short text copy of a guide to paste in Discord or a chat.
// Plain text, tips as "- " lines, under Discord's 2,000 characters (cut at a whole line).
export function guideShareText (g: Pick<Guide, 'title' | 'sum' | 'parts'>, game: 'poe1' | 'poe2', max = 1900): string {
  const lines = [`**${g.title}** (${game === 'poe2' ? 'PoE2' : 'PoE1'})`, g.sum]
  for (const p of g.parts) {
    if (p.h) lines.push('', `__${p.h}__`)
    if (p.p) lines.push(p.p)
    for (const t of p.tips ?? []) lines.push(`- ${t}`)
  }
  lines.push('', 'From the Orbhoarder app, Learn → Tips and guides')
  let out = ''
  for (const l of lines) {
    if ((out + l + '\n').length > max) break
    out += l + '\n'
  }
  return out.trimEnd()
}
