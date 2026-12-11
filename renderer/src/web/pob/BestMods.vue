<template>
  <!-- Deathloom fork (backlog #19): best mod per slot. Path of Building adds each mod the
       base can roll (top tier for the item level) to the build's item, one at a time,
       and says what that mod is worth to the build. Only on click. -->
  <div class="rounded px-2 py-1.5 mb-2 bg-gray-900">
    <div class="lg-head flex items-baseline gap-x-2"><i class="fas fa-list-ol mr-1 text-gray-500" />
      <span>Best mods per slot</span>
      <span class="text-gray-600 normal-case">PoB gain of each mod</span>
    </div>
    <div v-if="!items" class="text-xs text-gray-500">Loading from Path of Building…</div>
    <div v-else-if="!slots.length" class="text-xs text-gray-500">The build has no rare or magic gear to check.</div>
    <template v-else>
      <div class="flex items-center gap-x-2 text-xs">
        <select v-model="slot" class="rounded bg-gray-800 px-1 min-w-0 max-w-[14rem]" :disabled="busy">
          <option v-for="s of slots" :key="s.slot" :value="s.slot">{{ s.label }}: {{ s.baseName }}</option>
        </select>
        <button class="ml-auto ui-btn ui-btn-quiet" :disabled="busy || !current"
          :title="`Path of Building adds each mod ${current?.baseName ?? 'the base'} can roll (best tier for item level ${current?.itemLevel ?? 84}, up to ${MAX_MOD_CHECKS}) to the build's item, one at a time. Takes a while.`"
          @click="rank"><i class="fas fa-sort-amount-down mr-1" :class="{ 'fa-spin': busy }" />{{ busy ? `${done} / ${total || '…'}` : (ranked ? 'Check again' : 'Rank mods') }}</button>
      </div>
      <div v-if="error" class="text-xs text-gray-400 mt-px">{{ error }}</div>
      <div v-else-if="!ranked && !busy" class="text-xs text-gray-500 mt-px">
        Which mods to chase when you craft or buy for this slot: each one is added to the build's item and Path of Building says what it adds (DPS %, eHP %). Mods the item already has are skipped.
      </div>
      <template v-if="ranked">
        <div v-for="(g, i) of ranked.helps.slice(0, showAll ? undefined : 10)" :key="g.candidate.id" class="flex items-baseline gap-x-2 py-px text-xs">
          <span class="w-4 text-right shrink-0" :class="i === 0 ? 'text-green-400' : 'text-gray-600'">{{ i + 1 }}</span>
          <span class="w-12 shrink-0 text-gray-500">{{ g.candidate.type }}</span>
          <span class="truncate min-w-0 text-gray-200" :title="g.candidate.lines.join('\n')">{{ g.candidate.lines.join(' / ') }}</span>
          <span v-if="g.dpsPct" class="ml-auto shrink-0" :class="g.dpsPct > 0 ? 'text-green-400' : 'text-red-400'">{{ pct(g.dpsPct) }} DPS</span>
          <span v-if="g.ehpPct" class="shrink-0" :class="[g.ehpPct > 0 ? 'text-green-400' : 'text-red-400', g.dpsPct ? '' : 'ml-auto']">{{ pct(g.ehpPct) }} eHP</span>
        </div>
        <button v-if="ranked.helps.length > 10" class="ui-btn ui-btn-quiet text-xs" @click="showAll = !showAll">{{ showAll ? 'Top 10 only' : `All ${ranked.helps.length}` }}</button>
        <div v-if="!ranked.helps.length" class="text-xs text-gray-500">None of the mods this base can roll adds DPS or eHP for this build (PoB's main skill).</div>
        <div v-else-if="ranked.none" class="lg-sub">{{ ranked.none }} more add nothing PoB counts.</div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PobGearItem, PobImpactResult, CraftPool } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { myCharacterHint } from './use-my-character'
import { impactScore } from './build-progress'
import { modCandidates, withMod, rankModGains, MAX_MOD_CHECKS, type ModGain } from './best-mods'

const props = defineProps<{ items: PobGearItem[] | null, resetKey: string }>()

const slots = computed(() => (props.items ?? []).filter(i => i.group === 'gear' && (i.rarity === 'Rare' || i.rarity === 'Magic') && !i.corrupted))
const slot = ref('')
watch(slots, (s) => { if (!s.some(x => x.slot === slot.value)) slot.value = s[0]?.slot ?? '' }, { immediate: true })
const current = computed(() => slots.value.find(s => s.slot === slot.value) ?? null)

const busy = ref(false)
const done = ref(0)
const total = ref(0)
const error = ref('')
const showAll = ref(false)
const results = shallowRef<{ slot: string, gains: ModGain[] } | null>(null)
const ranked = computed(() => results.value && results.value.slot === slot.value ? rankModGains(results.value.gains) : null)
// a build or loadout change ends a run that is still going (its gains are the old item's)
let run = 0
watch(() => props.resetKey, () => { run++; results.value = null; error.value = '' })
watch(slot, () => { error.value = ''; showAll.value = false })

function pct (v: number) { return `${v > 0 ? '+' : ''}${Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1)}%` }

let id = ((Date.now() & 0x00ffffff) | 0x3a000000) | 0
const waitImpact = new Map<number, (e: { ok: boolean, error?: string, result?: PobImpactResult }) => void>()
const waitCraft = new Map<number, (e: { ok: boolean, error?: string, pool?: CraftPool }) => void>()
const l1 = Host.onEvent('MAIN->CLIENT::pob-impact', (e) => { const f = waitImpact.get(e.requestId); if (f) { waitImpact.delete(e.requestId); f(e) } })
const l2 = Host.onEvent('MAIN->CLIENT::pob-craft', (e) => { const f = waitCraft.get(e.requestId); if (f) { waitCraft.delete(e.requestId); f(e) } })
let stopped = false
onUnmounted(() => { stopped = true; l1.abort(); l2.abort(); waitImpact.clear(); waitCraft.clear() })

function impactOf (itemText: string) {
  id = (id + 1) | 0
  const requestId = id
  return new Promise<{ ok: boolean, error?: string, result?: PobImpactResult }>((resolve) => {
    waitImpact.set(requestId, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::pob-impact', payload: { requestId, itemText, myCharacter: myCharacterHint() } })
  })
}
function poolOf (base: string, ilvl: number) {
  id = (id + 1) | 0
  const requestId = id
  return new Promise<{ ok: boolean, error?: string, pool?: CraftPool }>((resolve) => {
    waitCraft.set(requestId, resolve)
    Host.sendEvent({ name: 'CLIENT->MAIN::pob-craft', payload: { requestId, base, ilvl } })
  })
}
const clean = (msg: string | undefined) => (msg ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')

async function rank () {
  const item = current.value
  if (busy.value || !item) return
  const myRun = ++run
  busy.value = true
  done.value = 0
  total.value = 0
  error.value = ''
  showAll.value = false
  try {
    const p = await poolOf(item.baseName, item.itemLevel || 84)
    if (myRun !== run) return
    if (!p.ok || !p.pool) { error.value = p.error ? clean(p.error) : 'Path of Building has no mod list for this base.'; return }
    const explicit = item.mods.filter(m => m.kind === 'explicit')
    const cands = modCandidates(p.pool.mods, explicit.map(m => m.text))
    total.value = cands.length
    if (!cands.length) { error.value = 'Path of Building has no mods for this base at this item level.'; return }
    const last = explicit[explicit.length - 1]?.text
    const gains: ModGain[] = []
    for (const c of cands) {
      if (stopped || myRun !== run) return
      const e = await impactOf(withMod(item.text, last, c.lines))
      if (myRun !== run) return
      done.value++
      if (!e.ok) {
        // a price check started meanwhile (PoB does one item at a time): skip this mod
        if ((e.error ?? '').includes('newer item')) continue
        error.value = clean(e.error)
        return
      }
      // compare with the build's own item in this slot (rings: not the other ring)
      const own = e.result?.compares.filter(x => x.header.includes(item.label) || x.header.includes(item.slot))
      const s = impactScore(own?.length ? own : e.result?.compares)
      gains.push({ candidate: c, dpsPct: s?.dpsPct ?? 0, ehpPct: s?.ehpPct ?? 0, score: s?.score ?? 0 })
    }
    results.value = { slot: item.slot, gains }
  } finally {
    busy.value = false
  }
}
</script>
