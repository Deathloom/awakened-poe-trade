// Deathloom fork: background decorations for themes (Orbhoarder window only; the
// overlay over the game gets none, it stays light).
// All drawn here by us as plain CSS gradients and tiny inline SVG shapes:
// no pictures, no GGG artwork, nothing downloaded. Kept faint so text stays readable.

export interface Decor {
  // CSS background-image layers (top first)
  image: string
  // background-size per layer
  size: string
  // Animations: Full: this layer (index in image/size) moves slowly on its own
  // GPU layer: dx/dy = one tile (seamless loop), seconds per loop
  drift?: { layer: number, dx: number, dy: number, seconds: number }
  // themes overhaul (Dec 2026): one more layer of its own, above the background and
  // under the panels. breathe = its opacity rises and falls slowly; sway = it leans
  // a little left and right from the top edge (banners). Moves only on Animations:
  // Full, paused while the game has focus, still under reduced motion (motion.css).
  ambient?: { image: string, size: string, position: string, repeat?: string, kind: 'breathe' | 'sway' }
}

// split a CSS list at its top-level commas (not the ones inside gradients/urls)
export function splitLayers (list: string): string[] {
  const out: string[] = []
  let depth = 0; let quote = ''; let cur = ''
  for (const ch of list) {
    if (quote) { if (ch === quote) quote = ''; cur += ch; continue }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue }
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

// strength of the decorations (Settings → Appearance → Decoration strength):
// every shape's opacity and every glow's alpha is multiplied by K
let K = 1
const scale = (a: number) => Math.min(1, Math.round(a * K * 1000) / 1000)

// fit: preserveAspectRatio, e.g. 'xMidYMax meet' keeps the drawing at the bottom of a tall tile
const svg = (w: number, h: number, body: string, fit = '') => {
  const b = body.replace(/opacity='([\d.]+)'/g, (_, a: string) => `opacity='${scale(Number(a))}'`)
  const par = fit ? ` preserveAspectRatio='${fit}'` : ''
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'${par}>${b}</svg>`)}")`
}

const glow = (x: string, y: string, rgba: string, r = '45%') =>
  `radial-gradient(circle at ${x} ${y}, ${rgba.replace(/,\s*([\d.]+)\)$/, (_, a: string) => `,${scale(Number(a))})`)}, transparent ${r})`

// small shapes, centred on 0,0
const star4 = (x: number, y: number, s: number, fill: string, op: number) =>
  `<path transform='translate(${x} ${y}) scale(${s})' d='M0-6L1.5-1.5L6 0L1.5 1.5L0 6L-1.5 1.5L-6 0L-1.5-1.5Z' fill='${fill}' opacity='${op}'/>`
const dot = (x: number, y: number, r: number, fill: string, op: number) =>
  `<circle cx='${x}' cy='${y}' r='${r}' fill='${fill}' opacity='${op}'/>`
const leaf = (x: number, y: number, rot: number, fill: string, op: number) =>
  `<g transform='translate(${x} ${y}) rotate(${rot})' opacity='${op}'><path d='M0-9C6-5 6 5 0 9C-6 5-6-5 0-9Z' fill='${fill}'/><path d='M0-9V11' stroke='${fill}' stroke-width='1'/></g>`
const flake = (x: number, y: number, s: number, op: number) =>
  `<g transform='translate(${x} ${y}) scale(${s})' stroke='#dff1ff' stroke-width='1.2' stroke-linecap='round' opacity='${op}'><path d='M0-7V7M-6-3.5L6 3.5M-6 3.5L6-3.5'/></g>`
const blossom = (x: number, y: number, fill: string, op: number) =>
  `<g transform='translate(${x} ${y})' opacity='${op}'>${[0, 72, 144, 216, 288].map(a => `<circle cx='0' cy='-3.5' r='2.6' fill='${fill}' transform='rotate(${a})'/>`).join('')}<circle r='1.6' fill='#ffe58a'/></g>`
const pumpkin = (x: number, y: number, op: number) =>
  `<g transform='translate(${x} ${y})' opacity='${op}'><ellipse rx='9' ry='7' fill='#ff7a1a'/><ellipse rx='3.5' ry='7' fill='#e2600a'/><rect x='-1' y='-10' width='2' height='4' fill='#5c8a3a'/></g>`
const egg = (x: number, y: number, rot: number, fill: string, op: number) =>
  `<g transform='translate(${x} ${y}) rotate(${rot})' opacity='${op}'><path d='M0-9C5-9 7 1 7 3C7 7 4 9 0 9C-4 9-7 7-7 3C-7 1-5-9 0-9Z' fill='${fill}'/><path d='M-6.6 1H6.6' stroke='#fff' stroke-width='1.4' opacity='.6'/></g>`
const heart = (x: number, y: number, s: number, fill: string, op: number) =>
  `<path transform='translate(${x} ${y}) scale(${s})' d='M0 4C-7-1-5-7 0-3.5C5-7 7-1 0 4Z' fill='${fill}' opacity='${op}'/>`
const coin = (x: number, y: number, op: number) =>
  `<g transform='translate(${x} ${y})' opacity='${op}'><circle r='6' fill='#e8b923'/><circle r='4' fill='none' stroke='#a57e0e' stroke-width='1'/></g>`
const confetti = (x: number, y: number, rot: number, fill: string, op: number) =>
  `<rect x='${x}' y='${y}' width='5' height='2.4' fill='${fill}' opacity='${op}' transform='rotate(${rot} ${x} ${y})'/>`
const moon = (x: number, y: number, s: number, fill: string, op: number) =>
  `<path transform='translate(${x} ${y}) scale(${s})' d='M2-8A8 8 0 1 0 2 8A6.5 6.5 0 1 1 2-8Z' fill='${fill}' opacity='${op}'/>`

// ── themes overhaul (Dec 2026): shapes for the PoE1 / PoE2 sets and league themes ──
// a glowing ember: soft halo plus a bright core
const ember = (x: number, y: number, r: number, fill: string, op: number) =>
  `<circle cx='${x}' cy='${y}' r='${r * 2.6}' fill='${fill}' opacity='${Math.round(op * 30) / 100}'/><circle cx='${x}' cy='${y}' r='${r}' fill='${fill}' opacity='${op}'/>`
// film grain (PoE1's grit): fractal noise tinted with one colour, static, rendered once
const grain = (w: number, rgb: [number, number, number], op: number) => {
  const [r, g, b] = rgb.map(v => Math.round(v / 255 * 100) / 100)
  return `<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 .6 0'/></filter><rect width='${w}' height='${w}' filter='url(#n)' opacity='${op}'/>`
}
// a soft cloud of mist: an ellipse that fades out to its edge (no blur filter, so tiles join cleanly)
const MIST_DEF = "<defs><radialGradient id='m'><stop offset='0' stop-color='#fff'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></radialGradient></defs>"
const mist = (x: number, y: number, rx: number, ry: number, op: number) =>
  `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='${ry}' fill='url(#m)' opacity='${op}'/>`
// a thin ice shard
const shard = (x: number, y: number, rot: number, s: number, fill: string, op: number) =>
  `<path transform='translate(${x} ${y}) rotate(${rot}) scale(${s})' d='M0-8L1.6 0L0 8L-1.6 0Z' fill='${fill}' opacity='${op}'/>`
// a small fork of lightning
const spark = (x: number, y: number, s: number, stroke: string, op: number) =>
  `<path transform='translate(${x} ${y}) scale(${s})' d='M-2-8L2-2L-1-1L3 8' fill='none' stroke='${stroke}' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round' opacity='${op}'/>`
// a war banner hanging from a crossbar: swallowtail, trim and a tower mark (Conquerors)
const banner = (x: number, w: number, len: number, cloth: string, trim: string, op: number) => {
  const cx = w / 2
  const ty = Math.round(len * 0.32)
  return `<g transform='translate(${x} 0)' opacity='${op}'>` +
    `<rect x='-3' y='0' width='${w + 6}' height='3' rx='1' fill='${trim}'/>` +
    `<path d='M0 3H${w}V${len}L${cx} ${len - 11}L0 ${len}Z' fill='${cloth}'/>` +
    `<path d='M3 6V${len - 5}M${w - 3} 6V${len - 5}' stroke='${trim}' stroke-width='1'/>` +
    `<path d='M${cx - 6} ${ty + 12}V${ty}h3v3h2v-3h2v3h2v-3h3v12Z' fill='${trim}'/></g>`
}
// a castle wall with a tower along the bottom of a 160 x 70 tile (Conquerors)
const wall = (fill: string, op: number) =>
  `<g fill='${fill}' opacity='${op}'><path d='M0 44h6v-8h8v8h12v-8h8v8h12v-8h8v8h6V16h4v-8h6v8h6v-8h6v8h6v-8h6v8h4v28h6v-8h8v8h12v-8h8v8h12v-8h8v8h8v26H0Z'/></g>` +
  `<rect x='78' y='24' width='4' height='10' fill='#000' opacity='${op}'/>`

function build (): Record<string, Decor> {
  return {
    summer: {
      image: [
        svg(180, 180, star4(30, 40, 0.6, '#ffd27a', 0.18) + star4(130, 120, 0.4, '#ffd27a', 0.14) + dot(90, 160, 1.4, '#ffd27a', 0.2)),
        glow('88%', '6%', 'rgba(255,184,64,.20)', '42%')
      ].join(', '),
      size: '180px 180px, cover',
      drift: { layer: 0, dx: 0, dy: -180, seconds: 90 }
    },
    autumn: {
      image: [
        svg(220, 220, leaf(40, 50, 30, '#d9662b', 0.14) + leaf(160, 90, -40, '#c79a2e', 0.12) + leaf(90, 180, 70, '#a8432a', 0.12)),
        glow('15%', '100%', 'rgba(217,102,43,.12)', '50%')
      ].join(', '),
      size: '220px 220px, cover',
      drift: { layer: 0, dx: -220, dy: 220, seconds: 45 }
    },
    winter: {
      image: [
        svg(160, 160, flake(30, 30, 1, 0.16) + flake(115, 90, 0.7, 0.12) + dot(70, 130, 1.5, '#dff1ff', 0.18) + dot(140, 20, 1.2, '#dff1ff', 0.16)),
        glow('50%', '0%', 'rgba(124,198,240,.12)', '55%')
      ].join(', '),
      size: '160px 160px, cover',
      drift: { layer: 0, dx: 0, dy: 160, seconds: 40 }
    },
    spring: {
      image: [
        svg(200, 200, blossom(40, 40, '#e48bbf', 0.18) + blossom(150, 120, '#f3b5d6', 0.14) + leaf(90, 170, 45, '#7cbf6a', 0.12)),
        glow('90%', '95%', 'rgba(124,191,106,.10)', '50%')
      ].join(', '),
      size: '200px 200px, cover',
      drift: { layer: 0, dx: 200, dy: 200, seconds: 60 }
    },
    halloween: {
      image: [
        svg(240, 240, pumpkin(50, 60, 0.16) + pumpkin(180, 170, 0.12) + moon(170, 50, 0.9, '#ffe2b8', 0.14) + star4(110, 120, 0.5, '#d8c6ff', 0.16) + dot(40, 190, 1.4, '#d8c6ff', 0.2)),
        glow('85%', '8%', 'rgba(255,122,26,.14)', '40%')
      ].join(', '),
      size: '240px 240px, cover',
      drift: { layer: 0, dx: 0, dy: -240, seconds: 120 }
    },
    festive: {
      image: [
      // a string of fairy lights along the top, plus a few sparkles
        svg(160, 360, '<path d=\'M0 12Q40 32 80 12T160 12\' fill=\'none\' stroke=\'#3c4f3f\' stroke-width=\'1.2\' opacity=\'.7\'/>' +
        dot(20, 19, 3, '#e0393e', 0.4) + dot(60, 23, 3, '#f2c94c', 0.4) + dot(100, 19, 3, '#4fbf6a', 0.4) + dot(140, 23, 3, '#5aa9e6', 0.4)),
        svg(200, 200, star4(50, 80, 0.5, '#f2c94c', 0.16) + star4(160, 160, 0.4, '#ffffff', 0.12)),
        glow('50%', '100%', 'rgba(224,57,62,.10)', '50%')
      ].join(', '),
      size: '160px 360px, 200px 200px, cover',
      drift: { layer: 1, dx: 0, dy: 200, seconds: 70 }
    },
    newyear: {
      image: [
        svg(180, 180, confetti(20, 30, 20, '#f2c94c', 0.3) + confetti(90, 60, -35, '#e5e7ef', 0.26) + confetti(150, 20, 60, '#ff6b9a', 0.24) +
        confetti(40, 130, -15, '#6bd1ff', 0.24) + confetti(120, 150, 40, '#f2c94c', 0.26) + star4(70, 110, 0.5, '#ffffff', 0.18)),
        glow('50%', '0%', 'rgba(242,201,76,.12)', '50%')
      ].join(', '),
      size: '180px 180px, cover',
      drift: { layer: 0, dx: 0, dy: 180, seconds: 25 }
    },
    easter: {
      image: [
        svg(200, 200, egg(40, 50, -15, '#8fd3a8', 0.16) + egg(150, 110, 20, '#c8a8ef', 0.16) + egg(80, 170, 5, '#ffd27a', 0.14)),
        glow('50%', '100%', 'rgba(143,211,168,.10)', '50%')
      ].join(', '),
      size: '200px 200px, cover',
      drift: { layer: 0, dx: 0, dy: -200, seconds: 110 }
    },
    valentine: {
      image: [
        svg(180, 180, heart(40, 40, 1.4, '#ff4d79', 0.16) + heart(130, 110, 1, '#ff8fab', 0.14) + heart(70, 150, 0.8, '#ff4d79', 0.12)),
        glow('50%', '50%', 'rgba(255,77,121,.08)', '60%')
      ].join(', '),
      size: '180px 180px, cover',
      drift: { layer: 0, dx: 0, dy: -180, seconds: 45 }
    },
    goblin: {
      image: [
        svg(200, 200, coin(40, 50, 0.2) + coin(52, 56, 0.18) + coin(150, 140, 0.18) + star4(120, 40, 0.6, '#fff3b0', 0.22) + star4(60, 160, 0.4, '#fff3b0', 0.18)),
        glow('80%', '90%', 'rgba(232,185,35,.12)', '45%')
      ].join(', '),
      size: '200px 200px, cover',
      drift: { layer: 0, dx: 0, dy: 200, seconds: 60 }
    },
    potato: {
    // a coarse pixel grid
      image: svg(8, 8, '<rect width=\'4\' height=\'4\' fill=\'#ffffff\' opacity=\'.025\'/><rect x=\'4\' y=\'4\' width=\'4\' height=\'4\' fill=\'#ffffff\' opacity=\'.025\'/>'),
      size: '16px 16px'
    },
    comic: {
      image: [
        'radial-gradient(circle, rgba(255,210,63,.10) 1.2px, transparent 1.8px)',
        glow('100%', '0%', 'rgba(255,59,107,.12)', '45%')
      ].join(', '),
      size: '10px 10px, cover'
    },
    vendor: {
      image: 'repeating-linear-gradient(135deg, rgba(166,138,91,.05) 0 12px, transparent 12px 24px)',
      size: 'auto'
    },
    mirror: {
      image: [
        'linear-gradient(115deg, transparent 20%, rgba(255,240,170,.10) 30%, transparent 38%, transparent 55%, rgba(255,240,170,.07) 62%, transparent 70%)',
        svg(160, 160, star4(30, 30, 0.7, '#fff6c8', 0.22) + star4(120, 100, 0.5, '#fff6c8', 0.18)),
        glow('50%', '0%', 'rgba(255,215,0,.14)', '55%')
      ].join(', '),
      size: 'cover, 160px 160px, cover',
      drift: { layer: 1, dx: 0, dy: -160, seconds: 90 }
    },
    // Hoard (default): very faint scattered coins, a gold glow top right and a
    // verdigris glow bottom left over the dark ground. Kept quiet: it's everyday.
    hoard: {
      image: [
        svg(240, 240, coin(40, 60, 0.07) + coin(170, 30, 0.05) + coin(120, 190, 0.06) + dot(210, 150, 1.2, '#f3d98a', 0.14) + dot(70, 140, 1, '#4fa08a', 0.16)),
        glow('92%', '0%', 'rgba(201,162,76,.10)', '48%'),
        glow('0%', '100%', 'rgba(79,160,138,.09)', '50%')
      ].join(', '),
      size: '240px 240px, cover, cover'
    },
    // ── PoE1 set: warm metals, grain and embers rising ──────────────────────
    reliquary: {
      image: [
        svg(200, 200, ember(30, 170, 1.3, '#f0c060', 0.3) + ember(120, 90, 1, '#f0c060', 0.24) + ember(170, 20, 0.8, '#ffd98a', 0.26) + ember(70, 40, 0.7, '#e09a40', 0.2)),
        svg(180, 180, grain(180, [214, 170, 110], 0.16)),
        glow('92%', '0%', 'rgba(209,160,74,.12)', '46%'),
        glow('0%', '100%', 'rgba(163,59,47,.10)', '48%')
      ].join(', '),
      size: '200px 200px, 180px 180px, cover, cover',
      drift: { layer: 0, dx: 0, dy: -200, seconds: 55 },
      ambient: { image: glow('50%', '115%', 'rgba(209,160,74,.16)', '55%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    bloodbound: {
      image: [
        svg(220, 220, dot(40, 30, 1.1, '#b8a8a4', 0.2) + dot(150, 80, 0.9, '#b8a8a4', 0.16) + dot(90, 170, 1.2, '#b8a8a4', 0.18) + dot(200, 200, 0.8, '#d6c8c4', 0.16)),
        svg(180, 180, grain(180, [190, 120, 110], 0.15)),
        glow('100%', '0%', 'rgba(214,74,62,.12)', '45%'),
        glow('0%', '100%', 'rgba(143,154,163,.06)', '45%')
      ].join(', '),
      size: '220px 220px, 180px 180px, cover, cover',
      drift: { layer: 0, dx: 40, dy: 220, seconds: 80 },
      ambient: { image: glow('50%', '120%', 'rgba(214,74,62,.16)', '60%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    ashforge: {
      image: [
        svg(220, 220, ember(40, 200, 1.2, '#ff9a4a', 0.32) + ember(110, 120, 0.9, '#ffb060', 0.26) + ember(180, 60, 1, '#ff8a3a', 0.28) + ember(60, 30, 0.7, '#ffd08a', 0.22) + ember(150, 180, 0.6, '#ffd08a', 0.2)),
        svg(180, 180, grain(180, [170, 160, 150], 0.18)),
        glow('15%', '105%', 'rgba(224,130,58,.14)', '50%')
      ].join(', '),
      size: '220px 220px, 180px 180px, cover',
      drift: { layer: 0, dx: 30, dy: -220, seconds: 32 },
      ambient: { image: glow('20%', '110%', 'rgba(255,140,60,.18)', '50%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    bonechapel: {
      image: [
        svg(240, 240, dot(30, 40, 1, '#fff6dc', 0.2) + dot(140, 100, 0.8, '#fff6dc', 0.16) + dot(200, 200, 1.1, '#e6d3a3', 0.18) + dot(80, 190, 0.7, '#fff6dc', 0.14)),
        svg(180, 180, grain(180, [220, 210, 190], 0.14)),
        glow('0%', '100%', 'rgba(184,74,54,.06)', '45%')
      ].join(', '),
      size: '240px 240px, 180px 180px, cover',
      drift: { layer: 0, dx: 240, dy: 240, seconds: 140 },
      ambient: { image: glow('50%', '-10%', 'rgba(255,230,170,.14)', '55%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    // ── PoE2 set: cold steel and stone, mist and ice drifting across ─────────
    ogham: {
      image: [
        svg(320, 200, MIST_DEF + mist(80, 60, 90, 18, 0.07) + mist(240, 150, 110, 20, 0.06)),
        glow('0%', '0%', 'rgba(142,164,184,.12)', '50%'),
        glow('100%', '100%', 'rgba(232,128,63,.08)', '45%')
      ].join(', '),
      size: '320px 200px, cover, cover',
      drift: { layer: 0, dx: 320, dy: 0, seconds: 110 },
      ambient: { image: glow('100%', '105%', 'rgba(232,128,63,.14)', '45%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    vaaljade: {
      image: [
        svg(200, 200, ember(40, 160, 0.9, '#6fe0cf', 0.24) + ember(150, 90, 0.7, '#6fe0cf', 0.2) + ember(100, 20, 0.8, '#d9b070', 0.18)),
        glow('50%', '0%', 'rgba(63,192,173,.10)', '55%'),
        glow('100%', '100%', 'rgba(201,154,82,.07)', '45%')
      ].join(', '),
      size: '200px 200px, cover, cover',
      drift: { layer: 0, dx: 0, dy: -200, seconds: 95 },
      ambient: { image: glow('50%', '-5%', 'rgba(63,192,173,.14)', '50%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    frostforged: {
      image: [
        svg(200, 200, shard(30, 40, 20, 1, '#dff1ff', 0.2) + shard(140, 110, -30, 0.8, '#dff1ff', 0.16) + shard(90, 180, 60, 0.7, '#bfe4ff', 0.16) + dot(170, 30, 1.1, '#eef8ff', 0.2)),
        svg(320, 200, MIST_DEF + mist(160, 180, 160, 26, 0.05)),
        glow('50%', '0%', 'rgba(143,208,240,.12)', '55%')
      ].join(', '),
      size: '200px 200px, 320px 200px, cover',
      drift: { layer: 0, dx: -60, dy: 200, seconds: 60 },
      ambient: { image: glow('50%', '-10%', 'rgba(190,230,255,.12)', '60%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    stormiron: {
      image: [
        svg(320, 200, MIST_DEF + mist(90, 50, 100, 16, 0.06) + mist(250, 140, 120, 22, 0.05)),
        svg(260, 260, spark(60, 60, 1, '#bcd4ff', 0.14) + spark(200, 190, 0.8, '#c9b8ff', 0.12)),
        glow('100%', '0%', 'rgba(127,178,255,.10)', '50%')
      ].join(', '),
      size: '320px 200px, 260px 260px, cover',
      drift: { layer: 0, dx: -320, dy: 0, seconds: 85 },
      ambient: { image: glow('95%', '0%', 'rgba(150,190,255,.16)', '45%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    // ── League themes ───────────────────────────────────────────────────────
    // PoE1 3.30 Covens of Umbra: a crescent moon, hex green and violet motes drifting
    covens: {
      image: [
        svg(220, 220, ember(120, 170, 1, '#7ddf64', 0.24) + ember(30, 160, 0.8, '#c9b6f0', 0.2) + star4(160, 40, 0.5, '#d6cde5', 0.16) + ember(70, 60, 0.6, '#7ddf64', 0.16)),
        svg(220, 220, moon(50, 50, 1.1, '#d6cde5', 0.14)),
        svg(180, 180, grain(180, [170, 150, 200], 0.12)),
        glow('10%', '100%', 'rgba(125,223,100,.10)', '45%'),
        glow('90%', '0%', 'rgba(150,100,220,.14)', '50%')
      ].join(', '),
      size: '220px 220px, 220px 220px, 180px 180px, cover, cover',
      drift: { layer: 0, dx: 220, dy: -110, seconds: 150 },
      ambient: { image: glow('85%', '5%', 'rgba(168,138,216,.18)', '50%'), size: 'cover', position: 'center', repeat: 'no-repeat', kind: 'breathe' }
    },
    // PoE2 1.0 Conquerors of Wraeclast: war banners sway along the top, a castle
    // wall stands along the bottom, embers from the siege rise between them
    conquerors: {
      image: [
        svg(200, 200, ember(40, 180, 1.1, '#ff9a5a', 0.28) + ember(150, 110, 0.9, '#ffb070', 0.24) + ember(90, 40, 0.7, '#f3dca0', 0.2)),
        svg(160, 70, wall('#3a3f46', 0.55), 'xMidYMax meet'),
        glow('50%', '100%', 'rgba(217,80,62,.12)', '50%'),
        glow('0%', '0%', 'rgba(194,157,82,.07)', '45%')
      ].join(', '),
      size: '200px 200px, 160px 100%, cover, cover',
      drift: { layer: 0, dx: 40, dy: -200, seconds: 45 },
      ambient: {
        image: svg(320, 110, banner(50, 34, 96, '#9e2f24', '#c29d52', 0.34) + banner(220, 30, 78, '#5d6b7a', '#c29d52', 0.26)),
        size: '320px 110px',
        position: 'top center',
        repeat: 'repeat-x',
        kind: 'sway'
      }
    }
  }
}

const cache = new Map<number, Record<string, Decor>>()
// decorations at a strength (1 = as drawn; 2 = twice as visible)
export function decorAt (strength: number): Record<string, Decor> {
  const k = Math.max(0.25, Math.min(3, Math.round(strength * 20) / 20))
  let d = cache.get(k)
  if (!d) { K = k; d = build(); K = 1; cache.set(k, d) }
  return d
}
