// Deathloom fork (100 ideas #50, #52, #55): what Orbhoarder can see about a new player's
// progress, read from this PC's saved data (game log, price checks, ledger). Shared by
// Start here, the Learn progress panel, What to do next and the tabs that wait.
import { AppConfig } from '@/web/Config'
import { loadCharLevels, currentChar } from '../companion/char-level'
import { loadMemos } from '../price-check/trade/last-checked'
import { loadZoneDeaths, mapsVisited } from '../companion/zone-deaths'
import { loadPlaySession } from '../companion/play-session'
import { loadLedger } from '../companion/ledger'
import { gameKey } from '../game-storage'
import { START_TICKS_KEY, charTicksKey, ticksFor, type StartFacts } from './start-here'

function count (fn: () => number): number { try { return fn() } catch { return 0 } }

export function readStartFacts (at = Date.now()): StartFacts {
  const league = AppConfig().leagueId ?? ''
  return {
    at,
    league: Boolean(league),
    charLevel: count(() => currentChar(loadCharLevels())?.level ?? 0),
    priceChecks: count(() => Object.keys(loadMemos()).length),
    maps: count(() => mapsVisited(loadZoneDeaths(), league).length + (loadPlaySession().maps?.length ?? 0)),
    trades: count(() => loadLedger().length)
  }
}

// 100 ideas #60: Start here ticks for the character you play now (per game)
export function currentCharName (): string | null {
  try { return currentChar(loadCharLevels())?.name ?? null } catch { return null }
}
export function startTicksKey (): string { return charTicksKey(gameKey(START_TICKS_KEY), currentCharName()) }
export function loadStartTicks (): string[] {
  try { return ticksFor(localStorage.getItem(startTicksKey()), localStorage.getItem(gameKey(START_TICKS_KEY))) } catch { return [] }
}
