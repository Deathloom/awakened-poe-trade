// Deathloom fork (backlog #37): league-start picker in Build → Get a build. Pick one
// of your builds as the starter, make it the active build, then the campaign guide
// and Shopping (From build) follow it. Pure (tested in tests/starter-picker.test.mjs).
import type { PobBuildInfo, PobBuildList } from '@ipc/types'

export interface StarterChoice { path: string, label: string }

// your own builds, as the build list orders them (newest folders first); none while
// the list shows a friend's folder, because only your own build can be the active one
export function starterChoices (list: PobBuildList | null | undefined, max = 300): StarterChoice[] {
  if (!list) return []
  if (list.own && list.player && list.player.toLowerCase() !== list.own.toLowerCase()) return []
  return list.builds.slice(0, max).map(p => ({
    path: p,
    label: p.replace(/\.xml$/i, '').replace(/\\/g, '/')
  }))
}

// "Infernalist, level 12: Fireball" (what the active build is, in one line)
export function starterLine (b: PobBuildInfo | null | undefined): string {
  if (!b) return ''
  const who = b.ascendancy || b.className || b.name
  const lvl = b.level ? `, level ${b.level}` : ''
  return `${who}${lvl}${b.mainSkill ? `: ${b.mainSkill}` : ''}`
}
