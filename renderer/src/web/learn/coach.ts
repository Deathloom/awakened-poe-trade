// Deathloom fork (new-player mode, 22 Dec 2026): coaching cards over the game while
// Learning mode is on. Each tip shows once per game, the first time its moment comes up
// in the game log (first level-up, first map, first death…). Pure: which tip a log event
// gives and its text (tests/learn-data.test.mjs). Numbers come from act-gaps.ts.
import type { Game } from '@ipc/game'
import type { LogEvent } from '../companion/game-log'
import { poe1Penalty, poe2Penalty, RES_CAP } from '../companion/act-gaps'
import { actFromAreaCode } from '../companion/campaign-route'
import { isMapArea } from '../companion/play-session'

export const COACH_SEEN_KEY = 'orbhoarder-local.coach-seen.v1'
export const COACH_ON_KEY = 'orbhoarder-local.coach-cards.v1'

export type CoachId = 'passive' | 'supports' | 'penalty' | 'trial' | 'map' | 'death' | 'whisper'
export interface CoachTip { id: CoachId, title: string, text: string, icon: string }

// me: your current character (death and level lines name a character)
export function coachFor (ev: LogEvent, game: Game, seen: ReadonlySet<string>, me: string | null): CoachTip | null {
  const tip = pick(ev, game, me)
  return tip && !seen.has(tip.id) ? tip : null
}

function pick (ev: LogEvent, game: Game, me: string | null): CoachTip | null {
  const poe2 = game === 'poe2'
  const mine = (c: string) => me == null || c === me
  switch (ev.type) {
    case 'level':
      if (!mine(ev.char)) return null
      if (ev.level >= 4) {
        return {
          id: 'supports',
          icon: 'fa-gem',
          title: 'Support gems',
          text: poe2
            ? 'Support gems go in the sockets of a skill gem and make that skill stronger. Quests give Uncut Support Gems: cut one into a support your build uses.'
            : 'Support gems only boost skills in linked sockets (joined by a line). Quests and town vendors give them; the Levelling guide shows which to take.'
        }
      }
      if (ev.level >= 2) {
        return { id: 'passive', icon: 'fa-arrow-circle-up', title: 'A passive point', text: 'Press P to open the passive tree and spend your point next to where you start. A build guide or the Levelling guide shows which nodes to take.' }
      }
      return null
    case 'kitava':
      if (poe2) return null
      return penaltyTip(poe1Penalty(ev.which === 'merciless' ? ['cruel', 'merciless'] : ['cruel']))
    case 'area': {
      if (isMapArea(ev.code)) {
        return {
          id: 'map',
          icon: 'fa-map',
          title: poe2 ? 'Your first waystone map' : 'Your first map',
          text: poe2
            ? 'Welcome to the endgame. Waystones drop in maps; higher tiers drop better loot. Mapping → This session times each map and counts what you find.'
            : 'Welcome to the endgame. Maps drop more maps; higher tiers drop better loot. Mapping → This session times each map and counts what you find.'
        }
      }
      // PoE2: the first act whose penalty starts (act 2)
      const act = poe2 ? actFromAreaCode(ev.code) : null
      if (act != null && act >= 2) return penaltyTip(poe2Penalty(act, false), 'Your resistances drop again with each act, down to −60% in the endgame.')
      return null
    }
    case 'trialDone':
      if (poe2) return null
      return { id: 'trial', icon: 'fa-dungeon', title: 'A Labyrinth trial', text: 'Finish the six campaign trials to open the Labyrinth; beating it unlocks your ascendancy. Levelling → Trials shows today\'s layout.' }
    case 'death':
      if (!mine(ev.char)) return null
      return {
        id: 'death',
        icon: 'fa-skull',
        title: 'You died',
        // review 22 Dec 2026: PoE1 takes XP from act 6 on (5%, then 10% in maps); PoE2 only in the endgame
        text: (poe2
          ? 'In the campaign it only costs time; in the endgame you lose some XP.'
          : 'In acts 1 to 5 it only costs time; from act 6 on you lose some XP, and more in maps.') +
          ' The death recap shows what hit you. Low resistances or too little life are the usual cause.'
      }
    case 'trade':
      if (ev.direction !== 'from') return null
      return { id: 'whisper', icon: 'fa-handshake', title: 'Someone wants to trade', text: 'Invite them to your party, then trade only in the game\'s trade window. Check the item and the price in the window before you accept.' }
    default:
      return null
  }
}

function penaltyTip (penalty: number, more?: string): CoachTip | null {
  if (penalty >= 0) return null
  return {
    id: 'penalty',
    icon: 'fa-shield-alt',
    title: 'Your resistances dropped',
    text: `The campaign lowered your resistances by ${-penalty}%. Use gear to get fire, cold and lightning back to ${RES_CAP}%; Build progress shows where you stand.` + (more ? ` ${more}` : '')
  }
}

export function parseSeen (raw: string | null): Set<string> {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 20) : [])
  } catch { return new Set() }
}
