// Deathloom fork: the site pages inside the Orbhoarder window. Cut list 22 Dec 2026
// (Gerhard): GGG's trade site and poe.ninja inside the window went (Trade buttons open your
// browser), so only the Lab page is left: poelab.com (today's labyrinth layouts), shown
// as-is, ads included, in its own session. Nothing is read from or copied off the page.

import { session, type WebContents, type WebPreferences } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import { openWebLink } from '../safe-open'

export const LAB_PARTITION = 'persist:loot-goblin-poelab'
const LAB_HOSTS = ['poelab.com']

// the sessions of the removed Trade site and poe.ninja tabs (their sign-ins stay on disk
// otherwise); cleared once at start when their folder is still there
export const REMOVED_PARTITIONS = ['persist:loot-goblin-trade-site', 'persist:loot-goblin-poe-ninja'] as const
export function removedPartitionDirs (userData: string): string[] {
  return REMOVED_PARTITIONS.map(p => join(userData, 'Partitions', p.slice('persist:'.length)))
}
export async function clearRemovedSiteSessions (userData: string): Promise<number> {
  let n = 0
  for (const [i, dir] of removedPartitionDirs(userData).entries()) {
    if (!existsSync(dir)) continue
    const ses = session.fromPartition(REMOVED_PARTITIONS[i])
    await ses.clearStorageData()
    await ses.clearCache()
    n++
  }
  return n
}

function hostIn (url: string, hosts: string[]): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return false
    return hosts.some(h => u.hostname === h || u.hostname.endsWith('.' + h))
  } catch {
    return false
  }
}

// Each in-app site tab: its own session and the only hosts it may navigate to
interface SiteTab { partition: string, hosts: string[], ready: boolean }
const SITE_TABS: SiteTab[] = [
  { partition: LAB_PARTITION, hosts: LAB_HOSTS, ready: false }
]

function hardenSession (tab: SiteTab) {
  if (tab.ready) return
  tab.ready = true
  const ses = session.fromPartition(tab.partition)
  // no notifications, camera, location, clipboard reads … for the site
  ses.setPermissionRequestHandler((_wc, _perm, cb) => { cb(false) })
  ses.setPermissionCheckHandler(() => false)
  // nothing gets downloaded through the tab
  ses.on('will-download', (e) => { e.preventDefault() })
}

// call from the window's 'will-attach-webview'
export function prepareSiteWebview (webPreferences: WebPreferences, params: Record<string, string>): boolean {
  delete webPreferences.preload
  webPreferences.nodeIntegration = false
  webPreferences.nodeIntegrationInSubFrames = false
  webPreferences.contextIsolation = true
  webPreferences.sandbox = true
  webPreferences.webSecurity = true
  webPreferences.allowRunningInsecureContent = false
  const tab = SITE_TABS.find(t => t.partition === params.partition)
  if (!tab) return false
  if (params.src && params.src !== 'about:blank' && !hostIn(params.src, tab.hosts)) return false
  hardenSession(tab)
  return true
}

// call from the window's 'did-attach-webview'
export function guardSiteWebview (contents: WebContents) {
  // which tab this is (by its session); unknown → allowed nowhere
  const tab = SITE_TABS.find(t => contents.session === session.fromPartition(t.partition))
  const hosts = tab?.hosts ?? []
  const isLab = tab?.partition === LAB_PARTITION
  let lastExternal = 0
  // pop-ups: sign-in pages stay in the tab, everything else opens in the browser
  contents.setWindowOpenHandler((details) => {
    if (hostIn(details.url, hosts)) {
      void contents.loadURL(details.url)
    } else if (isLab) {
      // poelab has ads: only links (new tab), at most one a second, so a
      // pop-up ad can't flood your browser
      const now = Date.now()
      const isLink = details.disposition === 'foreground-tab' || details.disposition === 'background-tab'
      if (isLink && now - lastExternal > 1000) {
        lastExternal = now
        openWebLink(details.url)
      }
    } else {
      openWebLink(details.url)
    }
    return { action: 'deny' }
  })
  const guard = (e: Electron.Event<{ isMainFrame?: boolean }>, url: string) => {
    // ads / captchas in frames inside the page may redirect; only the page itself is held to the hosts
    if (e.isMainFrame === false) return
    if (!hostIn(url, hosts)) {
      e.preventDefault()
      openWebLink(url)
    }
  }
  contents.on('will-navigate', guard)
  contents.on('will-redirect', guard)
}
