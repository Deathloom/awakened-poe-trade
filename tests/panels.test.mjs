import { test } from 'node:test'
import assert from 'node:assert/strict'

// SavedDataUse reads localStorage while it sets up
const store = new Map([['deathloom.farm.runs.v1', 'x'.repeat(4096)], ['small', 'y']])
globalThis.localStorage = {
  get length () { return store.size },
  key: (i) => [...store.keys()][i] ?? null,
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) }
}
// panels listen for storage and their own events on window
globalThis.window ??= globalThis
globalThis.addEventListener ??= () => {}
globalThis.removeEventListener ??= () => {}
globalThis.dispatchEvent ??= () => true
const { renderPanel } = await import('./.build/panels.mjs')

const text = (html) => html.replace(/<!--[^]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

test('panel: price headline says what the item is worth (idea 46)', async () => {
  const html = await renderPanel('PriceHeadline', {
    game: 2,
    headline: { text: 'About 1 chaos each', detail: 'Middle of the 5 cheapest online listings', currency: 'chaos' }
  })
  assert.match(text(html), /About 1 chaos each Middle of the 5 cheapest online listings/)
  assert.match(html, /<img[^>]+src="https:/)
  const empty = text(await renderPanel('PriceHeadline', { game: 1, headline: null, emptyText: 'No online listings to price it from' }))
  assert.match(empty, /No online listings/)
})

test('panel: saved data meter lists the biggest saved items', async () => {
  const t = text(await renderPanel('SavedDataUse'))
  assert.match(t, /Saved panel data on this PC: [\d.]+ kB of about 5\.0 MB \(0%\)/)
  assert.match(t, /farm runs [\d.]+ kB Clear small 12 B Clear Check again Show all \(2\)/, '100 ideas #98: Clear per list, Show all')
  assert.doesNotMatch(t, /close to the limit/)
})

test('panel: Conquerors helper renders before its data loads', async () => {
  const html = await renderPanel('ConquerorsHelper')
  assert.ok(html.length > 50)
  assert.match(text(html), /Advisor/)
})
