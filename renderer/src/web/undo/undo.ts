// Deathloom fork (backlog #9, 11 Dec 2026): "Cleared. Undo" toast for 10 s after
// clearing or deleting something. Each window (desktop, overlay) has its own;
// UndoToast.vue shows it. The callers pass a function that puts the old data back.
import { shallowRef } from 'vue'
import { UndoSlot, type UndoOffer } from './undo-slot'
import { storageGame } from '../game-storage'

export const undoOffer = shallowRef<UndoOffer | null>(null)
const slot = new UndoSlot((o) => { undoOffer.value = o })

export function offerUndo (text: string, undo: () => void) {
  // most lists are kept per game: no undo into the other game's copy after a switch
  const game = storageGame()
  slot.offer(text, () => {
    if (storageGame() !== game) return
    try { undo() } catch (e) { console.error(e) }
  })
}
export function takeUndo (id?: number) { return slot.take(id) }
export function dismissUndo (id?: number) { slot.dismiss(id) }

// the stored copies of some localStorage keys, to put back as they were
export function keepStorage (keys: string[]): () => void {
  const was = keys.map(k => { try { return [k, localStorage.getItem(k)] as const } catch { return [k, null] as const } })
  return () => {
    for (const [k, v] of was) {
      try {
        if (v === null) localStorage.removeItem(k)
        else localStorage.setItem(k, v)
      } catch {}
    }
  }
}
