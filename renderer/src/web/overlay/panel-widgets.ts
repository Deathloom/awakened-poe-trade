// Deathloom fork: overlay widgets for the panels added in 1.0.63 (one widget
// type each, all drawn by WidgetPanel.vue), and the bodies the HUD shows.
import type { Component } from 'vue'
import { LazyPobTreeMap as PobTreeMap } from '../pob/LazyPobPanels'
import AtlasTreeMap from '../atlas/LazyAtlasTreeMap'
import {
  LazyPlaySessionBody as PlaySessionBody,
  LazyMarketOverview as MarketOverview,
  LazyMarketHistoryBody as MarketHistoryBody,
  LazyCheatSheetsBody as CheatSheetsBody,
  LazyMoneyToolsBody as MoneyToolsBody,
  LazyTradeBoardBody as TradeBoardBody,
  LazyMarketSearchBody as MarketSearchBody,
  LazyBuildProgressPanel as BuildProgressPanel
} from '../ui/LazyBodies'
import { EXTRA_PANELS } from '../desktop/panel-defs'

export interface PanelBody {
  panel: string
  label: string
  icon: string
  body: Component
  props: Record<string, unknown>
  // dark box behind it (canvas panels)
  boxed: boolean
  w: string
  h: string
}

const BODIES: Record<string, Omit<PanelBody, 'panel' | 'label' | 'icon'>> = {
  tree: { body: PobTreeMap, props: { levelling: true, compact: true }, boxed: true, w: '30rem', h: '24rem' },
  atlas: { body: AtlasTreeMap, props: { compact: true }, boxed: true, w: '34rem', h: '26rem' },
  session: { body: PlaySessionBody, props: {}, boxed: false, w: '22rem', h: '24rem' },
  market: { body: MarketHistoryBody, props: { active: true, fill: true }, boxed: false, w: '26rem', h: '24rem' },
  overview: { body: MarketOverview, props: {}, boxed: false, w: '30rem', h: '26rem' },
  cheats: { body: CheatSheetsBody, props: {}, boxed: false, w: '24rem', h: '26rem' },
  money: { body: MoneyToolsBody, props: {}, boxed: false, w: '26rem', h: '27rem' },
  // in game only (their overlay widgets are their own)
  board: { body: TradeBoardBody, props: { fill: true }, boxed: false, w: '26rem', h: '28rem' },
  search: { body: MarketSearchBody, props: {}, boxed: true, w: '26rem', h: '26rem' },
  progress: { body: BuildProgressPanel, props: {}, boxed: false, w: '24rem', h: '26rem' }
}

// by panel (HUD) and by widget type (overlay)
export const PANEL_BODY_BY_PANEL: Record<string, PanelBody> = {}
export const PANEL_BODIES: Record<string, PanelBody> = {}
for (const p of EXTRA_PANELS) {
  const b: PanelBody = { panel: p.panel, label: p.label, icon: p.icon, ...BODIES[p.panel] }
  PANEL_BODY_BY_PANEL[p.panel] = b
  if (p.widget) PANEL_BODIES[p.widget] = b
}
