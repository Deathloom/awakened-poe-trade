// Deathloom fork (17 Dec 2026): the Conquerors Advisor, on Gerhard's feedback on beta.2:
// "what i mean with the conquerors is an advisor of what is the best factions and strats,
// currently its just a bunch of clickable info without a guide". One screen, opened first:
// pick a goal, get the factions in order with reasons, the army to build, the castle build
// order and what to farm. Faction order comes from the guides (GGG publishes no "best"
// faction); the army and the build order are worked out from the game's own tables, so they
// follow the data when a patch changes it. Every line says which of the two it rests on.
// Undo: git revert the PR that added this file (the Advisor tab goes with it).
import { wholeNumber } from '../format/numbers'

import {
  distinctTroops, buildOrder, troopElement, hitsPerAttack,
  type CqData, type CqTroop, type CqBuilding, type PlanStep
} from './conquerors'
import type { GuideSure } from './conquerors-guides'

export type Goal = 'start' | 'profit' | 'hard'
export const GOALS: Array<{ id: Goal, label: string, help: string }> = [
  { id: 'start', label: 'League start', help: 'Levelling through the campaign and the endgame story with little gold' },
  { id: 'profit', label: 'Profit', help: 'Commanders, castles and Atlas farming for currency' },
  { id: 'hard', label: 'Hard battles', help: 'Tough sieges and Hardcore, where losing troops hurts most' }
]
export const GOAL_KEY = 'deathloom.conquerors.goal.v1'
export function parseGoal (raw: string | null): Goal {
  return GOALS.some(g => g.id === raw) ? raw as Goal : 'start'
}

// sources, all read by hand on 12-17 Dec 2026 and written for 1.0
const CC_FACTION = 'https://conquestcapped.com/guides/path-of-exile-2/best-faction/'
const CC_TIERS = 'https://conquestcapped.com/guides/path-of-exile-2/farming-tier-list/'
const DVING = 'https://dving.net/guides/poe-2-best-faction-guide'
const EGW = 'https://egamersworld.com/blog/poe-2-best-faction-in-conquerors-of-wraeclast-ezom-5mPawG3vVF'
const DESTRUCTOID = 'https://www.destructoid.com/best-faction-to-pick-in-path-of-exile-2-conquerors-of-wraeclast-league/'
const PGG_ARMY = 'https://pathofexile.gg/conquerors-of-wraeclast-army-troops-guide/'
const PGG_FACTIONS = 'https://pathofexile.gg/conquerors-of-wraeclast-stronghold-factions-guide/'
const META = 'https://metaroad.gg/poe2/walkthroughs/poe2-conquerors-of-wraeclast-league-guide'
const VAULT = 'https://www.poe-vault.com/poe2/guides/conquerors-of-wraeclast'
const OL_C = 'https://outputlag.com/news/path-of-exile-2-1-0-0c-patch-troop-gold-halved-veteran-elite-troops/'
const OL_FIXES = 'https://outputlag.com/guides/path-of-exile-2-1-0-patch-notes-changes/'

export interface AdvicePoint { text: string, sure: GuideSure, sources: string[] }
interface Pick { faction: string, why: string, sure: GuideSure, sources: string[] }

// faction order per goal, best first, from what the 1.0 guides agree on (17 Dec 2026)
const RANKING: Record<Goal, Pick[]> = {
  start: [
    { faction: 'Ezomyte', why: 'Most guides\' league-start pick: the cheapest full castle, the widest choice of troops, healers, and knights that deal double damage to the Undead the Sanguar story throws at you.', sure: 'two', sources: [CC_FACTION, DVING, EGW] },
    { faction: 'Maraketh', why: 'Destructoid\'s pick for new players: Trading Posts make more troops, so lost battles hurt less. Its daze tricks do little against troops that cannot be dazed.', sure: 'one', sources: [DESTRUCTOID, CC_FACTION] },
    { faction: 'Karui', why: 'Very tough troops, but the dearest castle and its upgrades need Jade, which is slow at the start.', sure: 'two', sources: [CC_FACTION, PGG_FACTIONS] }
  ],
  profit: [
    { faction: 'Maraketh', why: 'Five Trading Posts add 70% troop production between them, which keeps three commanders running on the Atlas. Guides pick it for commander farming.', sure: 'two', sources: [CC_FACTION, DVING, PGG_FACTIONS] },
    { faction: 'Ezomyte', why: 'Cheapest full castle, so you reach a working army and steady commanders soonest.', sure: 'two', sources: [CC_FACTION, EGW] },
    { faction: 'Karui', why: 'Troops survive longer, so fewer are lost per run, but the Jade cost slows the castle down.', sure: 'one', sources: [CC_FACTION] }
  ],
  hard: [
    { faction: 'Karui', why: 'The Hardcore pick in every faction guide: the most Life per troop, spirits and beasts that cannot be dazed, and Spirit Guides that make allies Intangible.', sure: 'two', sources: [CC_FACTION, DVING, EGW] },
    { faction: 'Ezomyte', why: 'Shield troops that shrug off archers, healers, and Royal Knights that ignore Unholy Magic.', sure: 'two', sources: [CC_FACTION, PGG_ARMY] },
    { faction: 'Maraketh', why: 'Strong single troops like the Chained Chimera, but much of its plan is dazing, which some enemies ignore.', sure: 'one', sources: [CC_FACTION] }
  ]
}

export const RANKING_CAVEAT: AdvicePoint = {
  text: 'GGG has not published faction bonuses, and some guides say the gap is small. If you play with friends, join their faction: castle bonuses are shared.',
  sure: 'two',
  sources: [META, VAULT, CC_FACTION]
}

const SUPPORT_PROPS = ['BuffsAllies', 'Motivating', 'MotivatingPercent', 'BuffAlliedLife', 'AlliesIntangible', 'Healing']
const RANGED_TAG = 0

function propIds (d: CqData, t: CqTroop) {
  return t.props.map(p => d.properties[p]?.id).filter((x): x is string => !!x)
}
function propNames (d: CqData, t: CqTroop, ids: string[]) {
  return t.props.map(p => d.properties[p]).filter(p => p && ids.includes(p.id)).map(p => p!.name)
}
const lifePer = (t: CqTroop) => (t.life ?? 0) / Math.max(1, t.power)
const dmgPer = (d: CqData, t: CqTroop) => (t.damage ?? 0) * hitsPerAttack(d, t) / Math.max(1, t.power)

export type Role = 'front' | 'damage' | 'support'
export interface ArmySlot { role: Role, troop: CqTroop, why: string }
export interface FactionAdvice {
  faction: string
  factionIndex: number | null
  why: string
  sure: GuideSure
  sources: string[]
  army: ArmySlot[]
  build: { steps: PlanStep[], total: number, picked: number[] }
  // the building that makes each army troop, when the data links one
  missing: string[]
}

// Supplies for the building that recruits a troop, with the chain it needs (I before II)
export function recruitCost (d: CqData, t: CqTroop): number | null {
  const b = d.buildings.find(x => x.faction === t.faction && x.troop != null && d.troops[x.troop]?.name === t.name)
  return b ? buildOrder(d, [b.i]).total : null
}
// League start: what a new castle can afford in the first days (our line, 17 Dec 2026)
export const START_BUDGET = 10_000

// the troops to build towards: League start stays with base troops from cheap buildings
// (nothing to upgrade yet); Profit and Hard battles use the upgraded form where one exists
function pool (d: CqData, faction: number, goal: Goal): CqTroop[] {
  const own = distinctTroops(d).filter(t => t.faction === faction && t.life != null && t.damage != null)
  if (goal === 'start') {
    const base = own.filter(t => t.from == null).map(t => ({ t, c: recruitCost(d, t) })).filter(x => x.c != null)
    const cheap = base.filter(x => x.c! <= START_BUDGET).map(x => x.t)
    // too few cheap troops (a later patch): the cheapest base troops instead
    return cheap.length >= 3 ? cheap : base.sort((a, b) => a.c! - b.c!).slice(0, 6).map(x => x.t)
  }
  const upgradedFrom = new Set(own.map(t => t.from).filter((x): x is number => x != null).map(i => d.troops[i]?.name))
  const top = own.filter(t => !upgradedFrom.has(t.name))
  return top.length >= 3 ? top : own
}

export function armyFor (d: CqData, faction: number, goal: Goal): ArmySlot[] {
  const cands = pool(d, faction, goal)
  const out: ArmySlot[] = []
  const used = new Set<string>()
  const take = (role: Role, list: CqTroop[], why: (t: CqTroop) => string, n: number) => {
    for (const t of list) {
      if (out.filter(s => s.role === role).length >= n) break
      if (used.has(t.name)) continue
      used.add(t.name)
      out.push({ role, troop: t, why: why(t) })
    }
  }
  const melee = cands.filter(t => !t.tags.includes(RANGED_TAG))
  // front line: most Life per Army Power; a shield troop first where the faction has one
  const front = [...(melee.length ? melee : cands)].sort((a, b) => {
    const sa = propIds(d, a).includes('BlocksRanged') ? 1 : 0
    const sb = propIds(d, b).includes('BlocksRanged') ? 1 : 0
    return goal === 'hard' ? lifePer(b) - lifePer(a) : (sb - sa) || lifePer(b) - lifePer(a)
  })
  take('front', front, t => {
    const extra = propNames(d, t, ['BlocksRanged', 'Unstoppable', 'Sturdy', 'Intangible'])
    return `${Math.round(lifePer(t))} Life per Army Power${extra.length ? `; ${extra.join(', ')}` : ''}`
  }, 2)
  const support = cands.filter(t => propIds(d, t).some(p => SUPPORT_PROPS.includes(p))).sort((a, b) => a.power - b.power)
  const damage = [...cands].filter(t => !support.includes(t)).sort((a, b) => dmgPer(d, b) - dmgPer(d, a))
  take('damage', damage, t => {
    const el = troopElement(d, t)
    const extra = propNames(d, t, ['HitsTwice', 'TargetsBackLine', 'EffectiveUndead', 'EffectiveHumans', 'EffectiveBeasts', 'EffectiveGargantuan', 'EffectiveLightweight', 'ArmourBreaking', 'PenetratingAttacks'])
    return `${Math.round(dmgPer(d, t))} damage per Army Power${el !== 'physical' ? `, ${el}` : ''}${t.tags.includes(RANGED_TAG) ? ', ranged' : ''}${extra.length ? `; ${extra.join(', ')}` : ''}`
  }, 3)
  take('support', support, t => propNames(d, t, SUPPORT_PROPS).join(', ') || 'supports allies', 1)
  return out
}

function buildingsFor (d: CqData, faction: number, army: CqTroop[], goal: Goal): { picked: number[], missing: string[] } {
  const own = d.buildings.filter(b => b.faction === faction)
  const picked = new Set<number>()
  const missing: string[] = []
  for (const t of army) {
    // the building that recruits this troop (or the upgraded form of it)
    const b = own.find(x => x.troop != null && d.troops[x.troop]?.name === t.name)
    if (b) picked.add(b.i); else missing.push(t.name)
  }
  const add = (re: RegExp) => { for (const b of own) if (re.test(b.name)) picked.add(b.i) }
  // the free first building every castle starts with
  for (const b of own) if (b.cost === 0 && b.requires == null) picked.add(b.i)
  if (goal === 'profit') add(/^Trading Post/)
  if (army.some(t => (t.jade ?? 0) > 0)) { add(/^Jade Quarry I$/); add(/^Jade Carver/) }
  return { picked: [...picked], missing }
}

export function adviseFactions (d: CqData, goal: Goal): FactionAdvice[] {
  return RANKING[goal].map(p => {
    const f = d.factions.find(x => x.name === p.faction && x.castle)
    const base: FactionAdvice = { faction: p.faction, factionIndex: f?.i ?? null, why: p.why, sure: p.sure, sources: p.sources, army: [], build: { steps: [], total: 0, picked: [] }, missing: [] }
    if (!f) return base
    const army = armyFor(d, f.i, goal)
    const troops = army.map(s => s.troop)
    const { picked, missing } = buildingsFor(d, f.i, troops, goal)
    const order = buildOrder(d, picked)
    return { ...base, army, build: { ...order, picked }, missing }
  })
}

export function buildingLine (b: CqBuilding) {
  return b.cost ? `${b.name} (${wholeNumber(b.cost)} Supplies)` : `${b.name} (free)`
}

// what to do with the faction once it's picked, per goal
export const FARMING: Record<Goal, AdvicePoint[]> = {
  start: [
    { text: 'Do the war as you level: free the prisoners near Clearfell in Act 1, then clear war caches and overrun camps for the Supplies that pay for buildings.', sure: 'two', sources: [META, VAULT] },
    { text: 'Keep a stock of base troops before you pay for upgrade buildings, and finish the endgame story before you spend on late buildings.', sure: 'two', sources: [CC_FACTION, DVING] },
    { text: 'If a battle turns, respawn at a checkpoint or log out before the army is wiped: you keep the troops.', sure: 'two', sources: [META, OL_FIXES] },
    { text: 'For currency in early maps, guides rate Grand Expedition chest runs and Abyss highest; the Strategy advisor prices them live.', sure: 'two', sources: [CC_TIERS] }
  ],
  profit: [
    { text: 'Keep all three commanders out on cheap Waystones and compare what each run brings back with what it cost; their loot comes back without the gold. The Commanders tab keeps that log.', sure: 'two', sources: [META, VAULT] },
    { text: 'Since patch 1.0.0c troops cost half the gold and every endgame mission ends with a gold cache for the map owner, so running missions pays for itself more easily.', sure: 'two', sources: [OL_C] },
    { text: 'Retake castles your faction lost: their Hunting Grounds reset and can be run again, and every held castle raises your faction\'s item rarity.', sure: 'two', sources: [META, CC_FACTION] },
    { text: 'Nobody has measured castle profit yet; Grand Expedition and Abyss are the top-rated currency farms. Open the Strategy advisor to compare them at today\'s prices.', sure: 'two', sources: [CC_TIERS] }
  ],
  hard: [
    { text: 'Bring counters: shield troops in front against archers, knights against Undead, lightning against Beasts, Breaks Shields against shield walls. The Counter advisor tab does this for an exact line-up.', sure: 'game', sources: [PGG_ARMY] },
    { text: 'Before attacking a castle, use a Mark of Silas on it: the Bloodmoon drains its garrison over time.', sure: 'one', sources: [META] },
    { text: 'Break Sanguar lines fast: each Vampiric troop gets stronger for every other one beside it.', sure: 'two', sources: [PGG_ARMY, OL_FIXES] },
    { text: 'Keep more Army Power than the enemy on every side and kill their back-line support first.', sure: 'one', sources: [PGG_ARMY] }
  ]
}

export const ROLE_LABEL: Record<Role, string> = { front: 'Front line', damage: 'Damage', support: 'Support' }

// ---- Conquerors card over the game (17 Dec 2026) ----
// Gerhard: "a compact overlay panel ... when you open the conquerors stronghold".
// The stronghold is an Atlas map node and writes nothing to Client.txt when opened
// (checked on his PC), so only a hotkey shows the card; he asked for no auto-show.

export interface CardSummary {
  goal: Goal
  faction: string
  // true = the faction and plan come from the Castle planner, false = the Advisor's top pick
  fromPlanner: boolean
  army: ArmySlot[]
  // the next buildings not ticked off yet (at most 3) and how many are left in all
  next: CqBuilding[]
  left: number
  todo: string[]
}

export interface CardPlan { faction: number | null, plan: number[], built: number[] }

export function cardSummary (d: CqData, goal: Goal, s: CardPlan): CardSummary | null {
  const advice = adviseFactions(d, goal)
  const planned = s.faction != null && s.plan.length ? advice.find(f => f.factionIndex === s.faction) : undefined
  const fromPlanner = s.faction != null && s.plan.length > 0
  const pick = planned ?? (fromPlanner ? null : advice.find(f => f.factionIndex != null) ?? null)
  const factionName = fromPlanner ? (d.factions[s.faction!]?.name ?? '') : (pick?.faction ?? '')
  if (!factionName) return null
  const steps = fromPlanner ? buildOrder(d, s.plan).steps : (pick?.build.steps ?? [])
  const built = new Set(fromPlanner ? s.built : [])
  const open = steps.filter(st => !built.has(st.building.i)).map(st => st.building)
  return {
    goal,
    faction: factionName,
    fromPlanner,
    army: pick?.army ?? (fromPlanner ? armyFor(d, s.faction!, goal) : []),
    next: open.slice(0, 3),
    left: open.length,
    todo: FARMING[goal].slice(0, 2).map(p => p.text)
  }
}

// Backlog item 5 (17 Dec 2026): tick the next building off from the card's own
// hotkey. With no castle plan yet, the card's faction pick and its build order
// become the plan first (as "Use this build order" does). Returns the new plan
// and the building ticked, or null when there is nothing left to tick.
export function tickNextBuilding<S extends CardPlan> (d: CqData, goal: Goal, s: S): { state: S, building: CqBuilding } | null {
  let next: S = { ...s, plan: [...s.plan], built: [...s.built] }
  if (next.faction == null || !next.plan.length) {
    const pick = adviseFactions(d, goal).find(f => f.factionIndex != null && f.build.steps.length)
    if (!pick) return null
    next = { ...next, faction: pick.factionIndex!, plan: [...pick.build.picked], built: next.faction === pick.factionIndex ? next.built : [] }
  }
  const built = new Set(next.built)
  const step = buildOrder(d, next.plan).steps.find(st => !built.has(st.building.i))
  if (!step) return null
  next.built.push(step.building.i)
  return { state: next, building: step.building }
}

// "Show over the game" in the Orbhoarder window: the overlay hears it through storage
export const CARD_SHOW_KEY = 'deathloom.conquerors.cardShow'
export const CARD_SHOW_EVENT = 'deathloom-conquerors-card-show'
