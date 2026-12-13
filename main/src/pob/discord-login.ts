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

// Which sign-in to use: always Discord. The old GitHub sign-in (and the GitHub-backed sync
// behind the login service) was switched off on 13 Dec 2026; builds only sync privately.
export function pickLogin (): SyncLogin {
  return 'discord'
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

// First private sync on a PC: BuildSync.json without the old GitHub sync's record of what was
// synced, or null when there is nothing to clear. The record is keyed by repo name, which the
// private sync shares, so without this a Pull from the (still empty) private store would take
// the player's synced builds as deleted by them and move them to "Deleted builds", and Push
// would never upload them. Without the record, Pull removes nothing and Push uploads them all.
export function withoutSyncState (text: string | null): string | null {
  if (!text) return null
  let v: unknown
  try { v = JSON.parse(text) } catch { return null }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const st = o.state
  if (!st || typeof st !== 'object' || Object.keys(st).length === 0) return null
  return JSON.stringify({ ...o, state: {} }, null, 2)
}
