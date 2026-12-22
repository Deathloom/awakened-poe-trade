// Deathloom fork (idea 29): the open cards over the game, for card-stack.ts
import { reactive, computed, ref } from 'vue'
import { stackOffsets, type StackCard } from './card-stack'
import { Host } from '@/web/background/IPC'

const open = reactive(new Map<number, StackCard>())

export function putCard (c: StackCard): void {
  const was = open.get(c.id)
  if (was && was.key === c.key && was.height === c.height) return
  // keep its place in the line while it stays open
  open.set(c.id, was && was.key === c.key ? { ...c, openedAt: was.openedAt } : c)
}

export function dropCard (id: number): void {
  open.delete(id)
}

export const cardOffsets = computed(() => stackOffsets([...open.values()]))

// 22 Dec ideas #38: Settings → Hotkeys → Hide all cards over the game. One press hides
// every card (they keep their state), the next brings them back.
export const cardsHidden = ref(false)
export function toggleCardsHidden (): boolean {
  cardsHidden.value = !cardsHidden.value
  return cardsHidden.value
}
Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
  if (e.target === 'hide-cards') toggleCardsHidden()
})
