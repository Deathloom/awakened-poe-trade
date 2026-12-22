// Deathloom fork (100 ideas #96): Help and hover texts can't send you to a place that no
// longer exists. Any "Tab → Sub-tab" in Help, tool help, panel help, tour lines and the
// tab hover texts must name a top tab and one of its sub-tabs (for either game).
import test from 'node:test'
import assert from 'node:assert/strict'

const tabs = await import('./.build/desktop-tabs.mjs')
const help = await import('./.build/help-index.mjs')

const strip = s => s.replace(/<[^>]+>/g, '')
const texts = []
const add = (where, h) => { if (!h) return; for (const t of [h.text, h.poe2]) if (t) texts.push([where, strip(t)]) }
for (const [k, h] of Object.entries(help.TAB_HELP)) add(`Help ${k}`, h)
for (const [k, h] of Object.entries(help.TOUR_TEXT)) add(`tour ${k}`, h)
for (const [k, h] of Object.entries(help.PANEL_HELP)) add(`panel help ${k}`, h)
for (const t of help.TOOL_HELP) add(`tool ${t.id}`, t)
for (const v of tabs.VIEWS) {
  add(`tab title ${v.key}`, { text: v.title, poe2: v.titlePoe2 })
  for (const s of tabs.allSubTabs(v.key)) add(`sub-tab title ${v.key}/${s.id}`, { text: s.title, poe2: s.titlePoe2 })
}

// labels a sub-tab can be called by (its label, and the short words before a colon or bracket)
const subLabels = (view) => tabs.allSubTabs(view).map(s => s.label.toLowerCase())

test('every "Tab → Sub-tab" in Help and hover texts names a place that exists', () => {
  const views = tabs.VIEWS.filter(v => v.key !== 'settings')
  const bad = []
  for (const [where, text] of texts) {
    for (const v of views) {
      const re = new RegExp(`(?:^|[^A-Za-z])${v.label} → ([^.;:()]+)`, 'g')
      for (const m of text.matchAll(re)) {
        const after = m[1].trim().toLowerCase()
        const subs = subLabels(v.key)
        if (!subs.length) continue
        if (!subs.some(s => after.startsWith(s))) bad.push(`${where}: "${v.label} → ${m[1].trim()}"`)
      }
    }
  }
  assert.deepEqual(bad, [])
})

test('no text points at the tabs the layout change removed', () => {
  // "was Reference → Help" (saying where a thing used to be) is fine
  const gone = /(?<!was )\b(Reference|Profit tab|Reference tab|poe\.ninja tab) → /
  const bad = texts.filter(([, t]) => gone.test(t)).map(([w]) => w)
  assert.deepEqual(bad, [])
})
