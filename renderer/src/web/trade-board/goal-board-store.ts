// Deathloom fork: league goal board storage. One board per game (gameKey) and
// league, on this PC only. The group file (goals.txt) is written by the group
// share publisher when "Share my goals" is on (Friends → Goals).
import { shallowRef } from 'vue'
import { AppConfig } from '@/web/Config'
import { gameKey } from '../game-storage'
import { loadCharLevels, currentChar } from '../companion/char-level'
import { readBoard, emptyBoard, shareOf, type GoalBoard, type GoalGame, type GoalShare } from './goal-board'

export const GOAL_BOARD_KEY = 'deathloom.goal-board.v1'
const NAME_KEY = 'deathloom.goal-board.name'
const MAX_LEAGUES = 20

export const goalGame = (): GoalGame => AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
export const goalLeague = () => AppConfig().leagueId ?? ''

function readAll (): Record<string, unknown> {
  try {
    const v = JSON.parse(localStorage.getItem(gameKey(GOAL_BOARD_KEY)) ?? 'null')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch { return {} }
}

export function loadGoalBoard (league = goalLeague()): GoalBoard {
  return readBoard(readAll()[league])
}

export const goalBoard = shallowRef<GoalBoard>(emptyBoard())
export function reloadGoalBoard () { goalBoard.value = loadGoalBoard() }

export function saveGoalBoard (b: GoalBoard, league = goalLeague()) {
  goalBoard.value = b
  // this league last (newest), keep the newest leagues only
  const rest = Object.entries(readAll()).filter(([k]) => k !== league)
  const all = Object.fromEntries([...rest.slice(Math.max(0, rest.length - MAX_LEAGUES + 1)), [league, b]])
  try {
    localStorage.setItem(gameKey(GOAL_BOARD_KEY), JSON.stringify(all))
    // same-window listeners (the group share publisher) hear it too
    window.dispatchEvent(new StorageEvent('storage', { key: gameKey(GOAL_BOARD_KEY) }))
  } catch {}
}

// the name friends see on a pasted share string (group files use your player folder)
export function goalName (): string {
  try {
    const v = localStorage.getItem(NAME_KEY)
    if (v) return v
  } catch {}
  return currentChar(loadCharLevels())?.name ?? ''
}
export function setGoalName (name: string) {
  try { localStorage.setItem(NAME_KEY, name.trim().slice(0, 40)) } catch {}
}

// an empty board is sent too (friends skip it), so removing your last goal updates the file
export function currentGoalShare (now = Date.now()): GoalShare {
  const b = loadGoalBoard()
  return shareOf(b, goalGame(), goalLeague(), goalName(), now)
}
