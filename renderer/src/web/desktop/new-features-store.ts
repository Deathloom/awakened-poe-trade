// Deathloom fork (idea 26): which new-feature dots you've cleared (window only)
import { ref } from 'vue'
import { NEW_IN, SEEN_KEY, unseen, newFor, parseSeen } from './new-features'

const seen = ref<Set<string>>(new Set())
let loaded = false
function load () {
  if (loaded) return
  loaded = true
  try { seen.value = parseSeen(localStorage.getItem(SEEN_KEY)) } catch { /* private mode */ }
}

export function useNewFeatures (appVersion: () => string) {
  load()
  const list = () => unseen(NEW_IN, appVersion(), seen.value)
  return {
    newFor: (view: string, sub?: string) => newFor(list(), view, sub),
    // opening a tab clears its own dot; a window tab with sub-tabs clears with each sub-tab
    markSeen (view: string, sub?: string) {
      const where = sub ? `${view}/${sub}` : view
      const hit = list().filter(n => n.where === where)
      if (!hit.length) return
      const next = new Set(seen.value)
      for (const n of hit) next.add(`${n.version}:${n.where}`)
      seen.value = next
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...next])) } catch { /* private mode */ }
    }
  }
}
