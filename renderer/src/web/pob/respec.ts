// Deathloom fork (backlog #20): what moving from one tree to another costs.
// PoE1: one Orb of Regret per refunded passive (poe.ninja price, or refund points
// from quests). PoE2 has no Orb of Regret: refunds cost gold in the passive tree,
// more at higher level. Pure (tested in tests/respec.test.mjs).

export function respecCost (o: { game: 'poe1' | 'poe2', refunds: number, regretChaos?: number | null, divineChaos?: number | null }): { text: string, title: string } {
  const n = Math.max(0, Math.round(o.refunds))
  if (o.game === 'poe2') {
    return {
      text: `${n} refund${n === 1 ? '' : 's'} (gold)`,
      title: 'PoE2 refunds passives for gold in the passive tree (no Orb of Regret); the gold per point goes up with your level. Refund outermost first.'
    }
  }
  const orbs = `${n} Orb${n === 1 ? '' : 's'} of Regret`
  const p = o.regretChaos
  if (!n || p == null || !(p > 0)) {
    return { text: orbs, title: 'One Orb of Regret per refunded passive (or a free refund point from quests). Refund outermost first.' }
  }
  const chaos = n * p
  const div = o.divineChaos && o.divineChaos > 0 ? chaos / o.divineChaos : 0
  const money = div >= 1 ? `${Math.round(div * 10) / 10} div` : `${chaos >= 10 ? Math.round(chaos) : Math.round(chaos * 10) / 10}c`
  return {
    text: `${orbs} ≈ ${money}`,
    title: `One Orb of Regret per refunded passive, ${Math.round(p * 100) / 100}c each on poe.ninja (fewer if you have free refund points from quests). Refund outermost first.`
  }
}
