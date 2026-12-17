<template>
  <!-- Deathloom fork (Codex tools 1/3): Divine Orb re-roll odds (PoE1 + PoE2).
       Maths in divine-reroll.ts. Nothing is read from the game: you paste the item. -->
  <div class="h-full min-h-0 grid gap-3" style="grid-template-columns: minmax(0, 3fr) minmax(16rem, 2fr);">
    <div class="min-h-0 overflow-y-auto craft-panel">
      <div class="craft-heading">Item</div>
      <textarea v-model="text" rows="3" spellcheck="false" class="craft-input w-full font-mono text-xs"
        placeholder="In game hover the item and press Ctrl+Alt+C (advanced copy), then paste it here (Ctrl+V)"
        @input="onText" />
      <div v-if="item.name" class="mt-1 text-gray-300">{{ item.name }}</div>
      <div v-if="item.blocked" class="mt-1 text-red-400">
        <i class="fas fa-ban mr-1" />This item is {{ item.blocked }}: a Divine Orb can't change it.</div>
      <div v-else-if="text.trim() && !item.mods.length" class="mt-1 text-yellow-400">
        <i class="fas fa-exclamation-triangle mr-1" />No values with a range found. Copy it with Ctrl+Alt+C (not Ctrl+C), English client.</div>

      <div v-for="(mod, mi) of item.mods" :key="mi" class="mt-2" :class="{ 'opacity-50': mod.locked }">
        <div class="text-xs text-gray-500">{{ modLabel(mod) }}</div>
        <div v-for="(line, li) of mod.lines" :key="li" class="craft-mod" :class="{ 'craft-mod-on': pick(mi, li).on }">
          <label class="flex items-start gap-2" :class="mod.locked ? '' : 'cursor-pointer'">
            <input v-if="!mod.locked" type="checkbox" class="mt-1" :checked="pick(mi, li).on" @change="pick(mi, li).on = !pick(mi, li).on">
            <i v-else class="fas fa-lock text-xs mt-1" title="Fractured: a divine doesn't change it" />
            <span class="flex-1">{{ line.text }}
              <span class="text-gray-500 text-xs whitespace-nowrap">[{{ line.rolls.map(r => `${r.min}–${r.max}`).join(', ') }}]</span></span>
            <span v-if="pick(mi, li).on" class="text-xs font-mono text-gray-300">{{ percentText(chanceOf(mi, li, line.rolls)) }}</span>
          </label>
          <div v-if="pick(mi, li).on" class="pl-6 mt-1 space-y-1">
            <div class="flex items-center gap-1 text-xs">
              <button class="craft-btn px-2 py-0" title="At least / at most" @click="flip(pick(mi, li))">{{ pick(mi, li).cmp === 'atLeast' ? '≥ at least' : '≤ at most' }}</button>
              <button v-if="line.rolls.length > 1" class="craft-btn px-2 py-0"
                title="Each value its own target, or one target for their average (e.g. average hit of Adds X to Y)"
                @click="pick(mi, li).average = !pick(mi, li).average">{{ pick(mi, li).average ? 'average of values' : 'each value' }}</button>
            </div>
            <template v-for="(r, ri) of slidersOf(line.rolls, pick(mi, li).average)" :key="ri">
              <div class="flex items-center gap-2">
                <input type="range" class="flex-1" :min="r.min" :max="r.max" :step="r.step"
                  :value="target(pick(mi, li), ri, r)" @input="setTarget(pick(mi, li), ri, ($event.target as HTMLInputElement).valueAsNumber)">
                <input type="number" class="craft-input w-20 text-right" :min="r.min" :max="r.max" :step="r.step"
                  :value="round(target(pick(mi, li), ri, r))" @change="setTarget(pick(mi, li), ri, ($event.target as HTMLInputElement).valueAsNumber)">
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <div class="min-h-0 overflow-y-auto craft-panel space-y-2">
      <div class="craft-heading">Odds per Divine Orb</div>
      <div v-if="!picked.length" class="text-gray-500">Tick the lines you care about and set the value you want.</div>
      <template v-else>
        <label v-if="picked.length > 1" class="craft-field">Lines that must hit
          <select v-model.number="need" class="craft-input">
            <option :value="picked.length">All {{ picked.length }}</option>
            <option v-for="k of needChoices" :key="k" :value="k">At least {{ k }} of {{ picked.length }}</option>
            <option :value="1">Any 1</option>
          </select>
        </label>
        <div>
          <div class="craft-stat">{{ percentText(chance) }}</div>
          <div class="craft-stat-label">chance with one divine</div>
        </div>
        <div>
          <div class="craft-stat">{{ fmtTries(averageTries(chance)) }} <span class="text-sm font-normal text-gray-400">{{ cost(averageTries(chance)) }}</span></div>
          <div class="craft-stat-label">divines on average</div>
        </div>
        <div>
          <div class="craft-stat">{{ fmtTries(triesFor(chance, sure / 100)) }} <span class="text-sm font-normal text-gray-400">{{ cost(triesFor(chance, sure / 100)) }}</span></div>
          <div class="craft-stat-label flex items-center gap-1">divines to be
            <input v-model.number="sure" type="number" min="1" max="99.9" step="any" class="craft-input w-16 py-0 text-right"> % sure</div>
        </div>
        <div>
          <div class="craft-stat">{{ percentText(chanceWith(chance, have)) }}</div>
          <div class="craft-stat-label flex items-center gap-1">chance with
            <input v-model.number="have" type="number" min="0" step="1" class="craft-input w-16 py-0 text-right"> divines</div>
        </div>
        <div v-if="already" class="text-green-400"><i class="fas fa-check mr-1" />The item already meets this.</div>
      </template>
      <div class="text-xs text-gray-500 pt-2 border-t border-gray-700">
        <i class="fas fa-info-circle mr-1" />A Divine Orb re-rolls every value of the item's explicit mods (crafted ones too) within their tier,
        each value equally likely. Implicits, enchants and fractured mods stay. Cost at today's poe.ninja Divine price<span v-if="rate"> (1 div = {{ Math.round(rate) }} {{ unit.short }})</span>.
        Idea from Vlad-Linnik's loot filter fork (MIT).
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { wholeNumber } from '@/web/format/numbers'
import { computed, ref, watch } from 'vue'
import { AppConfig } from '@/web/Config'
import { usePoeninja } from '@/web/background/Prices'
import { coreUnitFor } from '../market-history/core-unit'
import {
  parseRerollItem, lineChance, averageRange, atLeastChance, averageTries, triesFor, chanceWith, percentText,
  type Compare, type Roll, type RerollMod
} from './divine-reroll'

interface Pick { on: boolean, cmp: Compare, average: boolean, targets: number[] }

const TEXT_KEY = 'deathloom.divine-reroll.text.v1'
// a pasted item is a few KB at most; don't keep a huge accidental paste
const MAX_TEXT = 20_000

const text = ref((() => { try { return localStorage.getItem(TEXT_KEY) ?? '' } catch { return '' } })())
function onText () {
  if (text.value.length > MAX_TEXT) text.value = text.value.slice(0, MAX_TEXT)
  try { localStorage.setItem(TEXT_KEY, text.value) } catch {}
}

const item = computed(() => parseRerollItem(text.value))
// one setting per stat line, rebuilt when another item is pasted
const picks = ref<Pick[][]>([])
watch(item, (it) => {
  picks.value = it.mods.map(m => m.lines.map(() => ({ on: false, cmp: 'atLeast' as Compare, average: false, targets: [] })))
}, { immediate: true })

function pick (mi: number, li: number): Pick {
  return picks.value[mi]?.[li] ?? { on: false, cmp: 'atLeast', average: false, targets: [] }
}

function slidersOf (rolls: Roll[], average: boolean): Roll[] {
  return average && rolls.length > 1 ? [averageRange(rolls)] : rolls
}
// default target: the top of the range (or the bottom for "at most")
function target (p: Pick, i: number, r: Roll): number {
  return p.targets[i] ?? (p.cmp === 'atLeast' ? r.max : r.min)
}
function setTarget (p: Pick, i: number, v: number) {
  if (Number.isFinite(v)) p.targets[i] = v
}
function flip (p: Pick) {
  p.cmp = p.cmp === 'atLeast' ? 'atMost' : 'atLeast'
}
function round (v: number) {
  return Number(v.toFixed(3))
}

function chanceOf (mi: number, li: number, rolls: Roll[]): number {
  const p = pick(mi, li)
  const sliders = slidersOf(rolls, p.average)
  return lineChance(rolls, sliders.map((r, i) => target(p, i, r)), p.cmp, p.average)
}

const picked = computed(() => {
  const out: Array<{ p: number, meets: boolean }> = []
  item.value.mods.forEach((mod, mi) => {
    if (mod.locked) return
    mod.lines.forEach((line, li) => {
      const p = pick(mi, li)
      if (!p.on) return
      const sliders = slidersOf(line.rolls, p.average)
      const targets = sliders.map((r, i) => target(p, i, r))
      const values = p.average && line.rolls.length > 1 ? [averageRange(line.rolls).value] : line.rolls.map(r => r.value)
      const meets = values.every((v, i) => p.cmp === 'atLeast' ? v >= targets[i] - 1e-9 : v <= targets[i] + 1e-9)
      out.push({ p: chanceOf(mi, li, line.rolls), meets })
    })
  })
  return out
})

const need = ref(1)
watch(() => picked.value.length, (n) => { need.value = n })
const needChoices = computed(() => {
  const n = picked.value.length
  return Array.from({ length: Math.max(0, n - 2) }, (_, i) => n - 1 - i)
})
const chance = computed(() => atLeastChance(picked.value.map(x => x.p), Math.min(need.value, picked.value.length)))
const already = computed(() => picked.value.filter(x => x.meets).length >= Math.min(need.value, picked.value.length))

const sure = ref(90)
const have = ref(10)

const ninja = usePoeninja()
ninja.queuePricesFetch()
const unit = computed(() => coreUnitFor(AppConfig().game))
// chaos per divine (PoE1) / exalted per divine (PoE2)
const rate = computed(() => ninja.xchgRate.value)

function fmtTries (n: number): string {
  if (!Number.isFinite(n)) return '—'
  return n >= 100 ? wholeNumber(n) : String(Number(n.toFixed(1)))
}
function cost (n: number): string {
  if (!rate.value || !Number.isFinite(n)) return ''
  const v = n * rate.value
  return `≈ ${v >= 100 ? wholeNumber(v) : Number(v.toFixed(1))} ${unit.value.short}`
}

function modLabel (mod: RerollMod): string {
  const side = mod.kind === 'other' ? 'Mod' : mod.kind[0].toUpperCase() + mod.kind.slice(1)
  const bits = [mod.crafted ? `Crafted ${side.toLowerCase()}` : side]
  if (mod.name) bits.push(`"${mod.name}"`)
  if (mod.tier != null) bits.push(`T${mod.tier}`)
  if (mod.locked) bits.push('fractured')
  return bits.join(' ')
}
</script>
