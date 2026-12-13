// Deathloom fork (backlog #36, PoE2): weapon-set point splits on the tree map. PoE2
// lets a passive work with only weapon set 1 or only weapon set 2 (PoB-PoE2 saves
// which in the build file; main reads it). Every other allocated passive works with
// both sets. Pure (tested in tests/weapon-sets.test.mjs).
import type { PobTreeAlloc } from '@ipc/types'

export type WeaponSet = 1 | 2

export interface WeaponSetSplit {
  set1: number
  set2: number
  // allocated passives (ascendancy not counted) that work with both sets
  both: number
  of: Map<number, WeaponSet>
}

// null when the build has no weapon-set passives (PoE1, or a PoE2 tree without any)
export function weaponSetSplit (alloc: Pick<PobTreeAlloc, 'weaponSets' | 'points'> | null | undefined): WeaponSetSplit | null {
  const ws = alloc?.weaponSets
  if (!ws || (!ws.set1.length && !ws.set2.length)) return null
  const of = new Map<number, WeaponSet>()
  for (const id of ws.set1) of.set(id, 1)
  for (const id of ws.set2) if (!of.has(id)) of.set(id, 2)
  let set1 = 0; let set2 = 0
  for (const s of of.values()) if (s === 1) set1++; else set2++
  return { set1, set2, both: Math.max(0, (alloc?.points ?? 0) - set1 - set2), of }
}

export const WEAPON_SET_COLOR: Record<WeaponSet, string> = { 1: '#fb7185', 2: '#60a5fa' }

export function weaponSetLabel (s: WeaponSet): string {
  return `Weapon set ${s} only`
}
