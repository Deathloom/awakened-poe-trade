<template>
  <!-- Deathloom fork (P3, 3 Dec 2026): PoE2 rune / soul core planner. Path of Building
       checks each socketed item of the build: what its augments are worth and which
       augment poe.ninja prices would add the most in the weakest socket, per exalted. -->
  <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
    <div class="lg-head flex items-baseline"><i class="fas fa-circle-notch mr-1 text-gray-500" />
      <span>Rune planner</span><GameTag game="poe2" only class="ml-1" />
      <span v-if="poe2" class="ml-2 text-gray-600 normal-case">PoB gain per {{ unit.word }}, socketed gear</span>
      <button v-if="poe2" class="ml-auto ui-btn ui-btn-quiet text-xs" :disabled="busy || !slots.length || !candidates.length"
        :title="`Path of Building checks the ${slots.length} socketed item${slots.length === 1 ? '' : 's'} of the build against ${candidates.length} runes, soul cores and idols poe.ninja prices (one slot at a time, can take a minute)`"
        @click="plan"><i class="fas fa-sort-amount-down mr-1" :class="{ 'fa-spin': busy }" />{{ busy ? `${done} / ${slots.length}` : (plans ? 'Check again' : 'Plan runes') }}</button>
    </div>
    <div v-if="!poe2" class="text-xs text-gray-500">Runes and soul cores are PoE2 only. In PoE1 runegrafts go on the passive tree (Path of Building's Tree tab).</div>
    <div v-else-if="error" class="text-xs text-gray-400">{{ error }}</div>
    <div v-else-if="!items" class="text-xs text-gray-500">Loading from Path of Building…</div>
    <div v-else-if="!slots.length" class="text-xs text-gray-500">None of the build's items has rune sockets.</div>
    <div v-else-if="!candidates.length" class="text-xs text-gray-500">Waiting for poe.ninja rune and soul core prices…</div>
    <div v-else-if="!plans && !busy" class="text-xs text-gray-500">
      Plan runes: for each of the {{ slots.length }} socketed item{{ slots.length === 1 ? '' : 's' }}, Path of Building tries every rune, soul core and idol that fits in its weakest socket. Best gain per {{ unit.word }} first.
    </div>
    <template v-if="poe2 && plans">
      <template v-if="buys.length">
        <div class="text-xs text-gray-500 mt-px">Best buys</div>
        <div v-for="(b, i) of buys" :key="b.plan.item.slot" class="flex items-baseline gap-x-2 py-px">
          <span class="w-4 text-right text-xs shrink-0" :class="i === 0 ? 'text-green-400' : 'text-gray-600'">{{ i + 1 }}</span>
          <span class="w-16 shrink-0 text-xs text-gray-500 truncate">{{ b.plan.item.label }}</span>
          <span class="truncate min-w-0 text-gray-200" :title="swapTitle(b.plan, b.option)">{{ b.option.name }}</span>
          <span v-if="b.option.impact.dpsPct" class="text-xs shrink-0" :class="b.option.impact.dpsPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(b.option.impact.dpsPct) }} DPS</span>
          <span v-if="b.option.impact.ehpPct" class="text-xs shrink-0" :class="b.option.impact.ehpPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(b.option.impact.ehpPct) }} eHP</span>
          <span class="ml-auto text-xs text-yellow-200 shrink-0" title="poe.ninja price">{{ money(b.option.price) }}</span>
          <button class="ui-btn ui-btn-quiet text-xs shrink-0" :title="`Copy '${b.option.name}': press / in game, then Ctrl+V`" :aria-label="`Copy '${b.option.name}': press / in game, then Ctrl+V`" @click="copy(b.option.name, 'b' + b.plan.item.slot)">
            <i class="far" :class="copiedKey === 'b' + b.plan.item.slot ? 'fa-check' : 'fa-copy'" /></button>
        </div>
      </template>
      <div v-else class="text-xs text-gray-500">No priced rune, soul core or idol beats what the build has in its sockets.</div>
      <button class="ui-btn ui-btn-quiet text-xs mt-px" @click="details = !details">{{ details ? 'Hide' : 'Show' }} every slot</button>
      <template v-if="details">
        <div v-for="p of plans" :key="p.item.slot" class="mt-1">
          <div class="flex items-baseline gap-x-2 text-xs">
            <span class="w-16 shrink-0 text-gray-500 truncate">{{ p.item.label }}</span>
            <span class="truncate min-w-0 text-gray-400">{{ p.item.title || p.item.name }}</span>
          </div>
          <div class="flex flex-wrap gap-x-3 text-xs pl-2">
            <span v-for="(w, i) of p.worths" :key="i" :class="i + 1 === p.socket ? 'text-yellow-200' : 'text-gray-400'"
              :title="i + 1 === p.socket ? 'Options were tried in this socket (empty or worth least)' : ''">
              {{ i + 1 }}: {{ w.rune === 'None' ? 'empty' : w.rune }}<template v-if="w.rune !== 'None'"> ({{ score(w.worth) }})</template>
            </span>
          </div>
          <div v-if="!p.options.length" class="text-xs text-gray-600 pl-2">Nothing priced does better in socket {{ p.socket }}.</div>
          <div v-for="o of p.options.slice(0, 3)" :key="o.name" class="flex items-baseline gap-x-2 text-xs pl-2">
            <span class="truncate min-w-0 text-gray-200" :title="swapTitle(p, o)">{{ o.name }}</span>
            <span v-if="o.impact.dpsPct" :class="o.impact.dpsPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(o.impact.dpsPct) }} DPS</span>
            <span v-if="o.impact.ehpPct" :class="o.impact.ehpPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(o.impact.ehpPct) }} eHP</span>
            <span class="ml-auto text-yellow-200 shrink-0">{{ money(o.price) }}</span>
          </div>
          <div v-if="strongest(p) && strongest(p) !== p.options[0]" class="text-xs text-gray-500 pl-2">
            Biggest gain: {{ strongest(p)!.name }} ({{ score(strongest(p)!.impact.score) }}, {{ money(strongest(p)!.price) }})</div>
        </div>
      </template>
      <div v-for="e of slotErrors" :key="e" class="lg-sub">{{ e }}</div>
      <div class="lg-sub">Each option replaces one rune in the build's item (PoB's own rules: item type, one soul core of a kind). Prices from poe.ninja.</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import GameTag from '../ui/GameTag.vue'
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PobGearItem, PobRunesReply } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { useMarket } from '../market-history/use-market'
import { useCopyFeedback } from './market'
import {
  bestBuys, rankRuneOptions, runeCandidates, socketedItems, socketWorths, strongestOption, weakestSocket,
  type RuneOption, type SlotRunePlan
} from './rune-planner'

const props = defineProps<{ items: PobGearItem[] | null, resetKey: string }>()

const { ninja, all, unit, poe2, money } = useMarket()
ninja.queuePricesFetch()
const { copiedKey, copy } = useCopyFeedback()

const slots = computed(() => socketedItems(props.items ?? []))
const candidates = computed(() => poe2.value ? runeCandidates(all.value) : [])

const busy = ref(false)
const done = ref(0)
const error = ref('')
const slotErrors = ref<string[]>([])
const plans = shallowRef<SlotRunePlan[] | null>(null)
const details = ref(false)
const buys = computed(() => plans.value ? bestBuys(plans.value) : [])

let reqId = ((Date.now() & 0x00ffffff) | 0x3c000000) | 0
const waiting = new Map<number, (e: { ok: boolean, error?: string, result?: PobRunesReply }) => void>()
const ls = Host.onEvent('MAIN->CLIENT::pob-runes', (e) => {
  const cb = waiting.get(e.requestId)
  if (cb) { waiting.delete(e.requestId); cb(e) }
})
onUnmounted(() => { ls.abort(); waiting.clear() })
function ask (slot: string, socket?: number, names?: string[]) {
  reqId = (reqId + 1) | 0
  const requestId = reqId
  return new Promise<{ ok: boolean, error?: string, result?: PobRunesReply }>((resolve) => {
    waiting.set(requestId, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::pob-runes', payload: { requestId, slot, socket, names } })
  })
}
const clean = (msg?: string) => (msg ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')

async function plan () {
  if (busy.value) return
  busy.value = true
  done.value = 0
  error.value = ''
  slotErrors.value = []
  const prices = new Map(candidates.value.map(c => [c.name, c.price]))
  const names = candidates.value.map(c => c.name)
  const out: SlotRunePlan[] = []
  try {
    for (const item of slots.value) {
      const cur = await ask(item.slot)
      if (!cur.ok || !cur.result) {
        // an older Path of Building copy: one message for the whole panel
        if (/older than this feature/.test(cur.error ?? '')) { error.value = clean(cur.error); return }
        slotErrors.value = [...slotErrors.value, `${item.label}: ${clean(cur.error)}`]
        done.value++
        continue
      }
      const worths = socketWorths(cur.result.runes, cur.result.current)
      const socket = weakestSocket(worths)
      const opt = await ask(item.slot, socket, names)
      done.value++
      if (!opt.ok || !opt.result) {
        slotErrors.value = [...slotErrors.value, `${item.label}: ${clean(opt.error)}`]
        continue
      }
      out.push({ item, worths, socket, options: rankRuneOptions(opt.result.options, prices) })
    }
    plans.value = out
  } finally {
    busy.value = false
  }
}

// a different build or item set: old results no longer fit
watch(() => props.resetKey, () => { plans.value = null; error.value = ''; slotErrors.value = [] })

function strongest (p: SlotRunePlan) { return strongestOption(p.options) }
function pct (v: number) { return `${v > 0 ? '+' : ''}${Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1)}%` }
function score (v: number) { return `${v >= 0 ? '+' : ''}${v.toFixed(1)} score` }
function swapTitle (p: SlotRunePlan, o: RuneOption) {
  const was = p.worths[p.socket - 1]?.rune
  return `${p.item.label}, socket ${p.socket}: ${was && was !== 'None' ? `${was} → ` : ''}${o.name}\n` +
    `${score(o.impact.score)} (DPS % + half the eHP %) · ${(o.perHundred).toFixed(1)} per 100 ${unit.value.word}`
}
</script>
