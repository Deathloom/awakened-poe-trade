// Deathloom fork: the community wikis' drop data, read from their Cargo API (never
// from wiki pages). Shared by tools/gen-wiki-drops.mjs (the copy bundled with the app,
// refreshed weekly by the Data refresh workflow) and the app itself (main/src/WikiData.ts
// refreshes it once a day, so drop sources follow patches without a new release).
//
//   wiki-drops.json   (W4) price check drop line: uniques (restricted source, no longer
//                     drops, area level) and the drop level of every base
//   wiki-content.json drop sources of everything else with a restricted source (div
//                     cards, currency, fragments…) and, PoE1, the Harvest craft costs.
//                     Used by Content value and Advisor → Mechanic drops.
//
// Source: poewiki.net and poe2wiki.net. Their text is CC BY-NC-SA 3.0: Orbhoarder is
// free and non-commercial, the files and the app credit the wiki and link the licence,
// and the text is shortened (markup and hover boxes removed). Idea from woke-poe-trade
// (MIT), whose drop-data script reads the same tables; this one is written fresh.
// Requests go one at a time, half a second apart, with a plain User-Agent.

export const GAMES = {
  poe1: { host: 'https://www.poewiki.net', monsters: true, harvest: true },
  // the PoE2 wiki's monsters table is empty and PoE2 has no Harvest
  poe2: { host: 'https://www.poe2wiki.net', monsters: false, harvest: false }
}

export const LICENCE = 'Text from the Path of Exile community wiki, CC BY-NC-SA 3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/), shortened. Game data (c) Grinding Gear Games.'

// Item classes whose bases get a drop level (gear, flasks, jewels). Classes a game
// doesn't have return nothing.
const BASE_CLASSES = [
  'Amulet', 'Ring', 'Belt', 'Body Armour', 'Boots', 'Gloves', 'Helmet', 'Shield', 'Quiver',
  'Claw', 'Dagger', 'Rune Dagger', 'One Hand Sword', 'Thrusting One Hand Sword', 'One Hand Axe',
  'One Hand Mace', 'Sceptre', 'Wand', 'Bow', 'Staff', 'Warstaff', 'Two Hand Sword', 'Two Hand Axe',
  'Two Hand Mace', 'FishingRod', 'Crossbow', 'Spear', 'Flail', 'Focus', 'Buckler', 'Talisman',
  'Trap Tool', 'LifeFlask', 'ManaFlask', 'HybridFlask', 'UtilityFlask', 'Charm', 'Tincture',
  'Jewel', 'AbyssJewel'
]

const PAGE = 500
export const UA = 'Orbhoarder-data-builder (github.com/Deathloom/awakened-poe-trade)'
// one request at a time, this far apart (the wikis ask tools to keep it modest)
const REQUEST_GAP_MS = 500
const MAX_TEXT = 300
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// The wiki sends its markup HTML-escaped.
function decode (s) {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#0?39;/g, '\'').replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ').replace(/&#91;/g, '[').replace(/&#93;/g, ']')
    .replace(/&amp;/g, '&')
}

// Removes every element whose class marks it as shown only on hover (a whole item
// box inside an item link), with everything nested in it.
function stripHoverBoxes (s) {
  let out = ''
  let skip = 0
  for (const m of s.matchAll(/(<(span|div)\b[^>]*>)|(<\/(?:span|div)>)|([^<]+|<)/g)) {
    if (m[1]) {
      if (skip) skip++
      else if (/hoverbox__display|c-item-hoverbox__display/.test(m[1])) skip = 1
      else out += m[1]
    } else if (m[3]) {
      if (skip) skip--
      else out += m[3]
    } else if (!skip) out += m[4]
  }
  return out
}

export function plainText (s) {
  return stripHoverBoxes(decode(String(s ?? '')))
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\d+x\d+px\|link=[^|<]*\|alt=([^<|]*)/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\[(?:confirmation|citation) needed\]/gi, '')
    .replace(/'''?/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function clip (s) {
  return s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1).replace(/\s+\S*$/, '') + '…' : s
}

// One Cargo query. `get` fetches a URL and returns its parsed JSON, or throws (the
// tool passes Node's fetch, the app Electron's net.fetch); it is retried a few times.
async function cargo ({ host, get }, params) {
  const url = `${host}/w/api.php?` + new URLSearchParams({ action: 'cargoquery', format: 'json', ...params })
  for (let attempt = 1; ; attempt++) {
    try {
      const body = await get(url)
      if (!body || !Array.isArray(body.cargoquery)) throw new Error(`No rows from ${url}: ${JSON.stringify(body).slice(0, 300)}`)
      await sleep(REQUEST_GAP_MS)
      return body.cargoquery.map(r => r.title)
    } catch (err) {
      if (attempt >= 3) throw err
      await sleep(2000 * attempt)
    }
  }
}

async function all (src, params) {
  const rows = []
  for (let offset = 0; ; offset += PAGE) {
    const page = await cargo(src, { ...params, limit: String(PAGE), offset: String(offset) })
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}

async function monsterNames (src, ids) {
  const names = new Map()
  const list = [...ids].filter(id => /^[\w/]+$/.test(id))
  for (let i = 0; i < list.length; i += 40) {
    const chunk = list.slice(i, i + 40)
    const rows = await cargo(src, {
      tables: 'monsters',
      fields: 'metadata_id=id,name',
      where: `metadata_id IN (${chunk.map(id => `"${id}"`).join(',')})`,
      limit: '500'
    })
    for (const r of rows) names.set(r.id, plainText(r.name))
  }
  return names
}

// One unique can have several rows (versions, legacy copies). It drops if any row
// drops freely; otherwise restricted beats "no longer drops"; a text beats none.
export function mergeUniqueRows (rows) {
  const out = {}
  const free = new Set()
  const monsters = {}
  // lowest drop level per kind of row: 0 drops freely, 1 restricted, 2 no longer drops
  const levels = {}
  for (const row of rows) {
    const name = plainText(row.name)
    if (!name) continue
    const level = num(row['drop level'])
    const disabled = row['drop enabled'] === '0'
    const restricted = row['is drop restricted'] === '1'
    const prev = out[name] ?? {}
    const kind = disabled ? 2 : restricted ? 1 : 0
    const lv = levels[name] ??= [0, 0, 0]
    if (level && (!lv[kind] || level < lv[kind])) lv[kind] = level
    if (!disabled && !restricted) free.add(name)
    else {
      const text = clip(plainText(row['drop text']))
      if (restricted && !disabled) { prev.r = 1; delete prev.d } else if (!prev.r) prev.d = 1
      if (text && (!prev.t || (restricted && !disabled))) prev.t = text
      for (const m of String(row['drop monsters'] ?? '').split(',')) if (m.trim()) (monsters[name] ??= new Set()).add(m.trim())
    }
    out[name] = prev
  }
  for (const name of free) {
    delete out[name].r
    delete out[name].d
    delete out[name].t
    delete monsters[name]
  }
  for (const [name, e] of Object.entries(out)) {
    const lv = levels[name]
    const l = free.has(name) ? lv[0] : e.r ? lv[1] : lv[2]
    if (l) e.l = l
  }
  return { uniques: out, monsters }
}

export function mergeBaseRows (rows) {
  const out = {}
  for (const row of rows) {
    const name = plainText(row.name)
    const level = num(row['drop level'])
    if (!name || !level) continue
    const disabled = row['drop enabled'] === '0'
    const prev = out[name]
    // a base that drops beats a legacy copy of the same name
    if (!prev || (prev.d && !disabled) || (!!prev.d === disabled && level < prev.l)) {
      out[name] = disabled ? { l: level, d: 1 } : { l: level }
    }
  }
  return out
}

const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
const today = () => new Date().toISOString().slice(0, 10)

export async function buildWikiDrops (game, get) {
  const { host, monsters: withMonsters } = GAMES[game]
  const src = { host, get }
  const uniqueRows = await all(src, {
    tables: 'items',
    fields: 'name,drop_level,drop_enabled,is_drop_restricted,drop_text' + (withMonsters ? ',drop_monsters' : ''),
    where: 'rarity_id="unique"',
    order_by: 'name'
  })
  const { uniques, monsters } = mergeUniqueRows(uniqueRows)
  if (withMonsters) {
    const ids = new Set(Object.values(monsters).flatMap(s => [...s]))
    const names = await monsterNames(src, ids)
    for (const [name, set] of Object.entries(monsters)) {
      if (uniques[name].t) continue
      const named = [...new Set([...set].map(id => names.get(id)).filter(Boolean))]
      if (named.length) uniques[name].t = clip(`Drops from ${named.join(', ')}.`)
    }
  }
  const baseRows = await all(src, {
    tables: 'items',
    fields: 'name,drop_level,drop_enabled',
    where: `rarity_id="normal" AND drop_level>0 AND class_id IN (${BASE_CLASSES.map(c => `"${c}"`).join(',')})`,
    order_by: 'name'
  })
  const bases = mergeBaseRows(baseRows)
  const u = Object.values(uniques)
  if (u.length < 100 || Object.keys(bases).length < 100) throw new Error(`${game}: too few rows (${u.length} uniques, ${Object.keys(bases).length} bases)`)
  return {
    v: 1,
    source: `${host}/ (Cargo table "items"), ${today()}`,
    licence: LICENCE,
    uniques: sorted(uniques),
    bases: sorted(bases)
  }
}

// ---- wiki-content.json ----

const MAX_NAMES = 8
const listOf = (v) => String(v ?? '').split(',').map(s => s.trim()).filter(Boolean)
const names = (list) => list.length > MAX_NAMES ? `${list.slice(0, MAX_NAMES).join(', ')} and ${list.length - MAX_NAMES} more` : list.join(', ')

async function areaNames (src, ids) {
  const out = new Map()
  const list = [...ids].filter(id => /^[\w/]+$/.test(id))
  for (let i = 0; i < list.length; i += 40) {
    const chunk = list.slice(i, i + 40)
    const rows = await cargo(src, {
      tables: 'areas',
      fields: 'id,name',
      where: `id IN (${chunk.map(id => `"${id}"`).join(',')})`,
      limit: '500'
    })
    for (const r of rows) {
      const name = plainText(r.name)
      if (name) out.set(r.id, name)
    }
  }
  return out
}

// Non-unique items with a restricted source: the wiki's drop text, else "Drops from
// <monsters> in <areas>" built from its monster and area lists. Several rows of one
// name (versions): the first with a source wins.
export function contentDropRows (rows, monsterName = () => undefined, areaName = () => undefined) {
  const out = {}
  for (const row of rows) {
    const name = plainText(row.name)
    if (!name || out[name]) continue
    if (row['drop enabled'] === '0' || row['is drop restricted'] !== '1') continue
    let t = plainText(row['drop text'])
    if (!t) {
      const m = [...new Set(listOf(row['drop monsters']).map(monsterName).filter(Boolean))]
      const a = [...new Set(listOf(row['drop areas']).map(areaName).filter(Boolean))]
      if (m.length && a.length) t = `Drops from ${names(m)} in ${names(a)}.`
      else if (m.length) t = `Drops from ${names(m)}.`
      else if (a.length) t = `Drops in ${names(a)}.`
    }
    if (!t) continue
    out[name] = { c: plainText(row['class id']), t: clip(t) }
  }
  return out
}

// Harvest crafts with their lifeforce cost (Ruthless rows, game mode 2, left out).
export function harvestRows (rows) {
  const out = []
  const seen = new Set()
  for (const r of rows) {
    if (r['game mode'] === '2') continue
    const e = plainText(r.effect)
    if (!e || seen.has(e)) continue
    seen.add(e)
    const c = { e }
    for (const [k, f] of [['w', 'cost wild'], ['v', 'cost vivid'], ['p', 'cost primal'], ['s', 'cost sacred']]) {
      const n = num(r[f])
      if (n) c[k] = n
    }
    out.push(c)
  }
  return out.sort((a, b) => a.e < b.e ? -1 : a.e > b.e ? 1 : 0)
}

export async function buildWikiContent (game, get) {
  const { host, monsters: withMonsters, harvest } = GAMES[game]
  const src = { host, get }
  const rows = await all(src, {
    tables: 'items',
    fields: 'name,class_id,drop_text,drop_areas,drop_enabled,is_drop_restricted' + (withMonsters ? ',drop_monsters' : ''),
    where: 'rarity_id<>"unique" AND drop_enabled=1 AND is_drop_restricted=1',
    order_by: 'name'
  })
  // monster and area names only for rows without a drop text
  const bare = rows.filter(r => !plainText(r['drop text']))
  const mons = withMonsters ? await monsterNames(src, new Set(bare.flatMap(r => listOf(r['drop monsters'])))) : new Map()
  const areas = await areaNames(src, new Set(bare.flatMap(r => listOf(r['drop areas']))))
  const drops = contentDropRows(rows, id => mons.get(id), id => areas.get(id))
  if (Object.keys(drops).length < (game === 'poe1' ? 200 : 10)) throw new Error(`${game}: too few drop sources (${Object.keys(drops).length})`)
  const data = {
    v: 1,
    source: `${host}/ (Cargo tables "items", "areas"${withMonsters ? ', "monsters"' : ''}${harvest ? ', "harvest_crafting_options"' : ''}), ${today()}`,
    licence: LICENCE,
    drops: sorted(drops)
  }
  if (harvest) {
    const h = harvestRows(await all(src, {
      tables: 'harvest_crafting_options',
      fields: 'id,effect,cost_wild,cost_vivid,cost_primal,cost_sacred,game_mode',
      order_by: 'id'
    }))
    if (h.length) data.harvest = h
  }
  return data
}
