// Deathloom fork: turns the raw Conquerors of Wraeclast table dump (tools/gen-conquerors.mjs
// dump) into the compact file the PoE2 Conquerors helper reads
// (renderer/public/data/poe2/conquerors.json).
//
// Only columns we could tie to something are kept. How each one was tied is in
// FIELD_NOTES below and shown in the app: "game" = the game's own label or text,
// "checked" = an unnamed column whose numbers matched poe2db for several rows (read by
// hand, not scraped), "inferred" = an unnamed column whose meaning follows from the data
// itself but wasn't matched anywhere, "unknown" = kept as a number with no meaning.
// When GGG adds or moves columns, the dump stops on a schema width mismatch, and
// checkColumns below stops when a column this reads is gone or changed type, so a
// schema change can't quietly shift numbers into the wrong fields.

const NONE = -16843010 // the game's "no row" value in i32 columns

export const FIELD_NOTES = {
  'troop.power': 'checked',
  'troop.life': 'checked',
  'troop.damage': 'checked',
  'troop.bastionGold': 'checked',
  'troop.atlasGold': 'checked',
  'troop.jade': 'inferred',
  'troop.from': 'inferred',
  'troop.props': 'inferred',
  'troop.veterancy': 'inferred',
  'advantage.direction': 'inferred',
  'battle.enemyNumber': 'unknown',
  'battle.enemyFront': 'inferred',
  'battle.enemyWave': 'unknown',
  'building.cost': 'checked',
  'building.requires': 'inferred',
  'building.alsoLinked': 'unknown',
  'currency.numbers': 'unknown'
}

// "[Forgemark|Greater Forgemark]" -> "Greater Forgemark"
export function plain (s) {
  return String(s ?? '').replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[([^\]]*)\]/g, '$1').replace(/\r\n/g, '\n').trim()
}

const row = (v) => (v == null || v === NONE || v < 0) ? null : v

// every column the builder reads, with the type the schema gave it when the fields were
// tied (s string, f foreignrow, r row, i i32, h i16, b bool, [] = list)
export const COLUMNS = {
  ConquerorsFactions: 'Id:s _c4:s _c6:s Description:s',
  ConquerorsTroopTags: 'Id:s Name:s',
  ConquerorsTroopResistances: 'Id:s',
  ConquerorsTroopProperties: 'Id:s Name:s Description:s ConquerorsTroopTag2:f',
  ConquerorsAtlasRecruits: 'ConquerorsTroopType:f _c4:i',
  ConquerorsTroopTypes: '_c0:s Name:s Description:s _c1:f _c23:f _c8:i ConquerorsUnitType1:f ConquerorsTroopTags:f[] ConquerorsTroopResistances:f[] _c6:f[] _c5:r _c24:i _c26:i',
  ConquerorsUnitTypes: '_c3:i _c4:i',
  ConquerorsTroopVeterancy: 'Id:s',
  ConquerorsTroopAdvantages: '_c0:f _c1:f',
  ConquerorsMissions: 'Id:s Name:s Description:s',
  ConquerorsMissionEnemyTroops: 'ConquerorsMission:f ConquerorsTroopType:f _c4:i _c1:b _c2:b',
  ConquerorsCastleUpgrades: 'Id:s Name:s ConquerorsFaction:f ConquerorsTroopType:f Description:s _c1:i _c3:i _c11:r[] ConquerorsTownResource:f Stats:f[] _c14:i[]',
  ConquerorsCommanders: 'Name:s _c1:s _c2:s',
  ConquerorsCurrencyTypes: 'Name:s _c9:s _c8:b ItemClasses:f[] _c2:i _c3:i _c4:h',
  ConquerorsPvPMissions: 'ConquerorsFaction:f'
}
const TYPE = { s: 'string', f: 'foreignrow', r: 'row', i: 'i32', h: 'i16', b: 'bool' }

export function checkColumns (raw) {
  const bad = []
  for (const [name, spec] of Object.entries(COLUMNS)) {
    const cols = new Map((raw.tables[name]?.columns ?? []).map(c => [c.key, c]))
    for (const part of spec.split(' ')) {
      const [key, code] = part.split(':')
      const c = cols.get(key)
      const type = TYPE[code[0]]
      const array = code.endsWith('[]')
      if (!c) bad.push(`${name}.${key} is gone`)
      else if (c.type !== type || !!c.array !== array) bad.push(`${name}.${key} is ${c.type}${c.array ? '[]' : ''}, expected ${type}${array ? '[]' : ''}`)
    }
  }
  if (bad.length) throw new Error(`conquerors: the schema changed under columns this reads, check the labels again:\n  ${bad.join('\n  ')}`)
}

function table (raw, name) {
  const t = raw.tables[name]
  if (!t) throw new Error(`conquerors: table ${name} missing from the dump`)
  return t.rows
}

const ELEMENT_PROP = { DamageFire: 'fire', DamageCold: 'cold', DamageLightning: 'lightning' }
const TAG_ORDER = ['Ranged', 'Melee', 'Beast', 'Undead', 'Human', 'Lightweight', 'Gargantuan']
// rows 0-3 resistant, 4-7 vulnerable, each Fire, Cold, Lightning, Physical
const RESIST_ORDER = ['FireResistant', 'ColdResistant', 'LightningResistant', 'PhysicalResistant', 'FireVulnerable', 'ColdVulnerable', 'LightningVulnerable', 'PhysicalVulnerable']

export function buildConquerors (raw) {
  const factions = table(raw, 'ConquerorsFactions')
  const tags = table(raw, 'ConquerorsTroopTags')
  const resists = table(raw, 'ConquerorsTroopResistances')
  const props = table(raw, 'ConquerorsTroopProperties')
  const troops = table(raw, 'ConquerorsTroopTypes')
  const units = table(raw, 'ConquerorsUnitTypes')
  const veterancy = table(raw, 'ConquerorsTroopVeterancy')
  const atlas = table(raw, 'ConquerorsAtlasRecruits')
  const adv = table(raw, 'ConquerorsTroopAdvantages')
  const missions = table(raw, 'ConquerorsMissions')
  const enemies = table(raw, 'ConquerorsMissionEnemyTroops')
  const upgrades = table(raw, 'ConquerorsCastleUpgrades')
  const commanders = table(raw, 'ConquerorsCommanders')
  const currencies = table(raw, 'ConquerorsCurrencyTypes')
  const pvp = table(raw, 'ConquerorsPvPMissions')
  const stats = raw.refs?.Stats ?? []
  const itemClasses = raw.refs?.ItemClasses ?? []

  checkColumns(raw)
  // sanity: the tag and resistance table orders are what the app's counter rules use
  const tagNames = tags.map(t => t.Id)
  if (TAG_ORDER.some((t, i) => tagNames[i] !== t)) throw new Error(`conquerors: troop tag order changed: ${tagNames.join(', ')}`)
  const resistNames = resists.map(r => r.Id)
  if (RESIST_ORDER.some((t, i) => resistNames[i] !== t)) throw new Error(`conquerors: troop resistance order changed: ${resistNames.join(', ')}`)

  const castleFactions = new Set(pvp.map(p => p.ConquerorsFaction))
  const outFactions = factions.map(f => ({
    i: f._i,
    id: f.Id,
    name: plain(f._c4) || f.Id,
    town: plain(f._c6) || null,
    description: plain(f.Description) || null,
    castle: castleFactions.has(f._i)
  }))

  const outProps = props.map(p => {
    const element = ELEMENT_PROP[p.Id] ?? null
    const against = row(p.ConquerorsTroopTag2)
    return {
      i: p._i,
      id: p.Id,
      name: plain(p.Name),
      text: plain(p.Description) || null,
      // "Effective against X" names the tag it hits harder; Blocks Ranged names Ranged
      tag: p.Id.startsWith('Effective') || p.Id === 'BlocksRanged' ? against : null,
      element
    }
  })

  const atlasCost = new Map()
  for (const a of atlas) if (row(a.ConquerorsTroopType) != null && !atlasCost.has(a.ConquerorsTroopType)) atlasCost.set(a.ConquerorsTroopType, a._c4)

  const outTroops = troops.map(t => {
    const u = units[t.ConquerorsUnitType1] ?? null
    return {
      i: t._i,
      id: t._c0,
      name: plain(t.Name),
      description: plain(t.Description) || null,
      faction: row(t._c1) ?? 0,
      veterancy: veterancy[t._c23]?.Id ?? null,
      power: t._c8,
      life: u ? u._c3 : null,
      damage: u ? u._c4 : null,
      tags: (t.ConquerorsTroopTags ?? []).slice(),
      resist: (t.ConquerorsTroopResistances ?? []).filter(r => r < 4),
      vuln: (t.ConquerorsTroopResistances ?? []).filter(r => r >= 4).map(r => r - 4),
      props: Array.isArray(t._c6) ? t._c6.slice() : [],
      from: row(t._c5),
      bastionGold: t._c24 > 0 ? t._c24 : null,
      atlasGold: atlasCost.get(t._i) ?? null,
      jade: t._c26 > 0 ? t._c26 : null
    }
  })

  // campaign battles only (the endgame and castle rows have no names)
  const outBattles = []
  for (const m of missions) {
    const name = plain(m.Name)
    if (!name) continue
    const act = /_G(\d)Q(\d)/.exec(m.Id)
    outBattles.push({
      i: m._i,
      id: m.Id,
      name,
      description: plain(m.Description) || null,
      chapter: act ? Number(act[1]) : null,
      step: act ? Number(act[2]) : null,
      enemies: enemies.filter(e => e.ConquerorsMission === m._i && row(e.ConquerorsTroopType) != null)
        .map(e => ({ troop: e.ConquerorsTroopType, n: e._c4, front: !!e._c1, wave: e._c2 ? 2 : 1 }))
    })
  }
  outBattles.sort((a, b) => (a.chapter ?? 99) - (b.chapter ?? 99) || (a.step ?? 99) - (b.step ?? 99))

  const outBuildings = upgrades.map(u => ({
    i: u._i,
    id: u.Id,
    name: plain(u.Name),
    faction: row(u.ConquerorsFaction) ?? 0,
    troop: row(u.ConquerorsTroopType),
    description: plain(u.Description) || null,
    cost: u._c1,
    requires: row(u._c3),
    alsoLinked: (u._c11 ?? []).slice(),
    resource: row(u.ConquerorsTownResource),
    stats: (u.Stats ?? []).map((s, k) => ({ id: stats[s]?.Id ?? `stat ${s}`, value: u._c14?.[k] ?? null }))
  }))

  const outCommanders = commanders.map(c => ({ i: c._i, name: plain(c.Name), title: plain(c._c2) || null, army: plain(c._c1) || null }))

  const outCurrencies = currencies.map(c => {
    const name = plain(c.Name)
    const group = /\(([^)]+)\)/.exec(plain(c._c9))?.[1] ?? null
    return {
      i: c._i,
      name,
      kind: /Bloodmark/i.test(c.Name) ? 'bloodmark' : (c._c8 ? 'upgrading' : 'forgemark'),
      group,
      itemClasses: [...new Set((c.ItemClasses ?? []).map(i => itemClasses[i]?.Name ?? `class ${i}`))],
      numbers: [c._c2, c._c3],
      order: c._c4
    }
  })

  return {
    v: 1,
    patch: raw.patch,
    schemaCreatedAt: raw.schemaCreatedAt,
    fields: FIELD_NOTES,
    factions: outFactions,
    tags: tags.map(t => ({ i: t._i, id: t.Id, name: plain(t.Name) || t.Id })),
    resistances: ['Fire', 'Cold', 'Lightning', 'Physical'],
    properties: outProps,
    troops: outTroops,
    advantages: adv.filter(a => row(a._c0) != null && row(a._c1) != null).map(a => [a._c0, a._c1]),
    battles: outBattles,
    buildings: outBuildings,
    commanders: outCommanders,
    currencies: outCurrencies
  }
}
