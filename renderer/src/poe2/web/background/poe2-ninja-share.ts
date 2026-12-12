// Deathloom fork (review item 9): this window's one copy of poe.ninja's PoE2 lists,
// used by both the PoE2 price check and the Market tools (see ninja-poe2-lists.ts).
import { Host } from '@/web/background/IPC'
import { staleAtOf } from '@/web/background/price-staleness'
import { Poe2ListsShare } from './ninja-poe2-lists'

export const poe2NinjaLists = new Poe2ListsShare(async (path, category, signal) => {
  const response = await Host.proxy(path, { signal })
  if (!response.ok) throw new Error(`poe.ninja ${category.type}: ${response.status}`)
  // Deathloom fork (N17): an old copy (poe.ninja down) is used, and retried sooner
  const staleAt = staleAtOf(response)
  return { json: await response.json(), staleAt }
})
