// Deathloom fork (30 Dec 2026, ideas C1–C3): short notes on the price card about a recent game
// patch that changes what an item is worth. Checked against GGG's own patch notes:
// PoE2 1.0.1 (pathofexile2.com/community/post/24252, 23 Dec 2026). Pure logic, tested in
// tests/item-patch-notes.test.mjs. Each game keeps its own table; a game with no entry for
// the item shows nothing.

export interface PatchNote {
  // 'raise': the item could be worth more after a step (Divine Orb, Verisium)
  // 'info': worth knowing when you price it
  tone: 'raise' | 'info'
  text: string
}

export interface PatchNoteItem {
  game: 'poe1' | 'poe2'
  rarity?: string
  // unique name (refName) when the item is a unique
  uniqueName?: string
  // modifiers with their name (needs the advanced item text, Ctrl+Alt+C) and first roll
  mods?: Array<{ name?: string, value?: number }>
}

// PoE2 1.0.1: "The values on a number of underperforming offensive jewellery modifiers have been
// buffed. Existing items can be updated by using a Divine Orb". name → [old min, old max, new min, new max, what]
export const POE2_101_JEWELLERY: Record<string, [number, number, number, number, string]> = {
  'Searing': [8, 12, 12, 14, 'Fire Damage on rings'],
  'Sizzling': [13, 17, 15, 18, 'Fire Damage on rings'],
  'Blistering': [18, 22, 19, 23, 'Fire Damage on rings'],
  'Cauterising': [23, 28, 24, 28, 'Fire Damage on rings'],
  'Bitter': [8, 12, 12, 14, 'Cold Damage on rings'],
  'Biting': [13, 17, 15, 18, 'Cold Damage on rings'],
  'Alpine': [18, 22, 19, 23, 'Cold Damage on rings'],
  'Snowy': [23, 28, 24, 28, 'Cold Damage on rings'],
  'Charged': [8, 12, 12, 14, 'Lightning Damage on rings'],
  'Hissing': [13, 17, 15, 18, 'Lightning Damage on rings'],
  'Bolting': [18, 22, 19, 23, 'Lightning Damage on rings'],
  'Coursing': [23, 28, 24, 28, 'Lightning Damage on rings'],
  'Impure': [8, 12, 12, 14, 'Chaos Damage on rings'],
  'Tainted': [13, 17, 15, 18, 'Chaos Damage on rings'],
  'Clouded': [18, 22, 19, 23, 'Chaos Damage on rings'],
  'Darkened': [23, 28, 24, 28, 'Chaos Damage on rings'],
  "Apprentice's": [9, 14, 14, 18, 'Spell Damage on amulets'],
  "Adept's": [15, 20, 19, 23, 'Spell Damage on amulets'],
  "Scholar's": [21, 26, 24, 28, 'Spell Damage on amulets'],
  "Professor's": [27, 32, 29, 34, 'Spell Damage on amulets'],
  "Occultist's": [33, 38, 35, 41, 'Spell Damage on amulets'],
  "Incanter's": [39, 45, 42, 48, 'Spell Damage on amulets']
}

// PoE2 1.0.1: "Added Verisium Upgrades to the following Unique Weapons"
export const POE2_101_VERISIUM = ['Redbeak', 'Bluetongue', 'Greentusk', 'Edge of Confluence', "Winter's Bite", "Seske's Spoon", "Viper's Pledge", 'Ancestral Arbalest']

export function itemPatchNotes (item: PatchNoteItem): PatchNote[] {
  const out: PatchNote[] = []
  if (item.game !== 'poe2') return out
  for (const m of item.mods ?? []) {
    const row = m.name ? POE2_101_JEWELLERY[m.name] : undefined
    if (!row || typeof m.value !== 'number') continue
    const [oldMin, oldMax, newMin, newMax, what] = row
    // only a value the new range can't have is sure to be an old roll
    if (m.value < newMin && m.value >= oldMin && m.value <= oldMax) {
      out.push({ tone: 'raise', text: `Old roll: ${m.name} (${what}) is ${newMin}–${newMax}% since PoE2 1.0.1, this one has ${m.value}%. A Divine Orb rerolls it in the new range, so buyers may pay more than for its listed value.` })
    }
  }
  if (item.rarity === 'Unique' && item.uniqueName) {
    if (POE2_101_VERISIUM.includes(item.uniqueName)) {
      out.push({ tone: 'raise', text: `${item.uniqueName} can get a Verisium upgrade since PoE2 1.0.1, which can make it worth more than its listed price.` })
    }
    if (item.uniqueName === "Prospero's Coin") {
      out.push({ tone: 'info', text: "Prospero's Coin: PoE2 1.0.1 raised the ranges of many of its modifiers for new coins only; coins from before keep their old numbers, so compare listings with care." })
    }
  }
  return out
}
