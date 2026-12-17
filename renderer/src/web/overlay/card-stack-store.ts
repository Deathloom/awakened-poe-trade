// Deathloom fork (idea 29): the open cards over the game, for card-stack.ts
import { reactive, computed } from 'vue'
import { stackOffsets, type StackCard } from './card-stack'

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
