// Deathloom fork: who may talk to the overlay's local server.
//
// The server listens on 127.0.0.1 (random port), but any web page open in a
// browser can still try ws://127.0.0.1:<port>/events (browsers allow cross-site
// WebSockets), and a DNS-rebinding page can even look same-origin. Over that
// socket a page could send overlay commands (chat, build push, reports...).
// So:
// - the Host header must be the loopback address the server runs on (rebinding
//   pages carry their own host name), unless --listen asked for another host;
// - a browser request that says where it comes from (Origin) must come from
//   the overlay's own pages (same host:port as the request);
// - file paths from URLs must stay inside their folder;
// - with --listen, requests from other devices (not loopback) must carry the
//   remote key: ?key=… once (the server then sets a cookie) or that cookie.

import * as path from 'path'

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

function hostName (hostHeader: string): string {
  // "[::1]:8584" -> "[::1]", "localhost:8584" -> "localhost"
  if (hostHeader.startsWith('[')) return hostHeader.slice(0, hostHeader.indexOf(']') + 1)
  return hostHeader.split(':')[0]
}

export interface GuardOptions {
  // --listen host (other than loopback): that name / address is accepted too
  listenHost?: string
  // required from other devices (non-loopback Host) when set
  remoteKey?: string
}

export const REMOTE_KEY_COOKIE = 'orbhoarder_key'

// the key a request carries: ?key=… in the URL, else the cookie
export function requestKey (url: string | undefined, cookie: string | undefined): string | undefined {
  const m = /[?&]key=([A-Za-z0-9_-]{16,128})(?:&|$)/.exec(url ?? '')
  if (m) return m[1]
  for (const part of (cookie ?? '').split(';')) {
    const [k, v] = part.trim().split('=')
    if (k === REMOTE_KEY_COOKIE && v) return v
  }
  return undefined
}

// constant-time compare (no early exit on the first different character)
function sameKey (a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Deathloom fork (F1 review, 20 Nov 2026): the connection's own address. The Host
// header is written by the sender, so another device could send "Host: 127.0.0.1"
// and skip the key; the socket address can't be faked that way.
export function isLoopbackAddress (address: string | undefined): boolean {
  if (!address) return false
  const a = address.toLowerCase().replace(/^::ffff:/, '')
  return a === '::1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(a)
}

export function isAllowedRequest (
  headers: { host?: string, origin?: string, secFetchSite?: string, key?: string, remoteAddress?: string },
  opts: GuardOptions = {}
): boolean {
  const host = (headers.host ?? '').toLowerCase()
  if (!host) return false
  const name = hostName(host)
  const listen = opts.listenHost?.toLowerCase()
  const listensWide = listen === '0.0.0.0' || listen === '::'
  // another device: by the Host it asked for, or by where the connection comes from
  const otherDevice = !LOOPBACK.has(name) ||
    (headers.remoteAddress !== undefined && !isLoopbackAddress(headers.remoteAddress))
  if (otherDevice) {
    if (!(listen && (listensWide || name === listen))) return false
    // another device: only with the remote key (no key configured = refused)
    if (!opts.remoteKey || !headers.key || !sameKey(headers.key, opts.remoteKey)) return false
  }
  // Deathloom fork: a page on another site (image tag, link, form) is never let in,
  // even when the browser sends no Origin (Sec-Fetch-Site still says cross-site)
  if (headers.secFetchSite?.toLowerCase() === 'cross-site') return false
  const origin = headers.origin
  // No Origin: not a cross-site browser request (Electron windows loading the
  // page, the overlay's own GETs, local tools)
  if (origin === undefined || origin === '') return true
  try {
    const u = new URL(origin)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
    return u.host.toLowerCase() === host
  } catch {
    return false
  }
}

// path from a URL inside baseDir, or null if it would leave it
export function safeJoin (baseDir: string, urlPath: string): string | null {
  let rel: string
  try {
    rel = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  if (rel.includes('\0')) return null
  const base = path.resolve(baseDir)
  const full = path.resolve(base, '.' + path.sep + rel.replace(/^[\\/]+/, ''))
  return (full === base || full.startsWith(base + path.sep)) ? full : null
}

// Deathloom fork (F1 review, Gerhard 20 Nov 2026): what a phone or other device
// (a connection that isn't this PC, with the key) may ask for. Panels work as on
// the PC; settings, folders, installs, sign-in and anything that sends input to
// the game stay on this PC.
// Deathloom fork (S1, 27 Nov 2026): an explicit allow-list. An event that is in
// neither list (a new one nobody sorted yet) is refused from other devices;
// tests/logic.test.mjs fails until every CLIENT->MAIN:: event in ipc/types.ts is
// in exactly one of the two lists.
export const FROM_OTHER_DEVICES = new Set([
  // Deathloom fork (NeverSink tiers): read-only tier lists (main downloads at most once a day)
  'CLIENT->MAIN::neversink-tiers',
  'CLIENT->MAIN::atlas-files',
  'CLIENT->MAIN::build-notes',
  // read-only GGG tree data (fetched at most once a day)
  'CLIENT->MAIN::ggg-tree',
  'CLIENT->MAIN::pob-builds',
  'CLIENT->MAIN::pob-compare',
  'CLIENT->MAIN::pob-craft',
  'CLIENT->MAIN::pob-defaults',
  'CLIENT->MAIN::pob-edit',
  'CLIENT->MAIN::pob-gear',
  'CLIENT->MAIN::pob-gems',
  'CLIENT->MAIN::pob-impact',
  'CLIENT->MAIN::pob-import',
  'CLIENT->MAIN::pob-manage-build',
  'CLIENT->MAIN::pob-build-versions',
  'CLIENT->MAIN::pob-friend-builds',
  'CLIENT->MAIN::pob-plan',
  'CLIENT->MAIN::pob-pull-diff',
  'CLIENT->MAIN::pob-timeless',
  'CLIENT->MAIN::pob-runes',
  'CLIENT->MAIN::pob-supports',
  'CLIENT->MAIN::pob-tree',
  'CLIENT->MAIN::pob-tree-map',
  'CLIENT->MAIN::read-game-log',
  'CLIENT->MAIN::report-error',
  'CLIENT->MAIN::user-report',
  'CLIENT->MAIN::write-clipboard',
  // only some ops / actions (see allowedFromOtherDevice)
  'CLIENT->MAIN::user-action',
  'CLIENT->MAIN::pob-sync',
  'CLIENT->MAIN::price-alerts'
])
export const NOT_FROM_OTHER_DEVICES = new Set([
  'CLIENT->MAIN::save-config',
  'CLIENT->MAIN::update-host-config',
  'CLIENT->MAIN::tools',
  'CLIENT->MAIN::pob-pick-folder',
  'CLIENT->MAIN::pob-install',
  // Deathloom fork (B3): downloads and starts PoB-PoE2 on this PC
  'CLIENT->MAIN::pob2',
  'CLIENT->MAIN::pob-copy-builds',
  'CLIENT->MAIN::pob-setup-probe',
  // Deathloom fork (B4): writes a file next to PoB on this PC
  'CLIENT->MAIN::pob-unique-prices',
  'CLIENT->MAIN::hud-size',
  'CLIENT->MAIN::hud-hover',
  'CLIENT->MAIN::hud-drag',
  'CLIENT->MAIN::hud-resize',
  'CLIENT->MAIN::hud-typing',
  'CLIENT->MAIN::hud-panel',
  'CLIENT->MAIN::hud-gear-action',
  // Deathloom fork (Q6 review): only this PC's overlay says it was used last
  // (that window gets the price check's item text). The stash tracker's events
  // went with it (audit 3 Dec); unlisted events are refused from phones anyway.
  'CLIENT->MAIN::used-recently',
  // Deathloom fork (Q8): the lines written while Orbhoarder was closed are handed
  // out once; only this PC's level recorder may take them (a phone asking first
  // left levels, deaths and act splits uncounted)
  'CLIENT->MAIN::game-log-catchup',
  // Deathloom fork (N12, N14): what you share with your group is chosen on this PC
  // Deathloom fork (Q10): reading / writing loot filter files stays on this PC
  'CLIENT->MAIN::loot-filter',
  // Deathloom fork (Q26): this PC's own timings only (a phone's would mix in its network)
  'CLIENT->MAIN::health',
  // Deathloom fork (error log): only this PC's scans write to its log file
  'CLIENT->MAIN::scan-misread',
  // Deathloom fork (problem dot): only this PC marks its errors as seen
  'CLIENT->MAIN::problems',
  // Deathloom fork: private sharing keys, recovery code and approvals stay on this PC
  'CLIENT->MAIN::pob-private',
  // Deathloom fork (milestones): only this PC posts in #milestones or takes posts down
  'CLIENT->MAIN::milestone',
  // Deathloom fork (1 Jan 2027): settings sync uses this PC's keys and replaces its settings
  'CLIENT->MAIN::settings-sync',
  // Deathloom fork (1 Jan 2027): controller keys press keys in the game on this PC
  'CLIENT->MAIN::gamepad-action'
])
const USER_ACTIONS_FROM_OTHER_DEVICES = new Set(['open-window-view'])
const POB_SYNC_FROM_OTHER_DEVICES = new Set(['status', 'pull', 'push', 'syncNow'])
// Deathloom fork (Q6): a phone sees price alerts but only the PC adds or removes them
const PRICE_ALERTS_FROM_OTHER_DEVICES = new Set(['list', 'ack'])

// Events a window may send to main: CLIENT->MAIN:: and the overlay page's own
// OVERLAY->MAIN:: (price check area, focus the game). Dropping the second kind in
// 1.0.96 left the price check unclickable (hotfix 1.0.97).
export function isClientEvent (name: unknown): name is string {
  return typeof name === 'string' && (name.startsWith('CLIENT->MAIN::') || name.startsWith('OVERLAY->MAIN::'))
}

export function allowedFromOtherDevice (name: string, payload: unknown): boolean {
  // only listed events; overlay window control (OVERLAY->MAIN::) is for this PC's overlay only
  if (!FROM_OTHER_DEVICES.has(name)) return false
  const op = (key: string) => (payload != null && typeof payload === 'object') ? (payload as Record<string, unknown>)[key] : undefined
  if (name === 'CLIENT->MAIN::user-action') return USER_ACTIONS_FROM_OTHER_DEVICES.has(String(op('action')))
  if (name === 'CLIENT->MAIN::pob-sync') return POB_SYNC_FROM_OTHER_DEVICES.has(String(op('op')))
  if (name === 'CLIENT->MAIN::price-alerts') return PRICE_ALERTS_FROM_OTHER_DEVICES.has(String(op('op')))
  return true
}
