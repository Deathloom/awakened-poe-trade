import { computed, shallowRef, readonly, watch } from 'vue'
import { createGlobalState } from '@vueuse/core'
import { AppConfig, poeWebApi, type Config } from '@/web/Config'
import { Host } from './IPC'
import { pickDefaultLeague } from '@ipc/game'
import { leagueState, leagueToMoveTo } from './league-move'
import { PAST_LEAGUES } from '../market-history/league-compare'
import { offerUndo } from '../undo/undo'

// pc-ggg, pc-garena
export const PERMANENT_SC = ['Standard', '標準模式']
const PERMANENT_HC = ['Hardcore', '專家模式']

interface ApiLeague {
  id: string
  event?: boolean
  rules: Array<{ id: string }>
}

interface League {
  id: string
  isPopular: boolean
}

export const useLeagues = createGlobalState(() => {
  const isLoading = shallowRef(false)
  const error = shallowRef<string | null>(null)
  const tradeLeagues = shallowRef<League[]>([])

  const selectedId = computed<string | undefined>({
    get () {
      return (tradeLeagues.value.length)
        ? AppConfig().leagueId
        : undefined
    },
    set (id) {
      AppConfig().leagueId = id
    }
  })

  const selected = computed(() => {
    const { leagueId } = AppConfig()
    if (!tradeLeagues.value || !leagueId) return undefined
    const listed = tradeLeagues.value.find(league => league.id === leagueId)
    return {
      id: leagueId,
      realm: AppConfig().realm,
      isPopular: !isPrivateLeague(leagueId) && Boolean(listed?.isPopular)
    }
  })

  async function load () {
    isLoading.value = true
    error.value = null

    try {
      if (AppConfig().game === 'poe2') {
        // Deathloom fork: PoE2 mode. The trade2 list has no rules, so pick by name
        // (same endpoint Exiled Exchange 2 uses)
        const response = await Host.proxy(`${poeWebApi()}/api/trade2/data/leagues`)
        if (!response.ok) throw new Error(httpError(response))
        const leagues: { result: Array<{ id: string }> } = await response.json()
        tradeLeagues.value = leagues.result.map(league => ({ id: league.id, isPopular: true }))
        if (!tradeLeagues.value.some(league => league.id === selectedId.value)) {
          selectedId.value = pickDefaultLeague(tradeLeagues.value.map(league => league.id))
        }
        moveOffFinished('poe2').catch(() => {})
        return
      }

      const response = await Host.proxy(`${poeWebApi()}/api/leagues?type=main&realm=pc`)
      if (!response.ok) throw new Error(httpError(response))
      const leagues: ApiLeague[] = await response.json()

      tradeLeagues.value = leagues
        .filter(league =>
          !PERMANENT_HC.includes(league.id) &&
          !league.rules.some(rule => rule.id === 'NoParties' ||
            (rule.id === 'HardMode' && !league.event)))
        .map(league => {
          return { id: league.id, isPopular: true }
        })

      const leagueIsAlive = tradeLeagues.value.some(league => league.id === selectedId.value)
      if (!leagueIsAlive && !isPrivateLeague(selectedId.value ?? '')) {
        if (tradeLeagues.value.length > 1) {
          const TMP_CHALLENGE = 1
          selectedId.value = tradeLeagues.value[TMP_CHALLENGE].id
        } else {
          const STANDARD = 0
          selectedId.value = tradeLeagues.value[STANDARD].id
        }
      }
      moveOffFinished('poe1').catch(() => {})
    } catch (e) {
      error.value = (e as Error).message
    } finally {
      isLoading.value = false
    }
  }

  // Deathloom fork (12 Dec 2026): GGG keeps an ended league on the trade list for a
  // while, so a copy that had it picked searched it and found nothing (PoE2 Early
  // Access after 1.0). Move to the listed league of the same kind that hasn't ended,
  // once per league list, with an Undo. A league moved back by Undo stays this session.
  const keptFinished = new Set<string>()
  async function moveOffFinished (game: 'poe1' | 'poe2') {
    const from = selectedId.value
    if (!from || keptFinished.has(from)) return
    let index: unknown = null
    try {
      const res = await Host.proxy(`poe.ninja/${game}/api/data/index-state`)
      if (res.ok) index = await res.json()
    } catch {}
    // the game or league changed while poe.ninja answered
    if (AppConfig().game !== game || selectedId.value !== from) return
    const to = leagueToMoveTo(from, tradeLeagues.value.map(league => league.id), leagueState(index, PAST_LEAGUES[game]))
    if (!to) return
    selectedId.value = to
    console.info(`[leagues] ${from} has ended: price check now uses ${to}`)
    offerUndo(`${from} has ended: now using ${to}`, () => {
      keptFinished.add(from)
      selectedId.value = from
    })
  }

  // Deathloom fork: PoE2 mode. Switching game swaps the league list; each game
  // keeps the league picked last time (Settings → General sets leagueId)
  // config can still be empty while the app starts
  watch(() => (AppConfig() as Config | null)?.game, (game, prev) => {
    if (!prev || game === prev) return
    tradeLeagues.value = []
    load()
  })

  return {
    isLoading,
    error,
    selectedId,
    selected,
    list: readonly(tradeLeagues),
    load
  }
})

// Deathloom fork: a readable reason instead of a dump of response headers
function httpError (response: Response): string {
  const cf = response.headers.get('cf-mitigated')
  if (cf === 'challenge' || response.status === 403) return `HTTP ${response.status}: GGG's site wants a browser check (Cloudflare). Click Browser, let the page load (tick the check if shown), close it, then Retry.`
  if (response.status === 503) return 'HTTP 503: pathofexile.com is down for maintenance. Retry in a few minutes.'
  if (response.status === 429) return 'HTTP 429: too many requests to pathofexile.com. Wait a minute, then Retry.'
  return `HTTP ${response.status} from pathofexile.com`
}

function isPrivateLeague (id: string) {
  if (id.includes('Ruthless')) {
    return true
  }
  return /\(PL\d+\)$/.test(id)
}
