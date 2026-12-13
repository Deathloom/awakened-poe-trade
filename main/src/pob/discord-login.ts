// Deathloom fork: Discord sign-in for build sharing and the trade board.
//
// The Orbhoarder login service (worker/ in this repo, a Cloudflare Worker) checks a role in
// the group's Discord server and holds the only GitHub key for the builds repo. Orbhoarder
// starts PoB's SyncServer.lua with --test-base <service URL>, so the same device sign-in and
// Pull / Push code talks to the service instead of to GitHub. Pure logic only (no Electron),
// tested in tests/discord-login.test.mjs.

// The Orbhoarder login service (Cloudflare). Discord sign-in is offered once Path of Building
// supports --session-target (PobSync discordReady); empty = GitHub only.
export const DISCORD_LOGIN_URL = 'https://orbhoarder-login.orbhoarder.workers.dev/'

// Where the Discord sign-in is kept in Windows Credential Manager (SyncServer.lua
// --session-target). Not the PoB window's GitHub sign-in, so opening PoB never sends a Discord
// sign-in to GitHub (or the other way round). Path of Building versions without the option
// ignore it and share one place; switching sign-in then signs out first (PobSync setLogin).
export const DISCORD_SESSION_TARGET = 'PathOfBuilding-Fork/OrbhoarderDiscord'

// Private sharing (/v2) keeps its own sign-in: a v1 Discord sign-in can't be used for it
export const PRIVATE_SESSION_TARGET = 'PathOfBuilding-Fork/OrbhoarderPrivate'

// SyncServer.lua options when the local private-sharing gateway is in between
export function privateSyncArgs (gatewayBase: string): string[] {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/[A-Za-z0-9_-]+$/.test(gatewayBase)) return []
  return ['--test-base', gatewayBase, '--session-target', PRIVATE_SESSION_TARGET]
}

// Path of Building's sync may talk to the local gateway (PoB fork: plain http to 127.0.0.1)
export function pobSupportsPrivate (buildSyncWorkerLua: string): boolean {
  return buildSyncWorkerLua.includes('^http://127%.0%.0%.1:%d+/')
}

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
// GitHub (or using a GitHub token pasted into PoB), who keeps GitHub until they switch.
export function pickLogin (saved: unknown, signedIn: boolean, available: boolean): SyncLogin {
  if (!available) return 'github'
  if (saved === 'github' || saved === 'discord') return saved
  return signedIn ? 'github' : 'discord'
}

// SyncServer.lua options for the sign-in ([] = the PoB window's own GitHub sign-in)
export function syncArgs (login: SyncLogin, url: string = DISCORD_LOGIN_URL): string[] {
  const base = syncBase(login, url)
  return base ? ['--test-base', base, '--session-target', DISCORD_SESSION_TARGET] : []
}

// --test-base for SyncServer.lua ('' = talk to GitHub itself)
export function syncBase (login: SyncLogin, url: string = DISCORD_LOGIN_URL): string {
  return login === 'discord' && discordLoginAvailable(url) ? url.replace(/\/+$/, '') : ''
}

// The only host the sign-in page may open on
export function signInHost (login: SyncLogin, url: string = DISCORD_LOGIN_URL): string {
  return login === 'discord' && discordLoginAvailable(url) ? new URL(url).host : 'github.com'
}
