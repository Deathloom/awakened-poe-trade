// Deathloom fork (N2, 30 Nov 2026): which cheat sheet goes with the zone you just
// entered (Client.txt), for the zone cheat sheet card over the game. Pure logic
// (unit tested in tests/logic.test.mjs).
//
// Area codes come from 'Generating level 83 area "HeistMines_..."' lines (any client
// language); zone names from "You have entered …" (English) or PoE2's [SCENE] line.
// An area code decides (a sheet, or null = not a sheet zone: hide the card); a zone
// name can only add a sheet (it follows the area line for the same zone change).

import { isLabArea } from '../companion/lab-helper'
import { bossSheetForZone } from './boss-card'

type Game = 'poe1' | 'poe2'

interface Rule { sheet: string, code?: RegExp, name?: RegExp }

const POE1: Rule[] = [
  // Azurite Mine and every node off it
  { sheet: 'delve', code: /^Delve/i, name: /^Azurite Mine$/i },
  // Rogue Harbour (planning blueprints) and the contracts / blueprints
  { sheet: 'heist', code: /^Heist/i, name: /^The Rogue Harbour$/i },
  // Temple of Atzoatl and Alva's Incursion rooms
  { sheet: 'temple', code: /^Incursion/i, name: /^The Temple of Atzoatl$/i },
  // Aspirants' Plaza and the lab itself (not the trials in maps)
  { sheet: 'lab', name: /^Aspirants' Plaza$/i },
  { sheet: 'sanctum', code: /^Sanctum/i, name: /^The Forbidden Sanctum$/i }
]

// PoE2: both ascendancy trials share one sheet. Area codes past the act 2 hub
// (g2_13) are a guess from PoE1 (Sanctum tech) until checked in game.
const POE2: Rule[] = [
  { sheet: 'p2-ascend', code: /^(?:g2_13$|Sanctum|Ultimatum)/i, name: /^(?:The )?Trial of (?:the )?(?:Sekhemas|Chaos)$/i }
]

function rules (game: Game) { return game === 'poe2' ? POE2 : POE1 }

// the sheet for an area code; null = a zone without one
export function sheetForArea (code: string | undefined | null, game: Game): string | null {
  if (!code) return null
  if (game === 'poe1' && isLabArea(code)) return 'lab'
  return rules(game).find(r => r.code?.test(code))?.sheet ?? null
}

// the sheet for a zone name; null = no opinion (keep what the area code said)
export function sheetForZoneName (name: string | undefined | null, game: Game): string | null {
  if (!name) return null
  const n = name.trim()
  // 1 Jan 2027 (3 Dec #22): a pinnacle boss's arena opens its boss card
  return rules(game).find(r => r.name?.test(n))?.sheet ?? bossSheetForZone(n, game)
}

export interface ZoneSheetState {
  // sheet shown for the zone you're in (null = none)
  sheet: string | null
  // hidden by the player for this visit (back on after a zone without a sheet)
  dismissed: boolean
}

export type ZoneEvent = { type: 'area', code: string } | { type: 'zone', name: string }

export function nextZoneSheet (s: ZoneSheetState, ev: ZoneEvent, game: Game): ZoneSheetState {
  if (ev.type === 'area') {
    const sheet = sheetForArea(ev.code, game)
    if (sheet == null) return { sheet: null, dismissed: false }
    // same activity (Delve node to node, lab room to room): keep a dismissal
    return { sheet, dismissed: s.sheet === sheet && s.dismissed }
  }
  const sheet = sheetForZoneName(ev.name, game)
  if (sheet == null || sheet === s.sheet) return s
  return { sheet, dismissed: false }
}

// on/off switch (Cheat sheets, bottom); on unless turned off. localStorage, so the
// overlay and the Orbhoarder window share it.
const ON_KEY = 'deathloom.cheats.zoneCard.v1'
export function zoneCardOn (): boolean {
  try { return localStorage.getItem(ON_KEY) !== '0' } catch { return true }
}
export const ZONE_CARD_ON_KEY = ON_KEY
export function setZoneCardOn (on: boolean) {
  try { localStorage.setItem(ON_KEY, on ? '1' : '0') } catch {}
}

// Preview (Cheat sheets, beside the switch): shows a sheet's card over the game now,
// so you can see it works without going to Delve. Any window can ask; the overlay
// hears it through localStorage ('storage' event) or, in its own window, an event.
export const PREVIEW_KEY = 'deathloom.cheats.zoneCard.preview.v1'
export const PREVIEW_EVENT = 'deathloom-zone-card-preview'
export function requestZoneCardPreview (sheet: string) {
  const value = JSON.stringify({ sheet, at: Date.now() })
  try { localStorage.setItem(PREVIEW_KEY, value) } catch {}
  try { window.dispatchEvent(new CustomEvent(PREVIEW_EVENT, { detail: value })) } catch {}
}
// the sheet a preview request asks for; null for junk or one older than a minute
export function previewSheet (raw: string | null | undefined, now = Date.now()): string | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as { sheet?: unknown, at?: unknown }
    if (typeof v.sheet !== 'string' || typeof v.at !== 'number' || Math.abs(now - v.at) > 60_000) return null
    return v.sheet
  } catch { return null }
}
