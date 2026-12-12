// Deathloom fork (W6 rest): cluster jewel enchants per size (data from
// tools/gen-cluster-enchants.py). PoE1 only: PoE2 has no cluster jewels.
import ENCHANTS from './cluster-enchants.json'

export const CLUSTER_ENCHANT_PREFIX = 'Added Small Passive Skills grant: '

export interface ClusterEnchant { name: string, ref: string }

// "Large Cluster Jewel" -> its enchants (empty for anything else)
export function clusterEnchants (baseName: string): ClusterEnchant[] {
  const size = /^(Large|Medium|Small) Cluster Jewel$/.exec(baseName)?.[1] as keyof typeof ENCHANTS | undefined
  return size ? ENCHANTS[size] : []
}
