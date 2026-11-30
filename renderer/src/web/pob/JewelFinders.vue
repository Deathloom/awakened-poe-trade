<template>
  <!-- Deathloom fork (W12, 30 Nov 2026): build-linked jewel finders. Picks come from the
       active build (gems, saved PoB stats, class); trade searches run only on click.
       Idea from guybnd/woke-poe-trade (MIT), written anew. -->
  <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
    <div class="lg-head flex items-baseline flex-wrap gap-x-1"><i class="fas fa-gem mr-1 text-gray-500" />
      <span>Jewel finders</span>
      <span class="ml-auto" />
      <button v-for="t of tabs" :key="t.id" type="button" class="ui-btn ui-btn-quiet text-xs normal-case" :class="tab === t.id ? 'text-yellow-200' : 'text-gray-400'"
        :title="t.title" @click="tab = tab === t.id ? '' : t.id">{{ t.label }}</button>
    </div>
    <div v-if="!tab" class="text-xs text-gray-500">Megalomaniac notables, Watcher's Eye mods and a Forbidden Flame + Flesh pair that suit this build. Pick one above.</div>
    <div v-else-if="!profile" class="text-xs text-gray-500">{{ notesBusy ? 'Reading the build…' : (notesError || 'Save the build in Path of Building first (the finders read its gems and class).') }}</div>
    <div v-else-if="loadError" class="text-xs text-gray-400">{{ loadError }}</div>

    <!-- Megalomaniac -->
    <template v-else-if="tab === 'megalo'">
      <div v-if="!poe2 && suggested.length" class="text-xs text-gray-500 mb-px">Suits {{ tagLine }}:</div>
      <div v-else-if="!poe2" class="text-xs text-gray-500">No cluster notable matched this build's skills; search by name or effect below.</div>
      <div v-for="n of shownNotables" :key="n.name" class="flex items-baseline gap-x-2 py-px text-xs">
        <button type="button" class="ui-tick shrink-0" :class="{ on: picks.has(n.name) }" :disabled="!picks.has(n.name) && picks.size >= MEGALO_SLOTS"
          :title="picks.has(n.name) ? 'Picked (click to drop)' : `Pick (up to ${MEGALO_SLOTS})`" @click="togglePick(n.name)" />
        <span class="shrink-0" :class="picks.has(n.name) ? 'text-yellow-200' : 'text-gray-200'">{{ n.name }}</span>
        <span class="truncate min-w-0 text-gray-500" :title="n.stats.join('\n')">{{ n.stats.join(' · ') }}</span>
      </div>
      <input v-model="filter" class="w-full mt-1 text-xs bg-gray-800 rounded px-1 py-0.5" spellcheck="false" :placeholder="poe2 ? 'Find a notable by name…' : 'Find a cluster notable by name or effect…'">
      <div class="flex items-center gap-x-2 mt-1 text-xs">
        <span class="text-gray-500 truncate min-w-0">{{ picks.size ? [...picks].join(', ') : `Pick 1 to ${MEGALO_SLOTS} notables` }}</span>
        <select v-if="picks.size > 1" v-model.number="need" class="bg-gray-800 rounded px-1 text-xs ml-auto shrink-0" title="Listings must have this many of your picks">
          <option v-for="n of picks.size" :key="n" :value="n">{{ n === picks.size ? 'all' : `any ${n}` }}</option>
        </select>
        <button class="ui-btn text-xs shrink-0" :class="{ 'ml-auto': picks.size <= 1 }" :disabled="!picks.size" title="Megalomaniac with your picks on the trade site (online, cheapest first)" @click="searchMegalo">
          <i class="fas fa-search mr-1" />Trade</button>
      </div>
    </template>

    <!-- Watcher's Eye -->
    <template v-else-if="tab === 'we'">
      <div class="text-xs text-gray-500 mb-px flex">
        <span>{{ auras.length ? `Auras in this build: ${auras.join(', ')}` : 'No Watcher\'s Eye aura in this build.' }}</span>
        <button class="ml-auto ui-btn ui-btn-quiet text-xs" @click="allAuras = !allAuras">{{ allAuras ? 'build auras' : 'all auras' }}</button>
      </div>
      <div v-for="[aura, mods] of weMods" :key="aura" class="mb-1">
        <div class="text-xs text-gray-400">{{ aura }}</div>
        <div v-for="m of mods" :key="m.id" class="flex items-baseline gap-x-2 py-px text-xs">
          <button type="button" class="ui-tick shrink-0" :class="{ on: picks.has(m.id) }" :disabled="!picks.has(m.id) && picks.size >= 3"
            :title="picks.has(m.id) ? 'Picked (click to drop)' : 'Pick (up to 3)'" @click="togglePick(m.id)" />
          <span class="truncate min-w-0" :class="picks.has(m.id) ? 'text-yellow-200' : 'text-gray-300'" :title="m.ref">{{ m.ref }}</span>
        </div>
      </div>
      <div class="flex items-center gap-x-2 mt-1 text-xs">
        <span class="text-gray-500">{{ picks.size ? `${picks.size} picked` : 'Pick 1 to 3 mods' }}</span>
        <select v-if="picks.size > 1" v-model.number="need" class="bg-gray-800 rounded px-1 text-xs ml-auto shrink-0" title="Listings must have this many of your picks">
          <option v-for="n of picks.size" :key="n" :value="n">{{ n === picks.size ? 'all' : `any ${n}` }}</option>
        </select>
        <button class="ui-btn text-xs shrink-0" :class="{ 'ml-auto': picks.size <= 1 }" :disabled="!picks.size" title="Watcher's Eye with your picks on the trade site (online, cheapest first)" @click="searchWe">
          <i class="fas fa-search mr-1" />Trade</button>
      </div>
    </template>

    <!-- Forbidden Flame + Flesh -->
    <template v-else-if="tab === 'forbidden'">
      <div v-if="!forbidden.length" class="text-xs text-gray-500">This build has no class set in Path of Building.</div>
      <div v-for="g of forbidden" :key="g.ascendancy" class="mb-1">
        <div class="text-xs" :class="g.own ? 'text-gray-300' : 'text-gray-500'">{{ g.ascendancy }}{{ g.own ? ' (yours)' : '' }}</div>
        <div class="flex flex-wrap gap-x-2 gap-y-px text-xs">
          <button v-for="n of g.notables" :key="n" type="button" class="hover:underline" :class="pair === n ? 'text-yellow-200' : 'text-gray-300'" @click="pickPair(n)">{{ n }}</button>
          <span v-if="!g.notables.length" class="text-gray-600">all taken</span>
        </div>
      </div>
      <template v-if="pair">
        <div class="flex items-center gap-x-2 mt-1 text-xs">
          <span class="text-yellow-200 truncate min-w-0">{{ pair }}</span>
          <button class="ui-btn ui-btn-quiet text-xs ml-auto shrink-0" title="Forbidden Flame with this notable (online, cheapest first)" @click="searchForbidden('Flame')">Flame</button>
          <button class="ui-btn ui-btn-quiet text-xs shrink-0" title="Forbidden Flesh with this notable (online, cheapest first)" @click="searchForbidden('Flesh')">Flesh</button>
          <button class="ui-btn text-xs shrink-0" :disabled="pairBusy" title="Cheapest Flame and Flesh listing (two trade searches, normal rate limit)" @click="pricePair">
            <i class="fas mr-1" :class="pairBusy ? 'fa-spinner fa-spin' : 'fa-tag'" />Price pair</button>
        </div>
        <div v-if="pairPrice" class="lg-sub">{{ pairPrice }}</div>
      </template>
      <div class="lg-sub">Both jewels need the same notable and your class. Notables this build already has are left out.</div>
    </template>
    <div v-if="actionError" class="lg-sub text-yellow-400">{{ actionError }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { useLeagues } from '@/web/background/Leagues'
import { AppConfig } from '@/web/Config'
import { STAT_BY_REF_V2, STATS_ITERATOR } from '@/assets/data'
import { openTradeLink } from '@/web/desktop/trade-tab'
import { tradeSitePages } from '@/web/desktop/trade-links'
import { tradeSiteUrl } from './gear-actions'
import { loadPoe2Data } from '@/web/price-check/poe2-data'
import { STAT_BY_REF as POE2_STAT_BY_REF } from '@/poe2/assets/data'
import { requestTradeResultList, requestResults } from '@/web/price-check/trade/pathofexile-trade'
import { useMarket } from '../market-history/use-market'
import { loadNotes, notesBusy, notesError, notesState } from './build-notes'
import {
  buildAuras, buildTags, forbiddenChoices, forbiddenRef, rankNotables, splitTradeId, uniqueQuery, watcherMods,
  FORBIDDEN, MEGALO, MEGALO_SLOTS, WATCHERS_EYE, WE_AURAS, type FinderStat, type ForbiddenData, type StatPick
} from './jewel-finders'

type Tab = '' | 'megalo' | 'we' | 'forbidden'
const poe2 = computed(() => AppConfig().game === 'poe2')
const tabs = computed(() => poe2.value
  ? [{ id: 'megalo' as const, label: 'Megalomaniac', title: 'Diamond notables (PoE2 has no Watcher\'s Eye or Forbidden jewels)' }]
  : [
      { id: 'megalo' as const, label: 'Megalomaniac', title: 'Cluster notables that suit your main skill' },
      { id: 'we' as const, label: "Watcher's Eye", title: 'Mods for the auras this build runs' },
      { id: 'forbidden' as const, label: 'Forbidden pair', title: 'Forbidden Flame + Flesh with an ascendancy notable of your class' }
    ])
const tab = ref<Tab>('')
const picks = ref(new Set<string>())
const need = ref(1)
const actionError = ref('')

if (!notesState.value) loadNotes()
const lsBuilds = Host.onEvent('MAIN->CLIENT::pob-builds', (e) => { if (e.ok) loadNotes() })
onUnmounted(() => { lsBuilds.abort() })
const profile = computed(() => notesState.value?.profile ?? null)

// PoE1 data (cluster notable effects, Forbidden notables per class), loaded on first use
interface FinderData { cluster: Record<string, string[]>, forbidden: ForbiddenData }
const data = shallowRef<FinderData | null>(null)
// PoE2 notables a Megalomaniac can allocate: name -> trade option
const poe2Notables = shallowRef<Array<{ name: string, option: number }> | null>(null)
const loadError = ref('')
watch([tab, poe2], async ([t, p2]) => {
  picks.value = new Set(); need.value = 1; actionError.value = ''; filter.value = ''
  if (!t) return
  loadError.value = ''
  try {
    if (p2) {
      if (poe2Notables.value) return
      await loadPoe2Data()
      const s = POE2_STAT_BY_REF('Allocates #')
      poe2Notables.value = (s?.matchers ?? []).filter(m => m.value != null && !m.negate)
        .map(m => ({ name: m.string.replace(/^Allocates /, ''), option: m.value! }))
        .sort((a, b) => a.name.localeCompare(b.name))
    } else if (!data.value && t !== 'we') {
      data.value = (await import('./jewel-finders-data.json')).default as FinderData
    }
  } catch {
    loadError.value = "The jewel data didn't load. Try again in a minute."
  }
})

function togglePick (key: string) {
  const s = new Set(picks.value)
  if (s.has(key)) s.delete(key); else s.add(key)
  picks.value = s
  need.value = s.size
  actionError.value = ''
}

function league (): string | null {
  const l = useLeagues().selectedId.value
  if (!l) actionError.value = 'Pick a league first (price check window title).'
  return l ?? null
}
function openSearch (query: unknown) {
  const l = league()
  if (!l) return
  openTradeLink(poe2.value
    ? `${tradeSitePages('poe2', l).search}?q=${encodeURIComponent(JSON.stringify(query))}`
    : tradeSiteUrl(query, l))
}

// the explicit trade stat for this exact line (PoE1 data)
function poe1Stat (ref: string): StatPick | null {
  const found = STAT_BY_REF_V2(ref)
  const stat = found && 'stats' in found ? found.stats.find(s => s.ref === ref) : found
  const id = stat?.trade.ids.explicit?.[0]
  return id ? splitTradeId(id) : null
}

// ---- Megalomaniac ----
const tags = computed(() => profile.value ? buildTags(profile.value) : null)
const tagLine = computed(() => tags.value ? [...tags.value.main].concat([...tags.value.all].filter(t => !tags.value!.main.has(t))).slice(0, 6).join(', ') : '')
const suggested = computed(() => data.value && tags.value ? rankNotables(data.value.cluster, tags.value, 12) : [])
const filter = ref('')
const shownNotables = computed(() => {
  const f = filter.value.trim().toLowerCase()
  const picked = [...picks.value]
  if (poe2.value) {
    const all = poe2Notables.value ?? []
    const rows = f.length >= 2 ? all.filter(n => n.name.toLowerCase().includes(f)).slice(0, 25) : []
    return [...picked.filter(p => !rows.some(r => r.name === p)).map(name => ({ name, stats: [] as string[] })), ...rows.map(r => ({ name: r.name, stats: [] as string[] }))]
  }
  const pool = data.value?.cluster ?? {}
  const rows = f.length >= 2
    ? Object.entries(pool).filter(([n, s]) => n.toLowerCase().includes(f) || s.some(l => l.toLowerCase().includes(f))).slice(0, 25).map(([name, stats]) => ({ name, stats }))
    : suggested.value
  return [...picked.filter(p => !rows.some(r => r.name === p)).map(name => ({ name, stats: pool[name] ?? [] })), ...rows]
})
function searchMegalo () {
  actionError.value = ''
  const ps: StatPick[] = []
  for (const name of picks.value) {
    if (poe2.value) {
      const n = poe2Notables.value?.find(x => x.name === name)
      if (n) ps.push({ id: 'explicit.stat_2954116742', option: n.option })
    } else {
      const s = poe1Stat(`1 Added Passive Skill is ${name}`)
      if (s) ps.push(s)
    }
  }
  if (!ps.length) { actionError.value = 'No trade stat found for these notables.'; return }
  const base = poe2.value ? MEGALO.poe2 : MEGALO.poe1
  openSearch(uniqueQuery(base.name, base.type, ps, Math.min(need.value, ps.length)))
}

// ---- Watcher's Eye ----
const allAuras = ref(false)
const auras = computed(() => profile.value ? buildAuras(profile.value.gems) : [])
const weMods = computed(() => {
  if (tab.value !== 'we' || poe2.value) return new Map<string, FinderStat[]>()
  const list: FinderStat[] = []
  for (const s of STATS_ITERATOR('while affected by')) {
    const id = s.trade.ids.explicit?.[0]
    if (id) list.push({ ref: s.ref, id })
  }
  return watcherMods(list, allAuras.value || !auras.value.length ? [...WE_AURAS] : auras.value)
})
function searchWe () {
  actionError.value = ''
  const ps = [...picks.value].map(id => splitTradeId(id))
  openSearch(uniqueQuery(WATCHERS_EYE.name, WATCHERS_EYE.type, ps, Math.min(need.value, ps.length)))
}

// ---- Forbidden Flame + Flesh ----
const forbidden = computed(() => {
  const p = profile.value
  if (!p || !data.value) return []
  const have = new Set(p.treeNodes ?? [])
  return forbiddenChoices(data.value.forbidden, p.className, p.ascendancy, (name) => {
    const s = poe1Stat(forbiddenRef(name, 'Flame'))
    return s?.option != null && have.has(s.option)
  })
})
const pair = ref('')
const pairBusy = ref(false)
const pairPrice = ref('')
function pickPair (n: string) { pair.value = n; pairPrice.value = ''; actionError.value = '' }
function forbiddenQuery (jewel: 'Flame' | 'Flesh') {
  const s = poe1Stat(forbiddenRef(pair.value, jewel))
  if (!s) { actionError.value = `No trade stat found for ${pair.value}.`; return null }
  return uniqueQuery(FORBIDDEN[jewel].name, FORBIDDEN[jewel].type, [s])
}
function searchForbidden (jewel: 'Flame' | 'Flesh') {
  actionError.value = ''
  const q = forbiddenQuery(jewel)
  if (q) openSearch(q)
}
const { divine, money, ninja } = useMarket()
async function pricePair () {
  actionError.value = ''
  const l = league()
  const qs = [forbiddenQuery('Flame'), forbiddenQuery('Flesh')]
  if (!l || !qs[0] || !qs[1]) return
  pairBusy.value = true
  pairPrice.value = ''
  try {
    ninja.queuePricesFetch()
    const parts: string[] = []
    let total = 0
    let known = true
    for (const [i, jewel] of (['Flame', 'Flesh'] as const).entries()) {
      const search = await requestTradeResultList(qs[i] as Parameters<typeof requestTradeResultList>[0], l)
      if (!search.result.length) { parts.push(`${jewel}: none listed`); known = false; continue }
      const [first] = await requestResults(search.id, search.result.slice(0, 1), { accountName: AppConfig().accountName })
      parts.push(`${jewel} from ${first.priceAmount} ${first.priceCurrency} (${search.total} listed)`)
      const rate = first.priceCurrency === 'chaos' ? 1 : first.priceCurrency === 'divine' ? divine.value : undefined
      if (rate) total += first.priceAmount * rate; else known = false
    }
    pairPrice.value = parts.join(' · ') + (known ? ` · pair ≈ ${money(total)}` : '')
  } catch (e) {
    actionError.value = `Trade site: ${(e as Error).message}`
  } finally {
    pairBusy.value = false
  }
}
</script>
