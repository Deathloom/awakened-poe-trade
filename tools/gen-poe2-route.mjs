// Deathloom fork (PoE2 parity P3): PoE2 campaign guide route (PoE2 1.0: acts 1-6, no interludes).
//
// Turns Exile UI's PoE2 levelling guide (MIT, (c) 2022 Lailloken; licence in
// renderer/src/web/companion/exile-ui.LICENSE.txt) into renderer/src/web/companion/poe2-route.json.
// Only the text route is used (no images). Regenerate after each PoE2 patch:
//
//   git clone --depth 1 --filter=blob:none --sparse https://github.com/Lailloken/Exile-UI exui
//   (cd exui && git sparse-checkout set --no-cone '/data/english/*leveltracker*')
//   node tools/gen-poe2-route.mjs "exui/data/english/[leveltracker] default guide 2.json" "exui/data/english/[leveltracker] areas 2.json" <commit>
//
// Exile UI step = what to do in the zone you're in; its last "… areaidX ;; name" line
// is where you go next. The guide moves on when Client.txt generates that area.

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const [guidePath, areasPath, commit = 'unknown'] = process.argv.slice(2)
if (!guidePath || !areasPath) {
  console.error('usage: node tools/gen-poe2-route.mjs <default guide 2.json> <areas 2.json> [commit]')
  process.exit(1)
}
const guide = JSON.parse(readFileSync(guidePath, 'utf8'))
const areaActs = JSON.parse(readFileSync(areasPath, 'utf8'))

const SMALL = new Set(['of', 'the', 'and', 'a', 'to', 'in'])
const title = (s) => s.split(' ').map((w, i) => (i > 0 && SMALL.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ')

// our own words for Exile UI's little pictures
const ICONS = {
  checkpoint: 'checkpoint', quest_2: 'npc', waypoint: 'waypoint', portal: 'portal', arena: 'arena',
  support: 'support', support2: 'support', skill: 'skill', skill2: 'skill', spirit2: 'spirit',
  artificer: 'artificer', jeweller: 'jeweller', regal: 'regal', exa: 'exalted', gcp: 'gcp', trans: 'trans', alch: 'alch',
  rune: 'rune', 'b-rune': 'rune', ring: 'ring', flasks: 'flasks', 'in-out2': 'inout', town2: 'town'
}
// Exile UI colours -> what they mean here (no free colours in the app)
const MARKS = {
  cc99ff: 'place', red: 'warn', ff0000: 'warn', ff00ff: 'follow', aqua: 'info', '66b2ff': 'info',
  yellow: 'item', fec076: 'item', lime: 'good', ff8111: 'item'
}

// names Exile UI cuts short
const NAME_FIX = { 'estate of the high...': 'Estate of the High Templar', 'halani...': 'Halani Gates' }

const areas = {}
const actOf = {}
areaActs.forEach((list, i) => {
  for (const a of list) {
    const id = a.id.toLowerCase()
    const m = /^(\d+(?:\.\d+)?\+?) \| (\d+(?:\.\d+)?\+?)$/.exec(a.recommendation ?? '')
    areas[id] = { name: NAME_FIX[a.name.toLowerCase()] ?? title(a.name), ...(m ? { level: [m[1], m[2]] } : {}) }
    // areas 2.json lists one group per act, endgame last (1.0: six acts, interludes gone)
    actOf[id] = i < areaActs.length - 1 ? `Act ${i + 1}` : 'Endgame'
  }
})

const text = (s) => s.replace(/_/g, ' ').replace(/<([^>]{1,30})>/g, '($1)').replace(/(\w):(\w)/g, '$1: $2').replace(/\s+/g, ' ')

function parts (seg) {
  // "… areaidX … ;; zone name": the name belongs to the area
  let name = null
  const semi = seg.indexOf(';;')
  if (semi >= 0) { name = seg.slice(semi + 2).trim(); seg = seg.slice(0, semi) }
  const out = []
  const re = /\(img:([^)]+)\)|\(color:([^)]+)\)(\S+)|\(quest:(\([^)]*\)|[^)]*)\)|\(ship\)|areaid([A-Za-z0-9_]+)/g
  let last = 0
  let m
  let npc = false
  const pushText = (s) => {
    if (!s) return
    // the boss after "kill" ("kill (img:checkpoint) zolin_&_zelina" -> "Zolin & Zelina")
    const before = out.filter(p => typeof p === 'string' || p.v !== 'checkpoint').at(-1)
    if (typeof before === 'string' && /kill\s*$/i.test(before)) {
      s = s.replace(/^(\s*)([a-z][a-z'_& ]*?)(?=\s*(?:[,(·]|$))/i, (_, sp, n) => sp + title(n.replace(/_/g, ' ')))
    } else if (/^\s*(?:find & )?kill\s+/i.test(s)) {
      s = s.replace(/^(\s*(?:find & )?kill\s+)([a-z][a-z'_& ]*?)(?=\s*(?:[,(·|]|$))/i, (_, k, n) => k + title(n.replace(/_/g, ' ')))
    }
    if (npc) {
      // the name after the NPC picture: "renly: …" -> "Renly: …"
      s = s.replace(/^(\s*)([a-z][a-z' ]*?)(:|$|\s(?=\())/i, (_, sp, n, end) => sp + title(n) + end)
      npc = false
    }
    out.push(text(s))
  }
  while ((m = re.exec(seg))) {
    pushText(seg.slice(last, m.index))
    last = re.lastIndex
    if (m[1] != null) {
      if (/^\d$/.test(m[1])) out.push({ k: 'dir', v: Number(m[1]) * 45 })
      else if (ICONS[m[1]]) { out.push({ k: 'icon', v: ICONS[m[1]] }); npc = m[1] === 'quest_2' }
    } else if (m[2] != null) {
      out.push({ k: 'mark', c: MARKS[m[2].toLowerCase()] ?? 'place', v: text(m[3]) })
    } else if (m[4] != null) {
      out.push({ k: 'quest', v: text(m[4]) })
    } else if (m[0] === '(ship)') {
      out.push({ k: 'icon', v: 'ship' })
    } else {
      const id = m[5].toLowerCase()
      out.push({ k: 'area', id, v: name && !NAME_FIX[name.toLowerCase()] ? title(name) : (areas[id]?.name ?? m[5]) })
      name = null
    }
  }
  pushText(seg.slice(last))
  // tidy text: join neighbours, trim the ends
  const merged = []
  for (const p of out) {
    if (typeof p === 'string' && typeof merged[merged.length - 1] === 'string') merged[merged.length - 1] += p
    else merged.push(p)
  }
  if (typeof merged[0] === 'string') merged[0] = merged[0].replace(/^\s+/, '')
  if (typeof merged[merged.length - 1] === 'string') merged[merged.length - 1] = merged[merged.length - 1].replace(/\s+$/, '')
  return merged.filter(p => p !== '')
}

function line (raw) {
  let s = raw.trim()
  const l = {}
  for (;;) {
    let m
    if ((m = /^leaguestart:\s*/i.exec(s))) { l.only = 'start'; s = s.slice(m[0].length) } else if ((m = /^twinkrun:\s*/i.exec(s))) { l.only = 'twink'; s = s.slice(m[0].length) } else if ((m = /^optional:\s*/i.exec(s))) { l.optional = true; s = s.slice(m[0].length) } else if ((m = /^\(hint\)(_*)\s*/i.exec(s))) { l.hint = Math.min(2, Math.max(1, m[1].length)); s = s.slice(m[0].length) } else break
  }
  const segs = s.split('||').map(x => x.trim()).filter(Boolean)
  const p = []
  segs.forEach((seg, i) => { if (i) p.push(' · '); p.push(...parts(seg)) })
  if (typeof p[0] === 'string') p[0] = p[0].charAt(0).toUpperCase() + p[0].slice(1)
  l.parts = p
  return l
}

// Exile UI's notes about its own guide and settings, not things to do in the game
const META = /^\s*<[^>]*>\s*$|semi-optimized route|need confirmation|turned on in the settings|^\s*how to: rough world-map|^\(color:ff8000\)info:/i

const steps = []
let here = 'g1_1'
for (const act of guide) {
  for (const st of act) {
    // Exile UI's own notes ("<guide is ready for 1.0>", route remarks) aren't steps for the player
    const raw = (Array.isArray(st) ? st : st.lines).filter(l => !META.test(l))
    const only = !Array.isArray(st) && st.condition?.[0] === 'league-start' ? (st.condition[1] === 'yes' ? 'start' : 'twink') : undefined
    const lines = raw.map(line)
    const step = { zone: here, act: actOf[here] ?? 'Act 1', lines, ...(only ? { only } : {}) }
    steps.push(step)
    // where the league-start route goes next (the twink route may go elsewhere; the app works that out)
    if (only !== 'twink') {
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].only === 'twink') continue
        const a = [...lines[i].parts].reverse().find(p => typeof p !== 'string' && p.k === 'area')
        if (a) { here = a.id; break }
      }
    }
  }
}

const out = {
  source: `Exile UI PoE2 levelling guide (MIT, (c) 2022 Lailloken), commit ${commit}`,
  areas,
  steps
}
const dest = join(dirname(fileURLToPath(import.meta.url)), '../renderer/src/web/companion/poe2-route.json')
writeFileSync(dest, JSON.stringify(out) + '\n')
console.log(`${steps.length} steps, ${Object.keys(areas).length} areas -> ${dest}`)
