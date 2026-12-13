// Deathloom fork: patch notes state shared by every window (localStorage +
// storage events), and the watcher the overlay window runs (main.ts). One
// request to GGG's public Patch Notes forum page every 30 minutes, only while
// Orbhoarder runs, off with Settings → Turn tools on/off → Patch notes check. 11 Dec 2026: per game (PoE2
// reads GGG's PoE2 patch notes forum and keeps its own state).
import { computed, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig, moduleEnabled, type Config } from '@/web/Config'
import { logNotice } from '../notice-log/notice-log'
import {
  STORAGE_KEY, CHECK_EVERY_MS, FIRST_CHECK_AFTER_MS,
  loadState, afterCheck, parseForumThreads, newestThread, markSeen, threadUrl, forumProxyPath,
  type PatchNotesState, type PatchGame
} from './patch-notes'

const GAMES: PatchGame[] = ['poe1', 'poe2']
export const patchGame = (): PatchGame => (AppConfig() as Config | null)?.game === 'poe2' ? 'poe2' : 'poe1'
const keyOf = (g: PatchGame) => g === 'poe2' ? `${STORAGE_KEY}.poe2` : STORAGE_KEY

function read (g: PatchGame): PatchNotesState {
  try { return loadState(localStorage.getItem(keyOf(g))) } catch { return {} }
}

const states = { poe1: shallowRef<PatchNotesState>(read('poe1')), poe2: shallowRef<PatchNotesState>(read('poe2')) }
// the active game's notes (the link, the dot and the title show these)
export const patchNotes = computed(() => states[patchGame()].value)

function save (g: PatchGame, s: PatchNotesState) {
  states[g].value = s
  try { localStorage.setItem(keyOf(g), JSON.stringify(s)) } catch {}
}

window.addEventListener('storage', (e) => {
  for (const g of GAMES) if (e.key === keyOf(g)) states[g].value = read(g)
})

// UI review 13 Dec 2026: only Turn tools on/off → Patch notes check switches it off. The old
// pob.patchNotesAlert (General) moves over on load and is ignored here, so a restored old
// backup can't turn the check off with no switch to turn it back on.
export function patchNotesOn (): boolean {
  return moduleEnabled('patch')
}

// the player opened the newest notes (of the game being played)
export function markPatchNotesSeen () {
  const g = patchGame()
  save(g, markSeen(read(g)))
}

// one read per game at a time (game switch + timer together: one notification)
const busy = new Set<PatchGame>()
async function check () {
  if (!patchNotesOn()) return
  const g = patchGame()
  if (busy.has(g)) return
  busy.add(g)
  try {
    const res = await Host.proxy(forumProxyPath(g))
    if (!res.ok) return
    const html = await res.text()
    const { state, notify } = afterCheck(read(g), newestThread(parseForumThreads(html)), Date.now())
    save(g, state)
    if (notify) {
      // Deathloom fork (N18): Recent alerts
      logNotice('patch', `New ${g === 'poe2' ? 'PoE2 ' : ''}patch notes: ${notify.title}`)
      try {
        const n = new Notification(g === 'poe2' ? 'New Path of Exile 2 patch notes' : 'New Path of Exile patch notes', { body: `${notify.title}\nClick to read them on pathofexile.com.`, silent: false })
        n.onclick = () => {
          window.open(threadUrl(notify.id), '_blank')
          save(g, markSeen(read(g)))
        }
      } catch {}
    }
  } catch {
    // offline, Cloudflare check, site down: try again next time
  } finally {
    busy.delete(g)
  }
}

let started = false
export function startPatchNotesWatch () {
  if (started) return
  started = true
  const since = Date.now() - (read(patchGame()).checkedAt ?? 0)
  const first = Math.max(FIRST_CHECK_AFTER_MS, CHECK_EVERY_MS - since)
  setTimeout(() => {
    // W15: not while Patch notes check is switched off in Settings → Switchboard
    const timed = () => { if (moduleEnabled('patch')) check().catch(() => {}) }
    timed()
    setInterval(timed, CHECK_EVERY_MS)
  }, first)
  // switched game: read that game's forum if it wasn't read in the last 30 minutes
  watch(patchGame, (g) => {
    if (moduleEnabled('patch') && Date.now() - (read(g).checkedAt ?? 0) > CHECK_EVERY_MS) check().catch(() => {})
  })
}
