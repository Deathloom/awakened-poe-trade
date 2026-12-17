// Deathloom fork (backlog idea 46, 17 Dec 2026): panel render tests. Real .vue files,
// compiled with Vue's own compiler and rendered to HTML with Vue's server renderer, so
// a panel that throws or loses a line shows up in Tests. No browser, no new packages.
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import PriceHeadline from '@/web/price-check/trade/PriceHeadline.vue'
import SavedDataUse from '@/web/settings/SavedDataUse.vue'
import ConquerorsHelper from '@/web/cheats/ConquerorsHelper.vue'

export const PANELS: Record<string, Component> = { PriceHeadline, SavedDataUse, ConquerorsHelper }

export async function renderPanel (name: string, props: Record<string, unknown> = {}): Promise<string> {
  const app = createSSRApp({ render: () => h(PANELS[name], props) })
  app.provide('wm', { show () {}, hide () {} })
  app.config.warnHandler = (msg) => { throw new Error(`Vue warning: ${msg}`) }
  return await renderToString(app)
}
