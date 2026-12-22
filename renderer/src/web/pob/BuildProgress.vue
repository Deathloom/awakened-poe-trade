<template>
  <!-- Deathloom fork (Q17, 27 Nov 2026): build progress in one view. Tree step from
       the levelling planner, gem ticks per character and gear "got it" ticks per
       build, all from Path of Building and your own ticks. No character data is fetched.
       Q18/N1: upgrade finder, every slot by PoB gain per chaos (poe.ninja; rares on click). -->
  <div class="widget-default-style text-gray-200 leading-tight text-sm flex flex-col h-full min-h-0">
    <div class="flex items-center gap-x-2 px-2 py-1 bg-gray-900 rounded-t">
      <span class="text-gray-500 shrink-0"><i class="fas fa-tasks mr-1" />Build progress</span>
      <span class="text-xs text-gray-400 truncate min-w-0" :title="buildTitle">{{ buildTitle }}</span>
      <span v-if="overall != null" class="ml-auto shrink-0 text-xs" :class="overall >= 100 ? 'text-green-400' : 'text-gray-300'"
        title="Tree, gems and gear count the same">{{ overall }}%</span>
      <button class="ui-btn ui-btn-quiet shrink-0" :class="{ 'ml-auto': overall == null }" :disabled="loading" title="Reload gear from Path of Building" aria-label="Reload gear from Path of Building" @click="requestGear">
        <i class="fas fa-sync-alt" :class="{ 'fa-spin': loading }" /></button>
    </div>
    <div v-if="overall != null" class="h-1 bg-gray-800"><div class="h-1 bg-green-600" :style="{ width: overall + '%' }" /></div>

    <div class="p-1 overflow-y-auto min-h-0 flex-1">
      <!-- tree step -->
      <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
        <div class="lg-head flex items-baseline"><i class="fas fa-shoe-prints mr-1 text-gray-500" />
          <span>Tree</span>
          <span v-if="tree" class="ml-2 text-gray-600 normal-case">step {{ tree.step }} of {{ tree.steps }}<template v-if="tree.title"> · {{ tree.title }}</template></span>
          <span v-if="tree" class="ml-auto normal-case" :class="tree.taken >= tree.total ? 'text-green-400' : 'text-gray-300'">{{ tree.taken }} / {{ tree.total }}</span>
        </div>
        <div v-if="!tree" class="text-xs text-gray-500">Waiting for the levelling planner (Path of Building)…</div>
        <template v-else>
          <div v-if="!tree.next.length" class="text-xs text-green-500">All passives of this step should be taken.</div>
          <div v-else class="text-xs"><span class="text-gray-500">Next:</span>
            <span v-for="(n, i) of tree.next" :key="n.id + ':' + i" class="ml-2" :class="nodeClass(n)" :title="[n.name, n.effect ?? n.stats].filter(Boolean).join('\n')">{{ n.name }}</span>
          </div>
          <div v-if="unspent > 0" class="text-xs text-yellow-400">{{ unspent }} point{{ unspent === 1 ? '' : 's' }} to spend at level {{ level }}</div>
        </template>
      </div>

      <!-- gems -->
      <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
        <div class="lg-head flex items-baseline"><i class="fas fa-gem mr-1 text-gray-500" />
          <span>Gems</span>
          <span v-if="charName" class="ml-2 text-gray-600 normal-case">{{ charName }}</span>
          <span v-if="gems" class="ml-auto normal-case" :class="gems.have >= gems.total ? 'text-green-400' : 'text-gray-300'">{{ gems.have }} / {{ gems.total }}</span>
          <button v-if="gems && gems.total" class="ml-2 ui-btn ui-btn-quiet text-xs" @click="allGems = !allGems">{{ allGems ? 'missing only' : 'all' }}</button>
        </div>
        <div v-if="!gems" class="text-xs text-gray-500">Waiting for the levelling planner…</div>
        <template v-else>
          <div v-if="!shownGems.length" class="text-xs" :class="gems.missing.length ? 'text-gray-500' : 'text-green-500'">
            {{ gems.total ? 'Every gem you can use at this level is ticked.' : 'This step has no gems.' }}</div>
          <div v-else class="flex flex-wrap gap-x-2 gap-y-px text-xs">
            <button v-for="g of shownGems" :key="g.name" type="button" class="gem-chip flex items-center gap-1"
              :class="hasGem(g.name) ? 'gem-chip-on' : 'gem-chip-off'" :title="hasGem(g.name) ? 'You have it (click to untick)' : `Click when you have it · needs level ${g.reqLevel}`"
              @click="toggleGem(g.name)">
              <i class="fas text-xs" :class="hasGem(g.name) ? 'fa-check-square text-green-400' : 'fa-square text-gray-600'" />
              <span :class="gemClass(g)">{{ g.name }}</span>
            </button>
          </div>
          <div v-if="!charName" class="lg-sub">No character seen in the game log yet: ticks are kept without a name until it is.</div>
        </template>
      </div>

      <!-- gear -->
      <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
        <div class="lg-head flex items-baseline"><i class="fas fa-shield-alt mr-1 text-gray-500" />
          <span>Gear</span>
          <span v-if="itemSet" class="ml-2 text-gray-600 normal-case">item set "{{ itemSet }}"</span>
          <span v-if="gear" class="ml-auto normal-case" :class="gear.have >= gear.total ? 'text-green-400' : 'text-gray-300'">{{ gear.have }} / {{ gear.total }}</span>
        </div>
        <!-- idea 24: no build = one line and where to get one, not the long error -->
        <div v-if="error && isNoBuild(error)" class="text-xs" :title="error"><div class="text-gray-300 mb-1">No build yet, so there's nothing to track.</div><GetABuild compact /></div>
        <div v-else-if="error" class="text-xs text-gray-400">{{ error }}</div>
        <div v-else-if="!gear" class="text-xs text-gray-500">Loading from Path of Building…</div>
        <div v-else-if="!gear.total" class="text-xs text-gray-500">This build has no items.</div>
        <div v-for="r of gear?.items ?? []" v-else :key="r.item.slot" class="flex items-baseline gap-x-2 py-px">
          <button type="button" class="ui-tick shrink-0" :class="{ on: r.owned }"
            :title="r.owned ? 'You have this (click to undo)' : 'Got it: tick when you have this item or one as good'" @click="toggleOwned(r.item)" />
          <span class="w-20 shrink-0 text-xs text-gray-500 truncate">{{ r.item.label }}</span>
          <span class="truncate min-w-0" :class="r.owned ? 'opacity-50' : ''" :style="{ color: rarityColour(r.item.rarity) }"
            :title="r.item.baseName && r.item.baseName !== (r.item.title || r.item.name) ? r.item.baseName : ''">{{ r.item.title || r.item.name }}</span>
        </div>
      </div>

      <!-- N1 (extends Q18): upgrade finder, one row per slot you haven't ticked, best
           PoB gain per chaos (PoE2: exalted) first. Uniques: poe.ninja; rares: Price on click. -->
      <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
        <div class="lg-head flex items-baseline"><i class="fas fa-arrow-up mr-1 text-gray-500" />
          <span>Upgrade finder</span>
          <span class="ml-2 text-gray-600 normal-case">PoB gain per {{ unit.word }}, every slot</span>
          <button class="ml-auto ui-btn ui-btn-quiet text-xs" :disabled="ranking || !candidates.length"
            :title="`Path of Building compares the build's item for each slot you haven't ticked with your character file (${candidates.length} to check, one at a time)`"
            @click="rank"><i class="fas fa-sort-amount-down mr-1" :class="{ 'fa-spin': ranking }" />{{ ranking ? `${rankDone} / ${candidates.length}` : (found ? 'Check again' : 'Find upgrades') }}</button>
        </div>
        <div v-if="rankError" class="text-xs text-gray-400">{{ rankError }}</div>
        <div v-else-if="!found && !ranking" class="text-xs text-gray-500">
          <template v-if="candidates.length">Find upgrades: Path of Building checks the {{ candidates.length }} slot{{ candidates.length === 1 ? '' : 's' }} you haven't ticked against your character, best gain per {{ unit.word }} first.</template>
          <template v-else-if="gear">Every slot is ticked as got it.</template>
        </div>
        <template v-else-if="found">
          <div v-if="!found.priced.length && !found.unpriced.length" class="text-xs text-gray-500">None of the build's items beats your character's gear.</div>
          <div v-for="(u, i) of found.priced" :key="u.item.slot" class="flex items-center gap-x-2 py-px">
            <span class="w-4 text-right text-xs shrink-0" :class="i === 0 ? 'text-green-400' : 'text-gray-600'" :title="i === 0 ? 'Best gain per ' + unit.word : ''">{{ i + 1 }}</span>
            <span class="w-16 shrink-0 text-xs text-gray-500 truncate">{{ u.item.label }}</span>
            <item-icon :name="gearIconName(u.item)" :ns="u.item.rarity === 'Unique' ? 'UNIQUE' : 'ITEM'" />
            <span class="truncate min-w-0" :style="{ color: rarityColour(u.item.rarity) }" :title="`${u.item.title || u.item.name} · compared in ${u.impact.slot}`">{{ u.item.title || u.item.name }}</span>
            <span v-if="u.impact.dpsPct" class="text-xs shrink-0" :class="u.impact.dpsPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(u.impact.dpsPct) }} DPS</span>
            <span v-if="u.impact.ehpPct" class="text-xs shrink-0" :class="u.impact.ehpPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(u.impact.ehpPct) }} eHP</span>
            <button v-if="u.source === 'trade'" class="ml-auto text-xs text-yellow-200 shrink-0 hover:underline" :title="tradeTitle(u.item)" @click="openRareListings(u.item)">~{{ money(u.chaos) }}</button>
            <span v-else class="ml-auto text-xs text-yellow-200 shrink-0" title="Cheapest listing on poe.ninja">{{ money(u.chaos) }}</span>
            <button class="ui-btn ui-btn-quiet text-xs shrink-0" :title="searchTitle(u.item, false)" :aria-label="searchTitle(u.item, false)" @click="tradeSearch(u.item, false)"><i class="fas fa-search" /></button>
            <button class="ui-btn ui-btn-quiet text-xs shrink-0" :title="searchTitle(u.item, true)" :aria-label="searchTitle(u.item, true)" @click="tradeSearch(u.item, true)"><i class="fas fa-level-up-alt" /></button>
            <button class="ui-btn ui-btn-quiet text-xs shrink-0" :title="`Copy '${u.item.searchText}': press / in game, then Ctrl+V`" :aria-label="`Copy '${u.item.searchText}': press / in game, then Ctrl+V`" @click="copy(u.item.searchText, u.item.slot)">
              <i class="far" :class="copiedKey === u.item.slot ? 'fa-check' : 'fa-copy'" /></button>
          </div>
          <div v-for="u of found.unpriced" :key="u.item.slot" class="flex items-center gap-x-2 py-px">
            <span class="w-4 shrink-0" />
            <span class="w-16 shrink-0 text-xs text-gray-500 truncate">{{ u.item.label }}</span>
            <item-icon :name="gearIconName(u.item)" :ns="u.item.rarity === 'Unique' ? 'UNIQUE' : 'ITEM'" />
            <span class="truncate min-w-0" :style="{ color: rarityColour(u.item.rarity) }" :title="`${u.item.title || u.item.name} · compared in ${u.impact.slot}`">{{ u.item.title || u.item.name }}</span>
            <span v-if="u.impact.dpsPct" class="text-xs shrink-0" :class="u.impact.dpsPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(u.impact.dpsPct) }} DPS</span>
            <span v-if="u.impact.ehpPct" class="text-xs shrink-0" :class="u.impact.ehpPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(u.impact.ehpPct) }} eHP</span>
            <button v-if="u.item.rarity !== 'Unique'" class="ml-auto ui-btn ui-btn-quiet text-xs shrink-0" :disabled="priceBusy.has(u.item.slot)"
              :title="priceErr[u.item.slot] || 'Rares: price depends on the rolls. Price looks up the 10 cheapest similar listings on the trade site (one search, normal rate limit).'"
              @click="priceSlot(u.item)"><i class="fas mr-1" :class="priceBusy.has(u.item.slot) ? 'fa-spinner fa-spin' : 'fa-tag'" />Price</button>
            <span v-else class="ml-auto text-xs text-gray-600 shrink-0" title="No poe.ninja price">–</span>
            <button class="ui-btn ui-btn-quiet text-xs shrink-0" :title="searchTitle(u.item, false)" :aria-label="searchTitle(u.item, false)" @click="tradeSearch(u.item, false)"><i class="fas fa-search" /></button>
            <button class="ui-btn ui-btn-quiet text-xs shrink-0" :title="searchTitle(u.item, true)" :aria-label="searchTitle(u.item, true)" @click="tradeSearch(u.item, true)"><i class="fas fa-level-up-alt" /></button>
          </div>
          <div v-if="tradeErr" class="lg-sub">{{ tradeErr }}</div>
          <div v-for="u of found.unpriced.filter(x => priceErr[x.item.slot])" :key="'e' + u.item.slot" class="lg-sub">{{ u.item.label }}: {{ priceErr[u.item.slot] }}</div>
          <div v-if="found.noGain.length" class="lg-sub" :title="found.noGain.map(u => u.item.label).join(', ')">
            {{ found.noGain.length }} slot{{ found.noGain.length === 1 ? '' : 's' }} where the build's item is no better than yours.</div>
        </template>
        <div v-if="skipped" class="lg-sub">Only the first {{ MAX_SLOT_CHECKS }} slots are checked.</div>
      </div>

      <!-- backlog #19: best mod per slot (PoB gain of each mod the base can roll) -->
      <BestMods :items="items" :reset-key="ownedKey" />

      <!-- P3: PoE2 rune / soul core planner (PoB gain per exalted); PoE2 only -->
      <RunePlanner v-if="poe2" :items="items" :reset-key="ownedKey" />

      <!-- W12: Megalomaniac / Watcher's Eye / Forbidden pair finders. Layout review 22 Dec 2026
           (step 5): in the Orbhoarder window they are Build → Jewels; the panel in game keeps them -->
      <div v-if="IS_DESKTOP" class="px-1 text-xs text-gray-400"><i class="fas fa-gem mr-1 text-gray-500" />Jewel finders and the Timeless jewel explorer are under
        <button class="text-blue-400 hover:underline" @click="openView('build/jewels')">Build → Jewels</button>.</div>
      <JewelFinders v-else />

      <!-- Q21: boss readiness (the build's saved PoB stats vs a rule-of-thumb bar) -->
      <BuildChecks />
      <BossReadiness />

      <div class="px-1 text-xs text-gray-600">
        <template v-if="poe2">Gear ticks are shared with Build → Gear, gems and tree → Gear (got it), gem ticks with its Gems list.</template>
        <template v-else>Gear ticks are shared with Build → Gear, gems and tree → Gear (got it), gem ticks with its Gems list and
          with Your gems under Levelling → Levelling guide.</template>
        The tree step comes from your Path of Building levelling trees: move it with the arrows on Build → Gear, gems and tree → Tree map.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PobBuildInfo, PobGearItem, PobImpactResult, PobPlanGem, PobPlanNode } from '@ipc/types'
import { useMarket } from '../market-history/use-market'
import { cachedRarePrice, priceRare } from '../market-history/rare-price'
import { openTradeLink } from '@/web/desktop/trade-tab'
import { openTradeSearch } from './gear-actions'
import { myCharacterHint } from './use-my-character'
import { useCopyFeedback } from './market'
import { Host } from '@/web/background/IPC'
import BossReadiness from './BossReadiness.vue'
import BuildChecks from './BuildChecks.vue'
import JewelFinders from './JewelFinders.vue'
import { IS_DESKTOP } from '@/web/hud/is-hud'
import { openView } from '../help/help-nav'
import RunePlanner from './RunePlanner.vue'
import BestMods from './BestMods.vue'
import GetABuild from './GetABuild.vue'
import { CHAR_LEVELS_KEY, currentChar, loadCharLevels } from '../companion/char-level'
import { gameKey } from '@/web/game-storage'
import { AppConfig } from '@/web/Config'
import { currentPlan, planStep } from './plan-store'
import {
  GEAR_OWNED_KEY, GEM_TICKS_KEY, gearOwnedKey, gearProgress, gemProgress, overallPercent, parseGearOwned,
  parseGemTicks, saveShared, toggleGearOwned, toggleGemTick, treeProgress,
  cheapestUnique, impactScore, finderCandidates, sortSlotUpgrades, MAX_SLOT_CHECKS, type SlotUpgrade
} from './build-progress'

// Deathloom fork: the rune planner and the help line differ per game
const poe2 = computed(() => AppConfig().game === 'poe2')
const levels = ref(loadCharLevels())
const gemTicks = shallowRef(parseGemTicks(localStorage.getItem(GEM_TICKS_KEY)))
const owned = shallowRef(parseGearOwned(localStorage.getItem(GEAR_OWNED_KEY)))
const onStorage = (e: StorageEvent) => {
  if (e.key === gameKey(CHAR_LEVELS_KEY)) levels.value = loadCharLevels()
  if (e.key === GEM_TICKS_KEY) gemTicks.value = parseGemTicks(localStorage.getItem(GEM_TICKS_KEY))
  if (e.key === GEAR_OWNED_KEY) owned.value = parseGearOwned(localStorage.getItem(GEAR_OWNED_KEY))
}
window.addEventListener('storage', onStorage)

const char = computed(() => currentChar(levels.value))
const charName = computed(() => char.value?.name ?? '')
const level = computed(() => char.value?.level ?? currentPlan.value?.level ?? 1)

// tree: the same step the Next tab and the tree map use (arrows only, no
// automatic tracking: Gerhard 27 Nov 2026)
const tree = computed(() => {
  const p = currentPlan.value
  if (!p) return null
  return treeProgress(p, planStep.value?.pos ?? 0)
})
const unspent = computed(() => {
  const p = currentPlan.value; const t = tree.value
  return p && t ? Math.max(0, Math.min(p.available, t.total) - t.taken) : 0
})

// gems of the current step, ticked per character
const ticked = computed(() => gemTicks.value[charName.value] ?? [])
const gems = computed(() => currentPlan.value ? gemProgress(currentPlan.value.gems, ticked.value, level.value) : null)
const allGems = ref(false)
const shownGems = computed(() => !gems.value ? [] : allGems.value ? gems.value.gems : gems.value.missing)
function hasGem (name: string) { return ticked.value.includes(name) }
function toggleGem (name: string) {
  gemTicks.value = toggleGemTick(gemTicks.value, charName.value, name)
  saveShared(GEM_TICKS_KEY, gemTicks.value)
}

// gear: the active build's item set
const loading = ref(false)
const error = ref<string | null>(null)
const isNoBuild = (e: string) => e.startsWith('No build yet')
const build = shallowRef<PobBuildInfo | null>(null)
const items = shallowRef<PobGearItem[] | null>(null)
const itemSet = ref('')
// request ids apart from the Build panel's (it answers only its own)
let requestId = ((Date.now() & 0x00ffffff) | 0x30000000) | 0
const lsGear = Host.onEvent('MAIN->CLIENT::pob-gear', (e) => {
  if (e.requestId !== requestId) return
  loading.value = false
  if (!e.ok) { error.value = (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, ''); return }
  error.value = null
  build.value = e.build ?? null
  itemSet.value = e.itemSet ?? ''
  items.value = e.items ?? []
})
function requestGear () {
  loading.value = true
  requestId = (requestId + 1) | 0
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-gear', payload: { requestId } })
}
requestGear()
// the build, loadout or character changed in another panel or window
const lsBuilds = Host.onEvent('MAIN->CLIENT::pob-builds', (e) => { if (e.ok) requestGear() })
const ownedKey = computed(() => gearOwnedKey(build.value?.name, itemSet.value))
const gear = computed(() => items.value ? gearProgress(items.value, owned.value[ownedKey.value]) : null)
function toggleOwned (item: PobGearItem) {
  owned.value = toggleGearOwned(owned.value, ownedKey.value, item)
  saveShared(GEAR_OWNED_KEY, owned.value)
}

onUnmounted(() => {
  lsGear.abort()
  lsBuilds.abort()
  window.removeEventListener('storage', onStorage)
})

// ---- N1 (extends Q18): upgrade finder, every slot ----
// icon: uniques by name, other items by their base
function gearIconName (item: PobGearItem) { return item.rarity === 'Unique' ? item.name : (item.baseName || item.name) }
const { ninja, unit, divine, itemPrice, money } = useMarket()
ninja.queuePricesFetch()
const { copiedKey, copy } = useCopyFeedback()
const candidates = computed(() => finderCandidates(gear.value?.items ?? []))
const skipped = computed(() => (gear.value?.items ?? []).filter(r => !r.owned).length > MAX_SLOT_CHECKS)
const ranking = ref(false)
const rankDone = ref(0)
const rankError = ref('')
const checked = shallowRef<Array<SlotUpgrade<PobGearItem>> | null>(null)
const found = computed(() => checked.value ? sortSlotUpgrades(checked.value) : null)
let impactId = ((Date.now() & 0x00ffffff) | 0x38000000) | 0
const waiting = new Map<number, (e: { ok: boolean, error?: string, result?: PobImpactResult }) => void>()
const lsImpact = Host.onEvent('MAIN->CLIENT::pob-impact', (e) => {
  const done = waiting.get(e.requestId)
  if (done) { waiting.delete(e.requestId); done(e) }
})
onUnmounted(() => { lsImpact.abort(); waiting.clear() })
function impactOf (itemText: string) {
  impactId = (impactId + 1) | 0
  const requestId = impactId
  return new Promise<{ ok: boolean, error?: string, result?: PobImpactResult }>((resolve) => {
    waiting.set(requestId, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::pob-impact', payload: { requestId, itemText, myCharacter: myCharacterHint() } })
  })
}
function priceOf (item: PobGearItem): Pick<SlotUpgrade<PobGearItem>, 'chaos' | 'source'> {
  if (item.rarity === 'Unique') {
    const chaos = cheapestUnique(ninja.allItems(), item.searchText)
    return chaos != null ? { chaos, source: 'ninja' } : { chaos: null }
  }
  // a trade estimate from the last 15 minutes (this panel or Market → Shopping)
  const hit = cachedRarePrice(item.text)
  return hit ? { chaos: hit.median, source: 'trade' } : { chaos: null }
}
async function rank () {
  if (ranking.value) return
  ranking.value = true
  rankDone.value = 0
  rankError.value = ''
  checked.value = null
  priceErr.value = {}
  ninja.queuePricesFetch()
  const out: Array<SlotUpgrade<PobGearItem>> = []
  try {
    for (const item of candidates.value) {
      const e = await impactOf(item.text)
      rankDone.value++
      if (!e.ok) {
        // a price check started meanwhile (PoB does one item at a time): skip this one
        if ((e.error ?? '').includes('newer item')) continue
        rankError.value = (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')
        return
      }
      if (!e.result?.equipped) {
        rankError.value = e.result?.equippedError ??
          "Needs your character's file to compare with: Build → Gear, gems and tree → Gems → my character (Path of Building's Import character)."
        return
      }
      out.push({ item, impact: impactScore(e.result.equipped.compares), ...priceOf(item) })
    }
    checked.value = out
  } finally {
    ranking.value = false
  }
}
// rares: one trade search on click, then the row moves into the ranking
const priceBusy = ref(new Set<string>())
const priceErr = ref<Record<string, string>>({})
async function priceSlot (item: PobGearItem) {
  if (priceBusy.value.has(item.slot)) return
  priceBusy.value = new Set([...priceBusy.value, item.slot])
  try {
    const res = await priceRare(item.text, { divine: divine.value, item: itemPrice })
    if (typeof res === 'string') { priceErr.value = { ...priceErr.value, [item.slot]: res }; return }
    priceErr.value = { ...priceErr.value, [item.slot]: '' }
    checked.value = checked.value?.map(u => u.item.slot === item.slot ? { ...u, chaos: res.median, source: 'trade' } : u) ?? null
  } finally {
    const s = new Set(priceBusy.value); s.delete(item.slot); priceBusy.value = s
  }
}
// Gerhard 1 Dec 2026: a trade search per slot built from the build's item (the same
// searches as Build → Gear → Trade / Upgrade; PoE2 on trade2). A name search finds
// nothing useful for rares, so the item's mods go in as minimums.
const tradeErr = ref('')
function searchTitle (item: PobGearItem, anyBase: boolean) {
  if (item.rarity === 'Unique') {
    return anyBase ? "Trade site: this unique with at least the build's rolls" : 'Trade site: this unique (any rolls)'
  }
  return anyBase
    ? "Trade site: any base of this kind with at least the build item's mods"
    : `Trade site: ${item.baseName || 'this base'} with at least the build item's mods`
}
function tradeSearch (item: PobGearItem, anyBase: boolean) {
  tradeErr.value = openTradeSearch(item.text, anyBase) ?? ''
}
function tradeTitle (item: PobGearItem) {
  const p = cachedRarePrice(item.text)
  return p ? `Median of the ${p.used} cheapest similar listings (cheapest ${money(p.low)}; ${p.total} found). Click to open them on the trade site.` : 'Trade estimate'
}
function openRareListings (item: PobGearItem) {
  const p = cachedRarePrice(item.text)
  if (p) openTradeLink(p.url)
}
// a different build or item set: old results no longer fit
watch(ownedKey, () => { checked.value = null; rankError.value = ''; tradeErr.value = '' })
function pct (v: number) { return `${v > 0 ? '+' : ''}${Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1)}%` }

const overall = computed(() => overallPercent([tree.value ? { have: tree.value.taken, total: tree.value.total } : null, gems.value, gear.value]))
const buildTitle = computed(() => {
  const b = build.value
  if (!b) return ''
  return [b.name, b.ascendancy ?? b.className, b.mainSkill].filter(Boolean).join(' · ')
})

function nodeClass (n: PobPlanNode) {
  if (n.type === 'Keystone') return 'text-orange-300'
  if (n.type === 'Notable') return 'text-yellow-200'
  if (n.type === 'Mastery') return 'text-purple-300'
  if (n.type === 'Socket') return 'text-teal-300'
  return 'text-gray-300'
}
// PoB gem colours: 1 = str, 2 = dex, 3 = int
function gemClass (g: PobPlanGem) {
  const c = g.colour === 1 ? 'text-red-300' : g.colour === 2 ? 'text-green-300' : g.colour === 3 ? 'text-blue-300' : 'text-gray-300'
  return g.support ? `${c} opacity-80` : c
}
function rarityColour (rarity: string) {
  switch (rarity) {
    case 'Unique': return '#af6025'
    case 'Rare': return '#ffff77'
    case 'Magic': return '#8888ff'
    default: return '#c8c8c8'
  }
}
</script>
