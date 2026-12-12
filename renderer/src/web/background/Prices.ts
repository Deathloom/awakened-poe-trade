import { shallowRef, watch, readonly } from 'vue'
import { createGlobalState } from '@vueuse/core'
import { Host } from '@/web/background/IPC'
import { useLeagues } from './Leagues'
import { AppConfig } from '@/web/Config'
import { onPriceTick } from './price-tick'
import { staleAtOf, oldest, setStaleAt, nextUpdateBase } from './price-staleness'
import { uniquePriceFile } from './pob-unique-prices'
import { NINJA_CATEGORIES, ninjaListPath, toDbEntry, coreRate, toListings, exaltedLine, ninjaLeagueSlug, type PriceDbEntry } from '@/poe2/web/background/ninja-poe2'

interface NinjaDenseInfo {
  chaos: number
  graph: Array<number | null>
  name: string
  variant?: string
}

// Deathloom fork: one priced item for the market overview
export interface NinjaListing extends NinjaDenseInfo {
  ns: string
  // poe.ninja category slug (currency, scarabs, unique-weapons...)
  category: string
  // Deathloom fork (Q6): poe.ninja overview type (Currency, UniqueWeapon, …), for price alerts
  type: string
  url: string
}

type PriceDatabase = Array<{ ns: string, url: string, lines: string }>
const RETRY_INTERVAL_MS = 4 * 60 * 1000
const UPDATE_INTERVAL_MS = 31 * 60 * 1000
const INTEREST_SPAN_MS = 20 * 60 * 1000

interface DbQuery {
  ns: string
  name: string
  variant: string | undefined
}

export interface CurrencyValue {
  min: number
  max: number
  currency: 'chaos' | 'div'
}

export const usePoeninja = createGlobalState(() => {
  const leagues = useLeagues()

  const xchgRate = shallowRef<number | undefined>(undefined)

  const isLoading = shallowRef(false)
  // Deathloom fork: bumped when new prices arrive (market overview recomputes)
  const dbVersion = shallowRef(0)
  let PRICES_DB: PriceDatabase = []
  let lastUpdateTime = 0
  let downloadController: AbortController | undefined
  // a download still running after this long is replaced by the next ask
  let downloadStartedAt = 0
  const STUCK_DOWNLOAD_MS = 120_000
  let lastInterestTime = 0
  // Deathloom fork (audit 3 Dec): open panels that show prices hold them fresh
  // (the 4 min loop below keeps loading while any are held) instead of each
  // running its own 10 min refresh timer
  let holders = 0

  async function load (force: boolean = false) {
    const league = leagues.selected.value
    if (!league || !league.isPopular || league.realm !== 'pc-ggg') return
    // Deathloom fork: the PoE2 price check has its own store (src/poe2/web/background/Prices.ts);
    // the Market tools get PoE2 prices from here, in exalted (PoE2 parity P2)
    if (AppConfig().game === 'poe2') return loadPoe2(league.id, force)

    if (!force && (
      (Date.now() - lastUpdateTime) < UPDATE_INTERVAL_MS ||
      ((Date.now() - lastInterestTime) > INTEREST_SPAN_MS && !holders)
    )) return
    // Deathloom fork (12 Dec 2026): one download at a time. Aborting the running one on every
    // call let its finally clear isLoading while the new one ran; panels that hide while
    // loading then re-mounted, asked again and looped (overlay out of memory at start, PoE2).
    if (downloadController && !force && Date.now() - downloadStartedAt < STUCK_DOWNLOAD_MS) return
    downloadController?.abort()
    const controller = new AbortController()
    downloadController = controller
    downloadStartedAt = Date.now()

    try {
      isLoading.value = true
      const response = await Host.proxy(`poe.ninja/poe1/api/economy/current/dense/overviews?league=${league.id}&language=en`, {
        signal: controller.signal
      })
      const jsonBlob = await response.text()
      // Deathloom fork (N17): an old copy (poe.ninja down) is used, and retried sooner
      const staleAt = staleAtOf(response)

      PRICES_DB = splitJsonBlob(jsonBlob)
      allCache = null
      dbVersion.value++
      const divine = findPriceByQuery({ ns: 'ITEM', name: 'Divine Orb', variant: undefined })
      if (divine && divine.chaos >= 30) {
        xchgRate.value = divine.chaos
      }
      setStaleAt(staleAt)
      lastUpdateTime = nextUpdateBase(Date.now(), staleAt, UPDATE_INTERVAL_MS, RETRY_INTERVAL_MS)
      sendPobPrices('poe1', league.id)
    } catch (e) {
      // failed (not replaced): ask again in RETRY_INTERVAL_MS, not on every panel's next ask
      if ((e as Error)?.name !== 'AbortError') lastUpdateTime = nextUpdateBase(Date.now(), 0, UPDATE_INTERVAL_MS, RETRY_INTERVAL_MS)
      throw e
    } finally {
      if (downloadController === controller) { downloadController = undefined; isLoading.value = false }
    }
  }

  // Deathloom fork (PoE2 parity P2): PoE2 lists for the Market tools. Same public
  // poe.ninja lists the PoE2 price check loads (main caches them for both), turned
  // into one flat list in exalted; xchgRate = exalted per divine.
  let POE2_ITEMS: NinjaListing[] = []
  async function loadPoe2 (leagueId: string, force: boolean) {
    if (!force && (
      (Date.now() - lastUpdateTime) < UPDATE_INTERVAL_MS ||
      ((Date.now() - lastInterestTime) > INTEREST_SPAN_MS && !holders)
    )) return
    // one download at a time (see load)
    if (downloadController && !force && Date.now() - downloadStartedAt < STUCK_DOWNLOAD_MS) return
    downloadController?.abort()
    const controller = new AbortController()
    downloadController = controller
    downloadStartedAt = Date.now()
    try {
      isLoading.value = true
      const signal = controller.signal
      const lists: Array<{ category: typeof NINJA_CATEGORIES[number], entry: PriceDbEntry | null }> = []
      let rate: number | undefined
      let staleAt: number | null = null
      for (const category of NINJA_CATEGORIES) {
        let json: unknown
        try {
          const response = await Host.proxy(ninjaListPath(category, leagueId), { signal })
          if (!response.ok) throw new Error(`poe.ninja ${category.type}: ${response.status}`)
          staleAt = oldest(staleAt, staleAtOf(response))
          json = await response.json()
        } catch (e) {
          if ((e as Error)?.name === 'AbortError' || category.type === 'Currency') throw e
          console.warn('[prices poe2]', e)
          continue
        }
        rate ??= coreRate(json, 'exalted')
        lists.push({ category, entry: toDbEntry(category, json) })
      }
      if (!rate) throw new Error('poe.ninja: no PoE2 exalted rate')
      const exLine = exaltedLine(lists.find(l => l.category.type === 'Currency')?.entry ?? null)
      const slug = ninjaLeagueSlug(leagueId)
      const out: NinjaListing[] = []
      for (const { category, entry } of lists) {
        for (const it of toListings(category, entry, rate, exLine)) {
          out.push({ ...it, url: `https://poe.ninja/poe2/economy/${slug}/${it.category}/${it.detailsId}` })
        }
      }
      POE2_ITEMS = out
      PRICES_DB = []
      allCache = null
      xchgRate.value = rate
      dbVersion.value++
      setStaleAt(staleAt)
      lastUpdateTime = nextUpdateBase(Date.now(), staleAt, UPDATE_INTERVAL_MS, RETRY_INTERVAL_MS)
      sendPobPrices('poe2', leagueId)
    } catch (e) {
      // failed (not replaced): ask again in RETRY_INTERVAL_MS, not on every panel's next ask
      if ((e as Error)?.name !== 'AbortError') lastUpdateTime = nextUpdateBase(Date.now(), 0, UPDATE_INTERVAL_MS, RETRY_INTERVAL_MS)
      throw e
    } finally {
      if (downloadController === controller) { downloadController = undefined; isLoading.value = false }
    }
  }

  // Deathloom fork: every priced item (market overview), parsed once per download
  let allCache: NinjaListing[] | null = null
  function allItems (): NinjaListing[] {
    if (AppConfig().game === 'poe2') return POE2_ITEMS
    if (allCache) return allCache
    const out: NinjaListing[] = []
    for (const { ns, url, lines } of PRICES_DB) {
      const type = overviewType(lines)
      for (const m of lines.matchAll(/\{"name":[^{}]*\}/g)) {
        try {
          const info = JSON.parse(m[0]) as NinjaDenseInfo
          if (typeof info.chaos !== 'number' || !info.name) continue
          out.push({ ...info, ns, category: url, type, url: `https://poe.ninja/poe1/economy/${selectedLeagueToUrl()}/${url}/${denseInfoToDetailsId(info)}` })
        } catch {}
      }
    }
    allCache = out
    return out
  }

  // Deathloom fork (B4): poe.ninja unique prices for PoB's unique list (main writes
  // them next to that game's PoB window); only the overlay window sends them
  function sendPobPrices (game: 'poe1' | 'poe2', leagueId: string) {
    if (!Host.isElectron) return
    try {
      const text = uniquePriceFile(allItems(), { game, league: leagueId, divRate: xchgRate.value, now: Date.now() })
      Host.sendEvent({ name: 'CLIENT->MAIN::pob-unique-prices', payload: { game, text } })
    } catch (e) {
      console.warn('[prices] PoB unique prices', e)
    }
  }

  function queuePricesFetch () {
    lastInterestTime = Date.now()
    // Deathloom fork: a newer download cancels the older one (AbortError); that
    // isn't a problem worth an automatic report
    load().catch((e: unknown) => {
      if ((e as Error)?.name !== 'AbortError') console.warn('[prices]', e)
    })
  }

  // fetch now and keep prices fresh until the returned release is called (on unmount)
  function keepPricesFresh (): () => void {
    holders++
    queuePricesFetch()
    let released = false
    return () => {
      if (released) return
      released = true
      holders--
      lastInterestTime = Date.now()
    }
  }

  function selectedLeagueToUrl (): string {
    const league = leagues.selectedId.value!
    switch (league) {
      case 'Standard': return 'standard'
      case 'Hardcore': return 'hardcore'
      default: {
        let ninjaId = league.replace('Hardcore ', '').toLowerCase()
        if (league.startsWith('Hardcore ')) {
          ninjaId += 'hc'
        }
        return ninjaId
      }
    }
  }

  function findPriceByQuery (query: DbQuery) {
    if (AppConfig().game === 'poe2') {
      return POE2_ITEMS.find(it => it.ns === query.ns && it.name === query.name && (it.variant ?? undefined) === (query.variant ?? undefined)) ?? null
    }
    // NOTE: order of keys is important
    const searchString = JSON.stringify({
      name: query.name,
      variant: query.variant,
      chaos: 0
    }).replace(':0}', ':')

    for (const { ns, url, lines } of PRICES_DB) {
      if (ns !== query.ns) continue

      const startPos = lines.indexOf(searchString)
      if (startPos === -1) continue
      const endPos = lines.indexOf('}', startPos)

      const info: NinjaDenseInfo = JSON.parse(lines.slice(startPos, endPos + 1))

      return {
        ...info,
        type: overviewType(lines),
        url: `https://poe.ninja/poe1/economy/${selectedLeagueToUrl()}/${url}/${denseInfoToDetailsId(info)}`
      }
    }
    return null
  }

  function autoCurrency (value: number | [number, number]): CurrencyValue {
    if (Array.isArray(value)) {
      if (value[1] > (xchgRate.value || 9999)) {
        return { min: chaosToStable(value[0]), max: chaosToStable(value[1]), currency: 'div' }
      }
      return { min: value[0], max: value[1], currency: 'chaos' }
    }
    if (value > ((xchgRate.value || 9999) * 0.94)) {
      if (value < ((xchgRate.value || 9999) * 1.06)) {
        return { min: 1, max: 1, currency: 'div' }
      } else {
        return { min: chaosToStable(value), max: chaosToStable(value), currency: 'div' }
      }
    }
    return { min: value, max: value, currency: 'chaos' }
  }

  function chaosToStable (count: number) {
    return count / (xchgRate.value || 9999)
  }

  onPriceTick(RETRY_INTERVAL_MS, () => { load() })

  // Deathloom fork (PoE2 parity P2): a game switch with the same league name
  // (Standard) must not keep the other game's prices
  watch([leagues.selectedId, () => AppConfig().game], () => {
    xchgRate.value = undefined
    PRICES_DB = []
    POE2_ITEMS = []
    lastUpdateTime = 0
    allCache = null
    dbVersion.value++
    load(true)
  })

  return {
    xchgRate: readonly(xchgRate),
    findPriceByQuery,
    autoCurrency,
    queuePricesFetch,
    keepPricesFresh,
    allItems,
    dbVersion: readonly(dbVersion),
    isLoading: readonly(isLoading),
    // PoE2 keeps its prices in POE2_ITEMS (PRICES_DB stays empty)
    initialLoading: () => isLoading.value && !(AppConfig().game === 'poe2' ? POE2_ITEMS.length : PRICES_DB.length)
  }
})

// a price list section starts with {"type":"<type>"
function overviewType (lines: string): string {
  const start = '{"type":"'.length
  return lines.slice(start, lines.indexOf('"', start))
}

function denseInfoToDetailsId (info: NinjaDenseInfo): string {
  return ((info.variant) ? `${info.name}, ${info.variant}` : info.name)
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9:\- ]/g, '')
    .toLowerCase()
    .replace(/ /g, '-')
}

function splitJsonBlob (jsonBlob: string): PriceDatabase {
  const NINJA_OVERVIEW = '{"type":"'
  const NAMESPACE_MAP: Array<{ ns: string, url: string, type: string }> = [
    { ns: 'ITEM', url: 'currency', type: 'Currency' },
    { ns: 'ITEM', url: 'fragments', type: 'Fragment' },
    { ns: 'ITEM', url: 'delirium-orbs', type: 'DeliriumOrb' },
    { ns: 'ITEM', url: 'scarabs', type: 'Scarab' },
    // Deathloom fork: 3.30 Covens (Threads of Creation replace Scarabs; Viscera)
    { ns: 'ITEM', url: 'threads', type: 'Thread' },
    { ns: 'ITEM', url: 'viscera', type: 'Viscera' },
    { ns: 'ITEM', url: 'artifacts', type: 'Artifact' },
    { ns: 'ITEM', url: 'base-types', type: 'BaseType' },
    { ns: 'ITEM', url: 'fossils', type: 'Fossil' },
    { ns: 'ITEM', url: 'resonators', type: 'Resonator' },
    { ns: 'ITEM', url: 'incubators', type: 'Incubator' },
    { ns: 'ITEM', url: 'oils', type: 'Oil' },
    { ns: 'ITEM', url: 'vials', type: 'Vial' },
    { ns: 'ITEM', url: 'invitations', type: 'Invitation' },
    { ns: 'ITEM', url: 'blighted-maps', type: 'BlightedMap' },
    { ns: 'ITEM', url: 'blight-ravaged-maps', type: 'BlightRavagedMap' },
    { ns: 'ITEM', url: 'essences', type: 'Essence' },
    { ns: 'ITEM', url: 'maps', type: 'Map' },
    { ns: 'ITEM', url: 'tattoos', type: 'Tattoo' },
    { ns: 'ITEM', url: 'omens', type: 'Omen' },
    { ns: 'ITEM', url: 'coffins', type: 'Coffin' },
    { ns: 'ITEM', url: 'allflame-embers', type: 'AllflameEmber' },
    { ns: 'ITEM', url: 'djinn-coins', type: 'DjinnCoin' },
    { ns: 'ITEM', url: 'astrolabes', type: 'Astrolabe' },
    { ns: 'ITEM', url: 'runegrafts', type: 'Runegraft' },
    { ns: 'ITEM', url: 'ducats', type: 'Ducat' },
    { ns: 'ITEM', url: 'enshrouding-crystals', type: 'EnshroudingCrystal' },
    { ns: 'ITEM', url: 'corpses', type: 'Corpse' },
    { ns: 'DIVINATION_CARD', url: 'divination-cards', type: 'DivinationCard' },
    { ns: 'CAPTURED_BEAST', url: 'beasts', type: 'Beast' },
    { ns: 'UNIQUE', url: 'unique-jewels', type: 'UniqueJewel' },
    { ns: 'UNIQUE', url: 'unique-flasks', type: 'UniqueFlask' },
    { ns: 'UNIQUE', url: 'unique-weapons', type: 'UniqueWeapon' },
    { ns: 'UNIQUE', url: 'unique-armours', type: 'UniqueArmour' },
    { ns: 'UNIQUE', url: 'unique-accessories', type: 'UniqueAccessory' },
    { ns: 'UNIQUE', url: 'unique-maps', type: 'UniqueMap' },
    { ns: 'UNIQUE', url: 'unique-relics', type: 'UniqueRelic' },
    { ns: 'UNIQUE', url: 'unique-tinctures', type: 'UniqueTincture' },
    { ns: 'GEM', url: 'skill-gems', type: 'SkillGem' },
    // Deathloom fork: categories poe.ninja added since upstream. Appended after the
    // older ones so price-check lookups (first match per namespace) don't change.
    { ns: 'ITEM', url: 'wombgifts', type: 'Wombgift' },
    { ns: 'ITEM', url: 'scrying-orbs', type: 'ScryingOrb' },
    { ns: 'ITEM', url: 'memories', type: 'Memory' },
    { ns: 'UNIQUE', url: 'shrine-belts', type: 'ShrineBelt' },
    { ns: 'UNIQUE', url: 'forbidden-jewels', type: 'ForbiddenJewel' },
    { ns: 'GEM', url: 'imbued-gems', type: 'ImbuedGem' },
    // own namespaces: listed in Market / atlas value only, never used by price check
    // (their poe.ninja names and variants don't match how items are parsed)
    { ns: 'TEMPLE', url: 'temples', type: 'IncursionTemple' },
    { ns: 'VALDO_MAP', url: 'valdo-maps', type: 'ValdoMap' },
    { ns: 'CLUSTER', url: 'cluster-jewels', type: 'ClusterJewel' },
    { ns: 'FLASK', url: 'flasks', type: 'Flask' }
  ]

  const database: PriceDatabase = []
  let startPos = jsonBlob.indexOf(NINJA_OVERVIEW)
  if (startPos === -1) return []

  while (true) {
    const endPos = jsonBlob.indexOf(NINJA_OVERVIEW, startPos + 1)

    const type = jsonBlob.slice(
      startPos + NINJA_OVERVIEW.length,
      jsonBlob.indexOf('"', startPos + NINJA_OVERVIEW.length)
    )
    const lines = jsonBlob.slice(startPos, (endPos === -1) ? jsonBlob.length : endPos)

    const isSupported = NAMESPACE_MAP.find(entry => entry.type === type)
    if (isSupported) {
      database.push({ ns: isSupported.ns, url: isSupported.url, lines })
    }

    if (endPos === -1) break
    startPos = endPos
  }
  return database
}

export function displayRounding (value: number, fraction: boolean = false): string {
  if (fraction && Math.abs(value) < 1) {
    if (value === 0) return '0'
    const r = `1\u200A/\u200A${displayRounding(1 / value)}`
    return r === '1\u200A/\u200A1' ? '1' : r
  }
  if (Math.abs(value) < 10) {
    return Number(value.toFixed(1)).toString().replace('.', '\u200A.\u200A')
  }
  return Math.round(value).toString()
}
