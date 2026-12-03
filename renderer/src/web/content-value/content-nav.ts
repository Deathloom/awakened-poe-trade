// Deathloom fork (Advisor: mechanic drops, 3 Dec 2026): the Advisor's "Content value"
// button. Profit switches to its Content value tab and that tab picks this content id.
import { ref } from 'vue'

export const contentFocus = ref<string | null>(null)

export function openContent (id: string) {
  // set to null first so asking twice for the same content still triggers watchers
  contentFocus.value = null
  queueMicrotask(() => { contentFocus.value = id })
}
