// Deathloom fork: Discord sign-in for build sharing and the trade board.
//
// The Orbhoarder login service (worker/ in this repo, a Cloudflare Worker) checks a role in
// the group's Discord server and holds the only GitHub key for the builds repo. Orbhoarder
// starts PoB's SyncServer.lua with --test-base <service URL>, so the same device sign-in and
// Pull / Push code talks to the service instead of to GitHub. Pure logic only (no Electron),
// tested in tests/discord-login.test.mjs.

// Empty until the service is deployed: then only "Sign in with GitHub" is offered.
export const DISCORD_LOGIN_URL = ''

export type SyncLogin = 'github' | 'discord'

export function discordLoginAvailable (url: string = DISCORD_LOGIN_URL): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.pathname === '/' && !u.search && !u.hash && !u.username && !u.password
  } catch {
    return false
  }
}

// Which sign-in to use. saved: what the player picked (sync-login.json), undefined if never.
// First run with the service available: Discord, except for someone already signed in to
// GitHub, who keeps GitHub until they switch.
export function pickLogin (saved: unknown, signedIn: boolean, available: boolean): SyncLogin {
  if (!available) return 'github'
  if (saved === 'github' || saved === 'discord') return saved
  return signedIn ? 'github' : 'discord'
}

// --test-base for SyncServer.lua ('' = talk to GitHub itself)
export function syncBase (login: SyncLogin, url: string = DISCORD_LOGIN_URL): string {
  return login === 'discord' && discordLoginAvailable(url) ? url.replace(/\/+$/, '') : ''
}

// The only host the sign-in page may open on
export function signInHost (login: SyncLogin, url: string = DISCORD_LOGIN_URL): string {
  return login === 'discord' && discordLoginAvailable(url) ? new URL(url).host : 'github.com'
}
