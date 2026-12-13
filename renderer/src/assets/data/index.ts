import fnv1a from '@sindresorhus/fnv1a'
import { shallowRef } from 'vue'
import type { BaseType, DropEntry, Stat, StatOrGroup, StatMatcher, TranslationDict } from './interfaces'

export * from './interfaces'

// Deathloom fork (review item 8, memory per window): the PoE1 item and stat data
// (items + stats ndjson and their indexes, item-drop.json: ~4.4 MB in English,
// more in other languages) is loaded per window only where it's needed (see
// main.ts and poe1-data-policy.ts); the client strings are small and always
// loaded. Anything that needs the item/stat data and can wait awaits
// ensurePoe1Data(). Before the data is in, the lookups below return nothing,
// start the load and are reactive: a computed that called one runs again once
// the data is in.
let dataLang = 'en'
let itemData: Promise<void> | undefined
let itemDataToken = 0
let itemDataReady = false
const itemDataVersion = shallowRef(0)

function touchItemData () {
  if (itemDataVersion.value < 0) return // reactive dependency
  if (!itemData) ensurePoe1Data().catch(console.error)
}

export let ITEM_DROP: DropEntry[] = []
export let CLIENT_STRINGS: TranslationDict
export let CLIENT_STRINGS_REF: TranslationDict

export let ITEM_BY_TRANSLATED: (ns: BaseType['namespace'], name: string) => BaseType[] | undefined = () => { touchItemData(); return undefined }
export let ITEM_BY_REF: (ns: BaseType['namespace'], name: string) => BaseType[] | undefined = () => { touchItemData(); return undefined }
export let ITEMS_ITERATOR: (includes: string, andIncludes?: string[]) => Generator<BaseType> = function * () { touchItemData() }

export let ALTQ_GEM_NAMES: () => Generator<string> = function * () { touchItemData() }
export let REPLICA_UNIQUE_NAMES: () => Generator<string> = function * () { touchItemData() }

export let STAT_BY_MATCH_STR: (name: string) => { matcher: StatMatcher, stat: Stat } | undefined = () => { touchItemData(); return undefined }
export let STAT_BY_MATCH_STR_V2: (name: string) => StatOrGroup | undefined = () => { touchItemData(); return undefined }
export let STAT_BY_REF_V2: (name: string) => StatOrGroup | undefined = () => { touchItemData(); return undefined }
export let STATS_ITERATOR: (includes: string, andIncludes?: string[]) => Generator<Stat> = function * () { touchItemData() }

function dataBinarySearch (data: Uint32Array, value: number, rowOffset: number, rowSize: number) {
  let left = 0
  let right = (data.length / rowSize) - 1
  while (left <= right) {
    const mid = Math.floor((left + right) / 2)
    const midValue = data[(mid * rowSize) + rowOffset]
    if (midValue < value) {
      left = mid + 1
    } else if (midValue > value) {
      right = mid - 1
    } else {
      return mid
    }
  }
  return -1
}

function ndjsonFindLines<T> (ndjson: string) {
  // it's preferable that passed `searchString` has good entropy
  return function * (searchString: string, andIncludes: string[] = []): Generator<T> {
    let start = 0
    while (start !== ndjson.length) {
      const matchPos = ndjson.indexOf(searchString, start)
      if (matchPos === -1) break
      // works for first line too (-1 + 1 = 0)
      start = ndjson.lastIndexOf('\n', matchPos) + 1
      const end = ndjson.indexOf('\n', matchPos)
      const jsonLine = ndjson.slice(start, end)
      if (andIncludes.every(str => jsonLine.includes(str))) {
        yield JSON.parse(jsonLine) as T
      }
      start = end + 1
    }
  }
}

function itemNamesFromLines (items: Generator<BaseType>) {
  let cached = ''
  return function * (): Generator<string> {
    if (!cached.length) {
      for (const item of items) {
        cached += (item.name + '\n')
      }
    }

    let start = 0
    while (start !== cached.length) {
      const end = cached.indexOf('\n', start)
      yield cached.slice(start, end)
      start = end + 1
    }
  }
}

async function fetchText (path: string): Promise<string> {
  return await (await fetch(`${import.meta.env.BASE_URL}data/${path}`)).text()
}
async function fetchIndex (path: string): Promise<Uint32Array> {
  return new Uint32Array(await (await fetch(`${import.meta.env.BASE_URL}data/${path}`)).arrayBuffer())
}

// the files are fetched together (review item 8); `isCurrent` is false when the
// language changed while they loaded (the newer load sets the lookups)
async function loadItems (language: string, isCurrent: () => boolean) {
  const [ndjson, indexNames, indexRefNames] = await Promise.all([
    fetchText(`${language}/items.ndjson`),
    fetchIndex(`${language}/items-name.index.bin`),
    fetchIndex(`${language}/items-ref.index.bin`)
  ])
  if (!isCurrent()) return
  const INDEX_WIDTH = 2

  function commonFind (index: Uint32Array, prop: 'name' | 'refName') {
    return function (ns: BaseType['namespace'], name: string): BaseType[] | undefined {
      let start = dataBinarySearch(index, Number(fnv1a(`${ns}::${name}`, { size: 32 })), 0, INDEX_WIDTH)
      if (start === -1) return undefined
      start = index[start * INDEX_WIDTH + 1]
      const out: BaseType[] = []
      while (start !== ndjson.length) {
        const end = ndjson.indexOf('\n', start)
        const record = JSON.parse(ndjson.slice(start, end)) as BaseType
        if (record.namespace === ns && record[prop] === name) {
          out.push(record)
          if (!record.disc && !record.unique) break
        } else { break }
        start = end + 1
      }
      return out
    }
  }

  ITEM_BY_TRANSLATED = commonFind(indexNames, 'name')
  ITEM_BY_REF = commonFind(indexRefNames, 'refName')
  ITEMS_ITERATOR = ndjsonFindLines<BaseType>(ndjson)
  ALTQ_GEM_NAMES = itemNamesFromLines(ITEMS_ITERATOR('altQuality":["Anomalous'))
  REPLICA_UNIQUE_NAMES = itemNamesFromLines(ITEMS_ITERATOR('refName":"Replica'))
}

async function loadStats (language: string, isCurrent: () => boolean) {
  const [ndjson, indexRef, indexMatcher] = await Promise.all([
    fetchText(`${language}/stats.ndjson`),
    fetchIndex(`${language}/stats-ref.index.bin`),
    fetchIndex(`${language}/stats-matcher.index.bin`)
  ])
  if (!isCurrent()) return
  const INDEX_WIDTH = 2

  STAT_BY_REF_V2 = function (ref: string) {
    let start = dataBinarySearch(indexRef, Number(fnv1a(ref, { size: 32 })), 0, INDEX_WIDTH)
    if (start === -1) return undefined
    start = indexRef[start * INDEX_WIDTH + 1]
    const end = ndjson.indexOf('\n', start)
    return JSON.parse(ndjson.slice(start, end))
  }

  STAT_BY_MATCH_STR_V2 = function (matchStr: string) {
    let start = dataBinarySearch(indexMatcher, Number(fnv1a(matchStr, { size: 32 })), 0, INDEX_WIDTH)
    if (start === -1) return undefined
    start = indexMatcher[start * INDEX_WIDTH + 1]
    const end = ndjson.indexOf('\n', start)
    const statOrGroup = JSON.parse(ndjson.slice(start, end)) as StatOrGroup
    const stats = ('stats' in statOrGroup) ? statOrGroup.stats : [statOrGroup]
    if (!stats.some(stat =>
      stat.matchers.some(m => m.string === matchStr || m.advanced === matchStr))
    ) {
      // console.log('fnv1a32 collision')
      return undefined
    }
    return statOrGroup
  }

  STAT_BY_MATCH_STR = function (matchStr: string) {
    const statOrGroup = STAT_BY_MATCH_STR_V2(matchStr)
    if (!statOrGroup) return undefined

    let stat: Stat
    if ('stats' in statOrGroup) {
      const stats = statOrGroup.stats.filter(stat =>
        stat.matchers.some(m => m.string === matchStr || m.advanced === matchStr))
      if (stats.length !== 1) return undefined
      stat = stats[0]
    } else {
      stat = statOrGroup
    }
    const matcher = stat.matchers.find(m =>
      m.string === matchStr || m.advanced === matchStr)!
    return { stat, matcher }
  }

  const _STATS_ITERATOR = ndjsonFindLines<StatOrGroup>(ndjson)

  STATS_ITERATOR = function * (includes, andIncludes) {
    for (const statOrGroup of _STATS_ITERATOR(includes, andIncludes)) {
      if ('stats' in statOrGroup) {
        for (const stat of statOrGroup.stats) {
          yield stat
        }
      } else {
        yield statOrGroup
      }
    }
  }
}

export function pseudoStatByRef (ref: string): Stat | undefined {
  const statOrGroup = STAT_BY_REF_V2(ref)
  if (statOrGroup != null && 'stats' in statOrGroup) {
    return statOrGroup.stats.find(stat =>
      stat.ref === ref &&
      'pseudo' in stat.trade.ids)
  }
  return statOrGroup
}

// assertion, to avoid regressions in stats.ndjson
const DELAYED_STAT_VALIDATION = new Set<string>()
// type StatCheck =
//   | 'ref-match' // text will be used for comparison with other stat refs
//   | 'pseudo-find' // text will only be used in `pseudoStatByRef`
export function stat (text: string) {
  DELAYED_STAT_VALIDATION.add(text)
  // review item 8: modules loaded after the data are checked right away
  if (itemDataReady) validateStats()
  return text
}

function validateStats () {
  // each text is checked once (a failed check doesn't fail the next load too)
  const texts = [...DELAYED_STAT_VALIDATION]
  DELAYED_STAT_VALIDATION.clear()
  for (const text of texts) {
    const statOrGroup = STAT_BY_REF_V2(text)
    if (!statOrGroup) {
      throw new Error(`Cannot find stat: ${text}`)
    }
    if (
      'stats' in statOrGroup &&
      // other languages are allowed to have unrelated stats grouped with our `ref`
      dataLang === 'en' &&
      statOrGroup.stats.some(stat => stat.ref !== text)
    ) {
      // TODO implement `StatCheck` if this causes error later.
      // This check cannot be delegated to ndjson creation time because only
      // a subset of groups need to adhere to it (that are seen in `stat()`).
      throw new Error(`Some stats have different ref text: ${text}`)
    }
  }
}

async function loadItemData (lang: string) {
  const token = ++itemDataToken
  const isCurrent = () => token === itemDataToken
  let drop: DropEntry[]
  try {
    [drop] = await Promise.all([
      fetch(`${import.meta.env.BASE_URL}data/item-drop.json`).then(async r => await r.json() as DropEntry[]),
      loadItems(lang, isCurrent),
      loadStats(lang, isCurrent)
    ])
  } catch (err) {
    // a failed download is not kept: the next use tries again
    if (isCurrent()) itemData = undefined
    throw err
  }
  // the language changed meanwhile: done when the newer load is
  if (!isCurrent()) { await itemData; return }
  ITEM_DROP = drop
  itemDataReady = true
  itemDataVersion.value++
  validateStats()
}

// The PoE1 item and stat data, loaded once per window (and again after a
// language change). Resolves at once when it's already in.
export function ensurePoe1Data (): Promise<void> {
  itemData ??= loadItemData(dataLang)
  return itemData
}

export function poe1DataReady (): boolean {
  return itemDataReady
}

// Runs `fn` now when the PoE1 data is in, else once it is (event handlers that
// parse an item: the first one after a switch from PoE2 waits for the load).
export function withPoe1Data (fn: () => void): void {
  if (itemDataReady) fn()
  else ensurePoe1Data().then(fn, console.error)
}

// `items`: load the item and stat data now (else on first use, see above)
export async function init (lang: string, opts: { items: boolean } = { items: true }) {
  dataLang = lang
  const [ref] = await Promise.all([
    import(/* @vite-ignore */`${import.meta.env.BASE_URL}data/en/client_strings.js`),
    loadClientStrings(lang),
    opts.items ? ensurePoe1Data() : undefined
  ])
  CLIENT_STRINGS_REF = ref.default
}

async function loadClientStrings (lang: string) {
  CLIENT_STRINGS = (await import(/* @vite-ignore */`${import.meta.env.BASE_URL}data/${lang}/client_strings.js`)).default
}

export async function loadForLang (lang: string) {
  dataLang = lang
  await loadClientStrings(lang)
  // the item data follows only where it was loaded (or loading); else it loads
  // in the new language on first use
  if (itemData) {
    itemData = loadItemData(lang)
    await itemData
  }
}
