// Deathloom fork (B1, 3 Dec): a build card image to paste in Discord. Stats, key
// gear and a small passive tree, drawn from the build file (PoB's saved stats) and
// the tree layout the Tree tab already has. Own drawing only: no GGG art, nothing
// uploaded; the card goes to the clipboard or a file the player picks.
// PoE1 and PoE2 (PoB-PoE2 builds use the same summary). Data prep here is pure.
import { wholeNumber } from '../format/numbers'

import type { PobBuildSummary, PobTreeMapLayout } from '@ipc/types'

export const CARD_W = 1200
export const CARD_H = 630

const STATS: Array<{ stat: string, label: string, pct?: boolean }> = [
  { stat: 'CombinedDPS', label: 'DPS' },
  { stat: 'Life', label: 'Life' },
  { stat: 'EnergyShield', label: 'Energy shield' },
  { stat: 'Mana', label: 'Mana' },
  { stat: 'Spirit', label: 'Spirit' },
  { stat: 'TotalEHP', label: 'Effective HP' },
  { stat: 'Armour', label: 'Armour' },
  { stat: 'Evasion', label: 'Evasion' },
  { stat: 'BlockChance', label: 'Block', pct: true },
  { stat: 'SpellSuppressionChance', label: 'Suppression', pct: true },
  { stat: 'FireResist', label: 'Fire res', pct: true },
  { stat: 'ColdResist', label: 'Cold res', pct: true },
  { stat: 'LightningResist', label: 'Lightning res', pct: true },
  { stat: 'ChaosResist', label: 'Chaos res', pct: true }
]

export interface CardStat { label: string, value: string }

export function formatStat (value: number, pct = false): string {
  if (pct) return `${Math.round(value)}%`
  const abs = Math.abs(value)
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  if (abs >= 1e4) return `${(value / 1e3).toFixed(1)}k`
  return wholeNumber(value)
}

// non-zero stats only (block 0, no ES…), at most `max`
export function cardStats (stats: Record<string, number | undefined>, max = 12): CardStat[] {
  const out: CardStat[] = []
  for (const s of STATS) {
    const v = stats[s.stat]
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    // a zero is worth showing for resistances only
    if (v === 0 && !/Resist$/.test(s.stat)) continue
    out.push({ label: s.label, value: formatStat(v, s.pct) })
    if (out.length >= max) break
  }
  return out
}

const SLOT_ORDER = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt']

export interface CardGear { slot: string, name: string, rarity: string }

// worn gear in slot order (no flasks, charms, jewels or swap weapons)
export function cardGear (items: PobBuildSummary['items'], max = 11): CardGear[] {
  const worn = items.filter(i => SLOT_ORDER.includes(i.slot) && (i.name || i.base))
  worn.sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
  return worn.slice(0, max).map(i => ({
    slot: i.slot,
    name: (i.rarity || '').toUpperCase() === 'UNIQUE' || (i.rarity || '').toUpperCase() === 'RARE'
      ? (i.name || i.base)
      : (i.base || i.name),
    rarity: (i.rarity || 'NORMAL').toUpperCase()
  }))
}

export function rarityColor (rarity: string): string {
  switch (rarity) {
    case 'UNIQUE': return '#d08a4a'
    case 'RARE': return '#f2e27a'
    case 'MAGIC': return '#8c9cff'
    case 'RELIC': return '#7fd47f'
    default: return '#d1d5db'
  }
}

export interface CardTreeDot { x: number, y: number, on: boolean, big: boolean }

// the tree scaled into a size x size box: every visible node (ascendancy: only the
// build's own), allocated ones flagged; layout node = [id, x, y, type, …, ascendancy]
export function treeDots (layout: PobTreeMapLayout, allocated: readonly number[], ascendancy: string | undefined, size: number): CardTreeDot[] {
  const on = new Set(allocated)
  const nodes = layout.nodes.filter(n => (!n[7] || n[7] === ascendancy) && n[3] !== 3 && n[3] !== 5)
  if (!nodes.length) return []
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity
  for (const n of nodes) {
    minX = Math.min(minX, n[1]); maxX = Math.max(maxX, n[1])
    minY = Math.min(minY, n[2]); maxY = Math.max(maxY, n[2])
  }
  const pad = 6
  const s = (size - pad * 2) / Math.max(maxX - minX, maxY - minY, 1)
  const ox = size / 2 - (minX + maxX) / 2 * s
  const oy = size / 2 - (minY + maxY) / 2 * s
  return nodes.map(n => ({ x: n[1] * s + ox, y: n[2] * s + oy, on: on.has(n[0]), big: n[3] === 1 || n[3] === 2 || n[3] === 4 }))
}

export interface CardInput {
  title: string
  game: 'poe1' | 'poe2'
  build: PobBuildSummary
  layout: PobTreeMapLayout | null
}

export function cardSubtitle (b: PobBuildSummary): string {
  return [
    b.level ? `Level ${b.level}` : '',
    b.ascendancy || b.className || '',
    b.mainSkill || ''
  ].filter(Boolean).join(' · ')
}

// draws the card; the canvas is CARD_W x CARD_H
export function drawBuildCard (ctx: CanvasRenderingContext2D, input: CardInput): void {
  const { build } = input
  ctx.fillStyle = '#10141c'
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  ctx.strokeStyle = '#3b4252'
  ctx.lineWidth = 2
  ctx.strokeRect(1, 1, CARD_W - 2, CARD_H - 2)

  ctx.textBaseline = 'top'
  ctx.fillStyle = '#f3f4f6'
  ctx.font = 'bold 34px sans-serif'
  ctx.fillText(clip(ctx, input.title, 760), 32, 28)
  ctx.fillStyle = '#9ca3af'
  ctx.font = '20px sans-serif'
  ctx.fillText(clip(ctx, cardSubtitle(build), 760), 32, 72)

  // stats
  let y = 122
  ctx.font = '19px sans-serif'
  for (const s of cardStats(build.stats)) {
    ctx.fillStyle = '#9ca3af'
    ctx.fillText(s.label, 32, y)
    ctx.fillStyle = '#f3f4f6'
    ctx.font = 'bold 19px sans-serif'
    const w = ctx.measureText(s.value).width
    ctx.fillText(s.value, 372 - w, y)
    ctx.font = '19px sans-serif'
    y += 32
  }

  // gear
  y = 122
  ctx.font = '16px sans-serif'
  for (const g of cardGear(build.items)) {
    ctx.fillStyle = '#6b7280'
    ctx.fillText(g.slot, 404, y + 2)
    ctx.fillStyle = rarityColor(g.rarity)
    ctx.font = '18px sans-serif'
    ctx.fillText(clip(ctx, g.name, 280), 504, y)
    ctx.font = '16px sans-serif'
    y += 32
  }

  // tree
  const size = 360
  const tx = CARD_W - size - 32
  const ty = 122
  ctx.fillStyle = '#161c28'
  ctx.fillRect(tx, ty, size, size)
  if (input.layout) {
    const dots = treeDots(input.layout, build.tree.nodes, build.ascendancy, size)
    for (const d of dots) {
      if (d.on) continue
      ctx.fillStyle = '#2e3a4f'
      ctx.fillRect(tx + d.x - 0.75, ty + d.y - 0.75, d.big ? 2.5 : 1.5, d.big ? 2.5 : 1.5)
    }
    for (const d of dots) {
      if (!d.on) continue
      ctx.fillStyle = d.big ? '#fde047' : '#facc15'
      const r = d.big ? 2.6 : 1.7
      ctx.beginPath(); ctx.arc(tx + d.x, ty + d.y, r, 0, Math.PI * 2); ctx.fill()
    }
  } else {
    ctx.fillStyle = '#6b7280'
    ctx.font = '16px sans-serif'
    ctx.fillText('Open the Passives tab once to add the tree', tx + 16, ty + size / 2 - 8)
  }
  ctx.fillStyle = '#9ca3af'
  ctx.font = '16px sans-serif'
  ctx.fillText(`${build.tree.nodes.length} passives`, tx, ty + size + 10)

  ctx.fillStyle = '#4b5563'
  ctx.font = '14px sans-serif'
  const foot = `Orbhoarder · Path of Building${input.game === 'poe2' ? ' (PoE2)' : ''}`
  ctx.fillText(foot, 32, CARD_H - 34)
}

function clip (ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > width) t = t.slice(0, -1)
  return t + '…'
}
