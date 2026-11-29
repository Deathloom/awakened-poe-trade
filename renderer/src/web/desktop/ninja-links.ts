// Deathloom fork: saved links for the Web tab (poe.ninja shown in the window).
// Only poe.ninja's own pages; Orbhoarder never reads them (GGG rules: no stash
// or character data reaches the app).

export type NinjaGame = 'poe1' | 'poe2'
export interface NinjaLink { id: string, label: string, icon: string, title: string, url: string }

const BASE = 'https://poe.ninja'

export function ninjaLinks (game: NinjaGame): NinjaLink[] {
  const links: NinjaLink[] = []
  // poe.ninja's stash tracker is PoE1 only (no /poe2/stash page yet)
  if (game === 'poe1') {
    links.push({ id: 'stash', label: 'Stash tracker', icon: 'fa-box-open', title: "poe.ninja's stash tracker (sign in to poe.ninja first; poe.ninja reads your stash, Orbhoarder doesn't)", url: `${BASE}/poe1/stash` })
  }
  links.push(
    { id: 'builds', label: 'Builds', icon: 'fa-users', title: 'Builds people play this league', url: `${BASE}/${game}/builds` },
    { id: 'economy', label: 'Economy', icon: 'fa-chart-line', title: 'All poe.ninja prices', url: `${BASE}/${game}/economy` },
    { id: 'account', label: 'Account', icon: 'fa-user', title: 'Sign in to poe.ninja (through GGG\'s own sign-in page)', url: `${BASE}/account` }
  )
  return links
}

export function ninjaHome (game: NinjaGame): string {
  return ninjaLinks(game)[0].url
}

// which game a poe.ninja page is for (undefined: not a poe.ninja game page)
export function ninjaPageGame (url: string): NinjaGame | undefined {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' || (u.hostname !== 'poe.ninja' && !u.hostname.endsWith('.poe.ninja'))) return undefined
    const m = /^\/(poe1|poe2)(\/|$)/.exec(u.pathname)
    return m ? m[1] as NinjaGame : undefined
  } catch {
    return undefined
  }
}
