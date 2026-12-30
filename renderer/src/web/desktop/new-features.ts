// Deathloom fork (17 Dec 2026, idea 26): a small dot on the window tabs that gained
// something in this update, gone once you've opened that tab. Only the running
// version's own entries show, so dots last one update. Nothing leaves this PC.
export interface NewIn {
  // release it came in, without -beta.N
  version: string
  // window tab, or "tab/sub-tab"
  where: string
  // what is new there (tooltip)
  what: string
}

// add a line for each tab that gains something; old lines can stay (they never show again)
export const NEW_IN: readonly NewIn[] = [
  { version: '1.0.112', where: 'league/this', what: 'Conquerors: your own pace per faction, a battle log and a second card page' },
  { version: '1.0.112', where: 'league/recap', what: 'League recap: where you die, per zone' },
  { version: '1.0.112', where: 'settings', what: 'Appearance: compact spacing and a separate card text size' },
  { version: '1.0.115', where: 'settings', what: 'Milestones and Discord: your milestones, and opt-in posts in the Discord server (off by default)' },
  { version: '1.0.115', where: 'learn/tips', what: 'New guides: Covens of Umbra (PoE1) and What changed in 1.0.1 (PoE2)' },
  { version: '1.0.115', where: 'learn/glossary', what: 'New words from the latest patches' }
]

export const SEEN_KEY = 'deathloom.seen-new.v1'

export function baseVersion (v: string): string {
  return (v.match(/^\d+\.\d+\.\d+/) ?? [''])[0]
}

// the entries for this version you haven't opened yet
export function unseen (all: readonly NewIn[], appVersion: string, seen: ReadonlySet<string>): NewIn[] {
  const v = baseVersion(appVersion)
  if (!v) return []
  return all.filter(n => n.version === v && !seen.has(`${n.version}:${n.where}`))
}

// a window tab shows a dot when it, or one of its sub-tabs, has something unseen
export function newFor (list: readonly NewIn[], view: string, sub?: string): NewIn | undefined {
  if (sub) return list.find(n => n.where === `${view}/${sub}`)
  return list.find(n => n.where === view || n.where.startsWith(`${view}/`))
}

export function parseSeen (raw: string | null): Set<string> {
  try {
    const arr: unknown = JSON.parse(raw ?? '[]')
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string').slice(-200) : [])
  } catch { return new Set() }
}
