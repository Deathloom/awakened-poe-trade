// Orbhoarder's own icon set (original art, MIT like the rest of the repo).
// Drawn from scratch as simple geometric glyphs: never traced from, or based
// on, Grinding Gear Games' art or screenshots.
//
// One shared style for every icon: charcoal badge, thin gold rim, gold
// engraved strokes, one ember accent, soft glow. Edit a glyph below and run
//   node tools/gen-icons.mjs
// to rewrite renderer/public/icons/*.svg and renderer/src/web/ui/icon-names.ts.
import { writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'renderer/public/icons')

const GOLD = '#e6c36a'
const EMBER = '#f07a2a'
const RIM = '#8a6a2a'

// g = gold stroke, es = ember stroke, e = ember fill, f = gold fill, t = gold text
const STYLE = `.g{fill:none;stroke:${GOLD};stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}` +
  `.es{fill:none;stroke:${EMBER};stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}` +
  `.e{fill:${EMBER}}.f{fill:${GOLD}}.t{fill:${GOLD};font:700 9px Georgia,serif;text-anchor:middle}` +
  `.thin{stroke-width:.9}`

function gear () {
  const n = 8; const ro = 8; const ri = 6.2; const pts = []
  for (let i = 0; i < n * 2; i++) {
    const a0 = (i / (n * 2)) * Math.PI * 2 - 0.16
    const a1 = ((i + 1) / (n * 2)) * Math.PI * 2 - 0.16
    const r = i % 2 ? ri : ro
    pts.push([16 + r * Math.cos(a0), 16 + r * Math.sin(a0)], [16 + r * Math.cos(a1), 16 + r * Math.sin(a1)])
  }
  return `<path class="g" d="M${pts.map(p => p.map(v => v.toFixed(2)).join(' ')).join('L')}z"/><circle class="g" cx="16" cy="16" r="3"/><circle class="e" cx="16" cy="16" r="1.3"/>`
}

const orb = (letter) => `<circle class="g" cx="16" cy="16" r="7.5"/><path class="es" d="M11.5 12.5a5.5 5.5 0 0 1 3-3"/>` +
  (letter ? `<text class="t" x="16" y="19.3">${letter}</text>` : `<circle class="e" cx="16" cy="16" r="2"/>`)
const map = `<path class="g" d="M7 10l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path class="g thin" d="M13 8v14M19 10v14"/>`

const GLYPHS = {
  // fallback
  glyph: `<path class="g" d="M16 7l7 9-7 9-7-9z"/><path class="g thin" d="M16 11v10M13 16h6"/><circle class="e" cx="16" cy="16" r="1.3"/>`,

  // currency fallbacks (the real icons load from GGG's CDN while online)
  orb: orb(''),
  chaos: orb('C'),
  divine: orb('D'),
  exalted: orb('E'),
  wisdom: orb('W'),
  dust: `<path class="g" d="M8 23c2-3 5-4 8-4s6 1 8 4z"/><path class="e" d="M16 8.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/><circle class="f" cx="11" cy="15" r=".8"/><circle class="f" cx="21" cy="14" r=".8"/><circle class="f" cx="19" cy="17" r=".6"/>`,

  // influences
  'influence-shaper': `<circle class="g" cx="16" cy="16" r="7"/><circle class="g thin" cx="16" cy="16" r="3.5"/><circle class="e" cx="16" cy="16" r="1.4"/><circle class="f" cx="22" cy="12.4" r="1.2"/>`,
  'influence-elder': `<path class="g" d="M11 9c-2 4 2 6 0 10s1 5 2 5M16 10c-2 5 2 7 0 11s0 3 0 3M21 9c2 4-2 6 0 10s-1 5-2 5"/><circle class="e" cx="16" cy="7.6" r="1.4"/>`,
  'influence-crusader': `<path class="g" d="M16 7l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10v-5z"/><path class="es" d="M16 11v10M12 15h8"/>`,
  'influence-hunter': `<path class="g" d="M10 22L16 8M18 25l5-10"/><path class="es" d="M14 24l6-14"/>`,
  'influence-redeemer': `<path class="g" d="M16 7v18M8.2 11.5l15.6 9M8.2 20.5l15.6-9"/><path class="g thin" d="M14 8.5l2 1.5 2-1.5M14 23.5l2-1.5 2 1.5"/><circle class="e" cx="16" cy="16" r="1.7"/>`,
  'influence-warlord': `<path class="g" d="M10 19c0-4 2.5-7 6-7s6 3 6 7v4H10z"/><path class="g" d="M11 14c-2-1-3.5-4-2.5-7 1 2 2 3 4 4M21 14c2-1 3.5-4 2.5-7-1 2-2 3-4 4"/><path class="es" d="M16 15v6"/>`,

  // mod tags
  delve: `<path class="g" d="M9 13Q16 6 23 13"/><path class="g" d="M16 9.5L12 24"/><path class="e" d="M21 18l2 2.2-2 3-2-3z"/>`,
  veiled: `<circle class="g" cx="16" cy="16" r="7"/><path class="f" d="M9 16a7 7 0 0 1 14 0c-2 1.5-4.5 1-7 0s-5-1.5-7 0z" opacity=".85"/><circle class="e" cx="13.5" cy="19" r=".9"/><circle class="e" cx="18.5" cy="19" r=".9"/>`,
  incursion: `<path class="g" d="M8 24h16M10 24v-4h12v4M12 20v-4h8v4M14 16v-4h4v4"/><path class="e" d="M15 24v-2.5h2V24z"/><circle class="e" cx="16" cy="9.5" r="1"/>`,
  infamous: `<path class="g" d="M16 6l2 4v9h-4v-9z"/><path class="g" d="M11 19h10M16 19v5"/><circle class="e" cx="16" cy="25" r="1.2"/>`,
  essence: `<path class="g" d="M16 7c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/><path class="e" d="M16 14c1.5 2 3 3.5 3 5.5a3 3 0 0 1-6 0c0-2 1.5-3.5 3-5.5z"/>`,
  rareonly: `<path class="g" d="M10 13l3-4h6l3 4-6 11z"/><path class="g thin" d="M10 13h12M13 9l3 4 3-4M16 13v11"/><path class="e" d="M23 6l.6 1.4L25 8l-1.4.6L23 10l-.6-1.4L21 8l1.4-.6z"/>`,
  increased: `<path class="g" d="M10 14l6-6 6 6M10 19l6-6 6 6"/><path class="es" d="M10 24l6-6 6 6"/>`,
  volatile: `<circle class="g" cx="16" cy="17" r="7"/><path class="es" d="M14 10.5l2 3.5-3 3 4 3-1 3.5"/><path class="e" d="M22 6l.8 1.8 1.8.8-1.8.8L22 11.2l-.8-1.8-1.8-.8 1.8-.8z"/>`,
  reflecting: `<path class="g" d="M15 8a8 8 0 0 0 0 16z"/><path class="es" d="M17 8a8 8 0 0 1 0 16" stroke-dasharray="2 1.6"/>`,
  'maven-witness': `<path class="g" d="M7 17c3-4.5 6-6 9-6s6 1.5 9 6c-3 4.5-6 6-9 6s-6-1.5-9-6z"/><circle class="e" cx="16" cy="17" r="2.8"/><path class="g" d="M16 6v2.5M9 8.5l1.5 2M23 8.5l-1.5 2"/>`,
  stash: `<path class="g" d="M8 14h16v9H8zM8 14c0-3 2-5 4-5h8c2 0 4 2 4 5M8 17h16"/><rect class="e" x="14.8" y="16" width="2.4" height="3" rx=".5"/>`,

  // league mechanics (PoE1 and PoE2)
  delirium: `<path class="g" d="M16 8a8 8 0 1 1-7.4 5"/><path class="g" d="M16 12a4 4 0 1 1-3.8 2.8"/><circle class="e" cx="16" cy="16" r="1.2"/><path class="es" d="M21.5 8.5l2-2M8.5 21.5l-2 2"/>`,
  ritual: `<circle class="g" cx="16" cy="16" r="8"/><path class="g thin" d="M16 8l4.7 14.5L8.4 13.5h15.2L11.3 22.5z"/><circle class="e" cx="16" cy="16" r="1.4"/>`,
  heist: `<circle class="g" cx="12" cy="12" r="4"/><path class="g" d="M15 15l9 9M20 20l2-2M22.5 22.5l2-2"/><circle class="e" cx="12" cy="12" r="1.3"/>`,
  breach: `<path class="g" d="M16 6c6 4 6 16 0 20-6-4-6-16 0-20z"/><path class="es" d="M16 8l-2 5 3 3-3 4 2 4"/>`,
  legion: `<circle class="g" cx="16" cy="16" r="4"/><path class="g" d="M16 6v3M16 23v3M6 16h3M23 16h3M9 9l2 2M21 21l2 2M9 23l2-2M21 11l2-2"/><circle class="e" cx="16" cy="16" r="1.6"/>`,
  blight: `<path class="g" d="M8 16c0-5 4-8 8-8s8 3 8 8z"/><path class="g" d="M14 16v7h4v-7"/><circle class="e" cx="12.5" cy="13" r="1.1"/><circle class="e" cx="18" cy="11.5" r="1.1"/><circle class="e" cx="20.3" cy="14.4" r=".8"/>`,
  expedition: `<path class="g" d="M12 10l10 10M22 10L12 20"/><path class="es" d="M6.5 25c3-1 4-4 6-5" stroke-dasharray="1.5 1.8"/><circle class="e" cx="17" cy="15" r="1.2"/>`,
  betrayal: `<path class="g" d="M8 11c3-1 5-1 8 0 3-1 5-1 8 0 0 6-3 11-8 13-5-2-8-7-8-13z"/><path class="e" d="M10.5 14.5l3 .8-.6 1.5-2.6-.6zM21.5 14.5l-3 .8.6 1.5 2.6-.6z"/>`,
  harvest: `<path class="g" d="M16 25v-9M11 25h10"/><path class="g" d="M16 17c-5 0-7-3-7-7 4 0 7 2 7 7z"/><path class="es" d="M16 15c0-4 3-7 7-7 0 4-2 7-7 7z"/>`,
  ultimatum: `<path class="g" d="M16 8v16M11 24h10M9 10h14"/><path class="g thin" d="M9 10l-3 7h6zM23 10l-3 7h6z"/><circle class="e" cx="16" cy="8.5" r="1.4"/>`,
  abyss: `<path class="g" d="M15 16a1 1 0 1 1 2 0 2.5 2.5 0 1 1-5 0 4 4 0 1 1 8 0 5.5 5.5 0 1 1-11 0 7 7 0 1 1 14 0"/><circle class="e" cx="16" cy="16" r=".9"/>`,
  sanctum: `<path class="g" d="M10 8h12c0 5-2.5 8-6 8s-6-3-6-8zM16 16v6M12 24h8"/><path class="e" d="M12 10h8c-.3 2.5-1.8 4-4 4s-3.7-1.5-4-4z"/>`,
  bestiary: `<circle class="g" cx="16" cy="19" r="3.6"/><circle class="g" cx="10.5" cy="14" r="1.8"/><circle class="g" cx="14" cy="10" r="1.8"/><circle class="g" cx="18" cy="10" r="1.8"/><circle class="g" cx="21.5" cy="14" r="1.8"/><circle class="e" cx="16" cy="19" r="1.3"/>`,
  metamorph: `<path class="g" d="M13 7h6M14 7v5l-5 9a2.5 2.5 0 0 0 2 4h10a2.5 2.5 0 0 0 2-4l-5-9V7"/><path class="e" d="M11.5 20h9l1.2 2.2a1 1 0 0 1-.9 1.3H11.2a1 1 0 0 1-.9-1.3z"/>`,
  simulacrum: `<path class="g" d="M11 24h10M12 24V12h8v12M11 12h10M13 12l1-3h5l-1 2"/><path class="es" d="M16 14l-1 3 2 2-1 3"/>`,
  strongbox: `<path class="g" d="M8 12h16v11H8zM8 16h16M12 12v11M20 12v11"/><rect class="e" x="14.6" y="14.6" width="2.8" height="3.4" rx=".6"/>`,
  trial: `<path class="g" d="M10 7h12M10 25h12M11 7c0 5 5 6 5 9s-5 4-5 9M21 7c0 5-5 6-5 9s5 4 5 9"/><path class="e" d="M13 23.5c1-2 2-3 3-3s2 1 3 3z"/>`,

  // maps and areas
  map: map + `<circle class="e" cx="21" cy="15" r="1.6"/>`,
  'map-blighted': map + `<circle class="e" cx="10" cy="17" r="1.2"/><circle class="e" cx="16" cy="13" r="1.2"/><circle class="e" cx="21.5" cy="18" r="1.2"/>`,
  waystone: `<path class="g" d="M16 6l8 5v10l-8 5-8-5V11z"/><path class="g thin" d="M16 11v10M11.7 13.5l8.6 5M20.3 13.5l-8.6 5" opacity=".6"/><circle class="e" cx="16" cy="16" r="1.5"/>`,
  tablet: `<rect class="g" x="10" y="7" width="12" height="18" rx="1.5"/><path class="es" d="M13 12h6M13 16h6M13 20h4"/>`,
  area: `<path class="g" d="M6 23l7-10 4 5 3-3 6 8z"/><circle class="e" cx="21" cy="10" r="1.8"/>`,

  // tabs and menus
  'price-check': `<circle class="g" cx="14" cy="14" r="5.5"/><path class="g" d="M18 18l6 6"/><path class="e" d="M14 11.5l2.2 2.5-2.2 2.5-2.2-2.5z"/>`,
  search: `<circle class="g" cx="14" cy="14" r="5.5"/><path class="g" d="M18 18l6 6"/><path class="es" d="M11.5 12a3 3 0 0 1 2-1.6"/>`,
  trade: `<path class="g" d="M8 12h15l-3-3M24 20H9l3 3"/><circle class="e" cx="16" cy="16" r="1.3"/>`,
  build: `<path class="g" d="M11 8l5 2 5-2 3 4-3 2v10H11V14l-3-2z"/><path class="es" d="M16 10v14"/>`,
  craft: `<path class="g" d="M9 10l5-3 3 3-5 3zM13.5 11.5L22 20M8 24h10"/><circle class="e" cx="21" cy="8" r=".9"/><circle class="e" cx="24" cy="11" r=".7"/><circle class="e" cx="23.5" cy="7" r=".6"/>`,
  profit: `<ellipse class="g" cx="16" cy="10" rx="6" ry="2.2"/><path class="g" d="M10 10v4c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-4M10 14v4c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-4M10 18v4c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-4"/><ellipse class="e" cx="16" cy="10" rx="2.2" ry=".8"/>`,
  levelling: `<path class="g" d="M8 24h4v-4h4v-4h4v-4h4"/><path class="es" d="M10 15l9-8M15 7h4v4"/>`,
  atlas: `<circle class="g" cx="16" cy="16" r="8"/><ellipse class="g thin" cx="16" cy="16" rx="3.5" ry="8"/><path class="g thin" d="M8 16h16"/><path class="e" d="M23.5 6l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>`,
  tree: `<circle class="g" cx="16" cy="9" r="2"/><circle class="g" cx="10" cy="22" r="2"/><circle class="g" cx="22" cy="22" r="2"/><path class="g thin" d="M15.2 10.8l-1.7 3.8M16.8 10.8l1.7 3.8M11 20.2l2-2.2M21 20.2l-2-2.2M12 22h8"/><circle class="e" cx="16" cy="16.5" r="2"/>`,
  settings: gear(),
  friends: `<circle class="g" cx="12" cy="12" r="3"/><path class="g" d="M6.5 23c0-4 2.5-6.5 5.5-6.5s5.5 2.5 5.5 6.5"/><circle class="es" cx="20.5" cy="13" r="2.6"/><path class="es" d="M19 17c3-.5 6.5 1.5 6.5 6"/>`,
  reference: `<path class="g" d="M16 10c-2-2-5-2-8-1.5V23c3-.5 6-.5 8 1.5 2-2 5-2 8-1.5V8.5c-3-.5-6-.5-8 1.5zM16 10v14"/><path class="es" d="M10.5 13h3M18.5 13h3M10.5 16.5h3"/>`,
  market: `<path class="g" d="M12 8h8l-2 3.5c4 2 6 5 6 8.5a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4c0-3.5 2-6.5 6-8.5z"/><path class="g thin" d="M13 11.5h6"/><circle class="e" cx="16" cy="19" r="2"/>`,
  'loot-filter': `<path class="g" d="M8 9h16l-6 7v7l-4 2v-9z"/><circle class="e" cx="16" cy="12" r="1.1"/>`,
  web: `<path class="g" d="M14 18l4-4M12.5 15.5l-2 2a3 3 0 0 0 4 4l2-2M19.5 16.5l2-2a3 3 0 0 0-4-4l-2 2"/><circle class="e" cx="16" cy="16" r=".9"/>`,
  goals: `<path class="g" d="M10 25V7M10 8h12l-3 4 3 4H10"/><circle class="e" cx="10" cy="7" r="1.3"/>`,

  // league badges
  league: `<path class="g" d="M10 7h12v17l-6-4-6 4z"/><path class="g thin" d="M13 11h6"/><path class="e" d="M16 13l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z"/>`,
  standard: `<path class="g" d="M9 8h14v7c0 5-3 8-7 10-4-2-7-5-7-10z"/><path class="g thin" d="M9 13h14"/><circle class="e" cx="16" cy="18" r="1.5"/>`,
  hardcore: `<path class="g" d="M16 24c-5-3.5-8-7-8-10.5A4 4 0 0 1 16 11a4 4 0 0 1 8 2.5c0 3.5-3 7-8 10.5z"/><path class="es" d="M16 11.5l-1.5 4 3 2.5-1.5 3"/>`,
  ssf: `<circle class="g" cx="16" cy="12.5" r="3"/><path class="g" d="M10.5 23c0-4 2.5-6.5 5.5-6.5s5.5 2.5 5.5 6.5"/><circle class="es thin" cx="16" cy="16" r="10.5" stroke-dasharray="1.5 2"/>`,
  poe1: `<path class="g" d="M16 9v14M13 9h6M13 23h6"/><circle class="e" cx="16" cy="6.5" r="1"/>`,
  poe2: `<path class="g" d="M13 9v14M19 9v14M10.5 9h11M10.5 23h11"/><circle class="e" cx="16" cy="6.5" r="1"/>`,

  // empty states
  empty: `<path class="g" d="M8 15h16v9H8z"/><path class="g" d="M8 15l2.5-7h11.5l2 7"/><path class="es" d="M12 19.5h8" stroke-dasharray="1 2"/>`,
  'no-results': `<circle class="g" cx="14" cy="14" r="5.5"/><path class="g" d="M18 18l6 6"/><path class="es" d="M11.5 14h5"/>`,
  offline: `<path class="g" d="M12.5 15.5l-2 2a3 3 0 0 0 4 4l2-2M19.5 16.5l2-2a3 3 0 0 0-4-4l-2 2"/><path class="es" d="M14 12l-1-2.5M18 20l1 2.5M12 14l-2.5-1M20 18l2.5 1"/>`,
}

function svg (body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs>` +
    `<radialGradient id="b" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#2a241e"/><stop offset="1" stop-color="#0e0c0a"/></radialGradient>` +
    `<filter id="w" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    `<style>${STYLE}</style></defs>` +
    `<circle cx="16" cy="16" r="15.2" fill="url(#b)" stroke="${RIM}" stroke-width=".8"/>` +
    `<circle cx="16" cy="16" r="13.4" fill="none" stroke="${GOLD}" stroke-opacity=".16" stroke-width=".5"/>` +
    `<g filter="url(#w)">${body}</g></svg>\n`
}

mkdirSync(OUT, { recursive: true })
for (const f of readdirSync(OUT)) if (f.endsWith('.svg')) unlinkSync(join(OUT, f))
for (const [name, body] of Object.entries(GLYPHS)) writeFileSync(join(OUT, `${name}.svg`), svg(body))
const names = Object.keys(GLYPHS)
writeFileSync(join(ROOT, 'renderer/src/web/ui/icon-names.ts'),
  '// Generated by tools/gen-icons.mjs, do not edit by hand.\n' +
  `export const ICON_NAMES = [\n${names.map(n => `  '${n}'`).join(',\n')}\n] as const\n\nexport type IconName = typeof ICON_NAMES[number]\n`)
console.log(`${names.length} icons written to renderer/public/icons`)
