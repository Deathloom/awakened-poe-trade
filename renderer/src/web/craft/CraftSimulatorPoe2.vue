<template>
  <!-- Deathloom fork (13 Dec 2026, backlog #33): PoE2 crafting simulator. Mod pool
       from Path of Building (PoE2)'s data; the rolling is craft-sim-poe2.ts. -->
  <div class="h-full min-h-0 flex flex-col gap-3">
    <div class="flex flex-wrap items-end gap-3">
      <label class="craft-field">
        <span>Item type</span>
        <select v-model="type" class="craft-input">
          <option v-for="t of types" :key="t" :value="t">{{ t }}</option>
        </select>
      </label>
      <label class="craft-field min-w-[14rem]">
        <span>Base</span>
        <select v-model="base" class="craft-input">
          <option v-for="b of basesOfType" :key="b.name" :value="b.name">{{ b.name }}{{ b.subType ? ` (${b.subType})` : '' }}</option>
        </select>
      </label>
      <label class="craft-field">
        <span>Item level</span>
        <input v-model.number="ilvl" type="number" min="1" max="100" class="craft-input w-20">
      </label>
    </div>
    <p v-if="error" class="craft-error">{{ error }}</p>

    <div v-if="pool" class="flex-1 min-h-0 flex gap-3">
      <!-- mod pool -->
      <div class="flex-[3] min-w-0 min-h-0 flex flex-col craft-panel">
        <div class="flex items-center gap-2 mb-2">
          <input v-model="filter" class="craft-input flex-1" placeholder="Filter mods (life, resist, spell…)">
          <span class="text-xs text-gray-500 whitespace-nowrap">{{ pool.mods.length }} mods · tick what you want</span>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto">
          <div class="grid grid-cols-2 gap-x-4">
            <div v-for="side of (['Prefix', 'Suffix'] as const)" :key="side" class="min-w-0">
              <h3 class="craft-heading">{{ side }}es</h3>
              <ModRow v-for="g of groupsOf(side, false)" :key="g.group" :g="g" />
            </div>
          </div>
          <template v-if="desGroups.length">
            <h3 class="craft-heading mt-3">Desecrated (Abyssal bone {{ pool.bone }}, one per item)</h3>
            <div class="grid grid-cols-2 gap-x-4">
              <div v-for="side of (['Prefix', 'Suffix'] as const)" :key="side" class="min-w-0">
                <ModRow v-for="g of groupsOf(side, true)" :key="g.group" :g="g" />
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- route + result -->
      <div class="flex-[2] min-w-[18rem] min-h-0 overflow-y-auto flex flex-col gap-3">
        <div class="craft-panel">
          <h3 class="craft-heading">How to craft</h3>
          <label v-for="m of METHODS" :key="m.key" class="flex items-start gap-2 py-1 cursor-pointer">
            <input v-model="method" type="radio" :value="m.key" class="mt-1">
            <span><span class="text-sm text-gray-200">{{ m.label }}</span><span class="block text-xs text-gray-500">{{ m.help }}</span></span>
          </label>
          <select v-if="method === 'essence'" v-model="essence" class="craft-input w-full mt-1">
            <option value="">Pick an essence…</option>
            <option v-for="e of pool.essences" :key="e.name" :value="e.name">{{ e.name }} — {{ e.text.join(' / ') }}</option>
          </select>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-gray-400">
            <label class="flex items-center gap-1" title="Greater and Perfect orbs only add mods from a minimum level up (Regal, Exalted, Chaos: 35 / 50; Transmutation, Augmentation: 55 / 70)">Orbs
              <select v-model="tier" class="craft-input text-xs">
                <option value="normal">Normal</option><option value="greater">Greater</option><option value="perfect">Perfect</option>
              </select></label>
            <label v-if="method !== 'chaos'" class="flex items-center gap-1" title="Omen of Sinistral / Dextral Exaltation: the Exalted Orb adds a prefix / suffix only. Used when the mods still missing are all on one side.">
              <input v-model="omens" type="checkbox">Exaltation omens</label>
            <label v-if="method === 'chaos'" class="flex items-center gap-1" title="Chaos Orbs on one base before you start a new one">Chaos per base
              <input v-model.number="chaosPerBase" type="number" min="1" max="500" class="craft-input w-16 text-right"></label>
          </div>
          <div v-if="desWanted" class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-gray-400">
            <label class="flex items-center gap-1" title="Gnawed: items up to item level 64. Ancient: only mods of level 40 and up.">Bone
              <select v-model="boneTier" class="craft-input text-xs">
                <option v-for="b of BONES" :key="b" :value="b">{{ b }} {{ pool.bone }}</option>
              </select></label>
            <label class="flex items-center gap-1" title="Omen of Sinistral / Dextral Necromancy: the bone adds a prefix / suffix only"><input v-model="necro" type="checkbox">Necromancy omen</label>
            <label class="flex items-center gap-1" title="Omen of Abyssal Echoes: new choices once at the Well of Souls when none of the three is the one you want"><input v-model="echoes" type="checkbox">Abyssal Echoes</label>
          </div>
          <div class="flex gap-2 mt-3">
            <button class="craft-btn-primary flex-1" :disabled="!wantList.length || running" @click="run(false)"><i class="fas fa-dice mr-1.5" />Simulate</button>
            <button class="craft-btn" :disabled="!wantList.length || running" title="Try every route and sort by cost" @click="run(true)"><i class="fas fa-balance-scale mr-1.5" />Compare all</button>
          </div>
          <div class="flex flex-wrap items-center gap-2 mt-3 text-xs text-gray-400">
            <label class="flex items-center gap-1" title="What the finished item sells for (price check a similar item)">Finished item sells for
              <input v-model.number="sellFor" type="number" min="0" step="any" class="craft-input w-16 text-right" placeholder="ex"></label>
            <label class="flex items-center gap-1" title="What one base costs you (a new base for every try)">Base costs
              <input v-model.number="baseCost" type="number" min="0" step="any" class="craft-input w-14 text-right" placeholder="ex"></label>
          </div>
        </div>

        <div v-for="r of results" :key="r.method" class="craft-panel">
          <div class="flex items-baseline gap-2">
            <h3 class="text-sm font-semibold text-gray-100">{{ methodLabel(r.method) }}</h3>
            <span v-if="results.length > 1 && r === results[0] && !r.impossible && r.hits" class="text-xs text-green-400">cheapest</span>
          </div>
          <p v-if="r.impossible" class="text-sm text-yellow-300 mt-1">{{ r.impossible }}</p>
          <template v-else>
            <div class="grid grid-cols-3 gap-2 mt-2 text-center">
              <div><div class="craft-stat">{{ fmtChance(r.chance) }}</div><div class="craft-stat-label">per base</div></div>
              <div><div class="craft-stat">{{ r.hits ? fmtNum(r.attempts) : '—' }}</div><div class="craft-stat-label">bases on average</div></div>
              <div><div class="craft-stat">{{ costText(r) }}</div><div class="craft-stat-label">average cost</div></div>
            </div>
            <p v-if="missingPrices(r).length" class="mt-1 text-xs text-gray-500">No poe.ninja price for {{ missingPrices(r).join(', ') }}.</p>
            <p v-if="worthOf(r)" class="mt-2 text-xs" :class="worthOf(r)!.profit >= 0 ? 'text-green-400' : 'text-red-400'">
              {{ worthOf(r)!.profit >= 0 ? 'Worth crafting' : 'Cheaper to buy' }}: {{ worthOf(r)!.profit >= 0 ? '+' : '' }}{{ fmtNum(worthOf(r)!.profit) }} ex on average.
              <span class="text-gray-400">Stop after {{ fmtNum(worthOf(r)!.stopAfter) }} bases ({{ Math.round(worthOf(r)!.hitByStop * 100) }}% chance to hit by then).</span>
            </p>
            <p class="mt-2 text-xs text-gray-400">Per base: {{ usesPerBase(r).map(u => `${fmtUse(u.each)} ${u.name}`).join(' · ') }}</p>
            <ul class="mt-2 text-xs text-gray-400 space-y-0.5">
              <li v-for="(w, i) of wantList" :key="w.group" class="flex justify-between gap-2">
                <span class="truncate">{{ wantLabel(w) }}</span><span class="text-gray-300">{{ fmtChance(r.each[i]) }}</span>
              </li>
            </ul>
            <p v-if="!r.hits" class="text-xs text-yellow-300 mt-2">No hit in {{ wholeNumber(r.trials) }} bases: very unlikely this way.</p>
          </template>
        </div>
        <p class="text-xs text-gray-500">
          {{ wholeNumber(TRIALS) }} bases per route. PoE2 doesn't publish spawn weights, so every mod tier that can roll counts as
          equally likely: good for comparing routes, hopeful for top tiers. Costs are poe.ninja prices in exalted for the selected league.
          Not covered yet: fracturing, Annulment, Homogenising and Whittling omens, corrupted essences.
        </p>
      </div>
    </div>
    <p v-else-if="!error" class="text-gray-500 text-sm">Loading bases from Path of Building (PoE2)…</p>
  </div>
</template>

<script setup lang="ts">
import { wholeNumber } from '@/web/format/numbers'
import { computed, defineComponent, h, onUnmounted, reactive, ref, shallowRef, watch, type PropType } from 'vue'
import type { CraftBase, CraftPool, CraftMod } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { usePoeninja } from '@/web/background/Prices'
import { tiersOf, craftWorth, fmtChance, type Want } from './craft-sim'
import { simulate2, costPerHit2, usesPerBase, type Method2, type Sim2Result, type CurrencyTier, type BoneTier } from './craft-sim-poe2'
import { pobError } from './pob-error'

const TRIALS = 20_000
const BONES: BoneTier[] = ['Gnawed', 'Preserved', 'Ancient']
const METHODS: Array<{ key: Method2, label: string, help: string }> = [
  { key: 'exalt', label: 'Transmute, Regal, then Exalt', help: 'Magic item first (new base when it has none of your mods), Regal, then Exalted Orbs.' },
  { key: 'essence', label: 'Essence, then Exalt', help: 'The essence gives its mod; Exalted Orbs fill the rest. Perfect essences go on the rare.' },
  { key: 'chaos', label: 'Alchemy, then Chaos', help: 'Each Chaos Orb swaps one random mod for a new one.' }
]
const methodLabel = (m: Method2) => METHODS.find(x => x.key === m)?.label ?? m

const STORE = 'deathloom.craft2.v1'
interface Saved { base?: string, ilvl?: number, method?: Method2, tier?: CurrencyTier }
const saved: Saved = (() => { try { return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Saved } catch { return {} } })()

const bases = shallowRef<CraftBase[]>([])
const type = ref('')
const base = ref(saved.base ?? '')
const ilvl = ref(saved.ilvl ?? 82)
const pool = shallowRef<CraftPool | null>(null)
const error = ref('')
const filter = ref('')
const wanted = reactive<Record<string, number>>({})
const method = ref<Method2>(saved.method ?? 'exalt')
const tier = ref<CurrencyTier>(saved.tier ?? 'normal')
const essence = ref('')
const omens = ref(true)
const chaosPerBase = ref(30)
const boneTier = ref<BoneTier>('Preserved')
const necro = ref(true)
const echoes = ref(false)
const results = shallowRef<Sim2Result[]>([])
const running = ref(false)

const types = computed(() => [...new Set(bases.value.map(b => b.type))])
const basesOfType = computed(() => bases.value.filter(b => b.type === type.value))
watch(type, (t) => {
  if (bases.value.find(b => b.name === base.value)?.type !== t) base.value = basesOfType.value[basesOfType.value.length - 1]?.name ?? ''
})

let reqId = Math.floor(Math.random() * 1e6) * 100
const listener = Host.onEvent('MAIN->CLIENT::pob-craft', (e) => {
  if (e.requestId !== reqId) return
  if (!e.ok) { error.value = pobError(e.error); return }
  error.value = ''
  if (e.bases) {
    bases.value = e.bases
    const b = e.bases.find(x => x.name === base.value) ?? e.bases.find(x => x.type === 'Body Armour') ?? e.bases[0]
    if (b) { type.value = b.type; base.value = b.name }
  }
  if (e.pool) {
    pool.value = e.pool
    const all = [...e.pool.mods, ...(e.pool.desecrated ?? [])]
    for (const g of Object.keys(wanted)) if (!all.some(m => m.group === g)) wanted[g] = 0
    if (!e.pool.essences.some(x => x.name === essence.value)) essence.value = ''
    results.value = []
  }
})
onUnmounted(() => { listener.abort() })
Host.sendEvent({ name: 'CLIENT->MAIN::pob-craft', payload: { requestId: ++reqId } })

let timer: ReturnType<typeof setTimeout> | undefined
watch([base, ilvl], () => {
  if (!base.value) return
  clearTimeout(timer)
  timer = setTimeout(() => {
    save()
    Host.sendEvent({ name: 'CLIENT->MAIN::pob-craft', payload: { requestId: ++reqId, base: base.value, ilvl: Number(ilvl.value) || 82, influences: [] } })
  }, 250)
})
function save () {
  try { localStorage.setItem(STORE, JSON.stringify({ base: base.value, ilvl: ilvl.value, method: method.value, tier: tier.value })) } catch {}
}

interface Group { group: string, type: 'Prefix' | 'Suffix', tiers: CraftMod[], desecrated: boolean }
function makeGroups (mods: CraftMod[], desecrated: boolean): Group[] {
  const map = new Map<string, Group>()
  for (const m of mods) {
    let g = map.get(m.group)
    if (!g) { g = { group: m.group, type: m.type, tiers: [], desecrated }; map.set(m.group, g) }
    g.tiers.push(m)
  }
  for (const g of map.values()) g.tiers = tiersOf(g.tiers, g.group) as CraftMod[]
  return [...map.values()].sort((a, b) => a.tiers[0].text.join(' ').localeCompare(b.tiers[0].text.join(' ')))
}
const modGroups = computed(() => pool.value ? makeGroups(pool.value.mods, false) : [])
const desGroups = computed(() => pool.value ? makeGroups(pool.value.desecrated ?? [], true) : [])
function groupsOf (side: 'Prefix' | 'Suffix', des: boolean) {
  const f = filter.value.trim().toLowerCase()
  return (des ? desGroups.value : modGroups.value)
    .filter(g => g.type === side && (!f || g.tiers.some(t => t.text.join(' ').toLowerCase().includes(f)) || Boolean(wanted[g.group])))
}
function toggle (group: string) {
  wanted[group] = wanted[group] ? 0 : 1
  results.value = []
}
const allGroups = computed(() => [...modGroups.value, ...desGroups.value])
const desWanted = computed(() => desGroups.value.some(g => wanted[g.group]))

const ModRow = defineComponent({
  props: { g: { type: Object as PropType<Group>, required: true } },
  setup (props) {
    return () => {
      const g = props.g
      const on = Boolean(wanted[g.group])
      return h('div', { class: ['craft-mod', on && 'craft-mod-on'] }, [
        h('label', { class: 'flex items-start gap-2 cursor-pointer' }, [
          h('input', { type: 'checkbox', class: 'mt-1', checked: on, onChange: () => { toggle(g.group) } }),
          h('span', { class: 'flex-1 min-w-0' }, [
            h('span', { class: 'block text-sm text-gray-200' }, g.tiers[0].text.join(' / ')),
            h('span', { class: 'block text-xs text-gray-500' }, `${g.tiers.length} tier${g.tiers.length > 1 ? 's' : ''} · lvl ${g.tiers[g.tiers.length - 1].level}+`)
          ])
        ]),
        on
          ? h('select', {
              class: 'craft-input mt-1 w-full text-xs',
              value: wanted[g.group],
              onChange: (e: Event) => { wanted[g.group] = Number((e.target as HTMLSelectElement).value); results.value = [] }
            }, g.tiers.map((t, i) => h('option', { value: i + 1 }, `T${i + 1} or better · lvl ${t.level} · ${t.text.join(' / ')}`)))
          : null
      ])
    }
  }
})

const wantList = computed<Want[]>(() => {
  const list: Want[] = []
  for (const g of allGroups.value) {
    const t = wanted[g.group]
    if (t) list.push({ group: g.group, ids: g.tiers.slice(0, t).map(x => x.id) })
  }
  return list
})
function wantLabel (w: Want) {
  const g = allGroups.value.find(x => x.group === w.group)
  return g ? `${g.tiers[0].text.join(' / ')} (T${wanted[g.group]}+)` : w.group
}

const ninja = usePoeninja()
function price (name: string): number | undefined {
  return ninja.findPriceByQuery({ ns: 'ITEM', name, variant: undefined })?.chaos
}
const sellFor = ref<number | ''>('')
const baseCost = ref<number | ''>('')
const baseEach = () => typeof baseCost.value === 'number' ? baseCost.value : 0
function costOf (r: Sim2Result) { return costPerHit2(r, price, baseEach()) }
function costText (r: Sim2Result) {
  const c = costOf(r).cost
  if (c == null) return r.hits ? '?' : '—'
  return c >= 1000 ? `${fmtNum(c)} ex` : `${c.toFixed(c < 10 ? 1 : 0)} ex`
}
function missingPrices (r: Sim2Result) { return costOf(r).missing }
function worthOf (r: Sim2Result) {
  if (r.impossible || !r.hits || typeof sellFor.value !== 'number') return null
  const c = costOf(r).cost
  return c == null ? null : craftWorth(c, r.chance, sellFor.value, 0)
}
function fmtNum (n: number) { return wholeNumber(n) }
function fmtUse (n: number) { return n >= 10 ? Math.round(n).toString() : n.toFixed(1) }

function poolFor () {
  const p = pool.value!
  const strip = (m: CraftMod) => ({ id: m.id, type: m.type, group: m.group, level: m.level, weight: m.weight })
  return { mods: p.mods.map(strip), desecrated: (p.desecrated ?? []).map(strip), maxAffixes: p.maxAffixes, ilvl: p.ilvl, bone: p.bone ?? 'Jawbone' }
}
function essenceFor () {
  const e = pool.value?.essences.find(x => x.name === essence.value)
  return e ? { name: e.name, modId: e.modId, type: e.type, group: e.group, perfect: e.perfect === true } : undefined
}

function run (all: boolean) {
  if (!pool.value) return
  running.value = true
  save()
  setTimeout(() => {
    const ess = essenceFor()
    const methods: Method2[] = all ? (ess ? ['exalt', 'essence', 'chaos'] : ['exalt', 'chaos']) : [method.value]
    const p = poolFor()
    const out = methods.map(m => simulate2(p, wantList.value, {
      method: m,
      essence: m === 'essence' ? ess : undefined,
      tier: tier.value,
      omens: omens.value,
      chaosPerBase: Number(chaosPerBase.value) || 30,
      bone: desWanted.value ? { tier: boneTier.value, omens: necro.value, echoes: echoes.value } : undefined,
      trials: TRIALS
    }))
    if (all) {
      const key = (r: Sim2Result) => r.impossible || !r.hits ? Infinity : (costOf(r).cost ?? r.attempts * 1e6)
      out.sort((a, b) => key(a) - key(b))
    }
    results.value = out
    running.value = false
  }, 20)
}
</script>
