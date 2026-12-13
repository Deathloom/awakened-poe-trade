<template>
  <!-- Deathloom fork (N3): party loot split. Copy only: you paste the line in chat yourself. -->
  <div class="flex-1 min-h-0 flex flex-col">
    <div class="flex flex-wrap items-center gap-1 px-2 py-1 shrink-0">
      <item-icon :name="state.drop" />
      <input v-model="state.drop" class="flex-1 min-w-0 bg-gray-900 rounded px-1" placeholder="What dropped (optional)" spellcheck="false"
        :maxlength="MAX_NAME" @change="save">
      <input v-model.number="amount" type="number" min="0" step="any" class="w-16 bg-gray-900 rounded px-1 text-right" placeholder="0">
      <item-icon :name="unitSel === 'div' ? 'Divine Orb' : unit.item" ns="ITEM" size="w-4 h-4" />
      <select v-model="unitSel" class="bg-gray-900 rounded px-1">
        <option value="div">div</option>
        <option value="core">{{ unit.short }}</option>
      </select>
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2 space-y-0.5">
      <div class="flex items-center gap-2 text-gray-500">
        <span class="flex-1">Who</span>
        <span class="w-12 text-right" title="Share weight: 1 = normal, 2 = double share (carried, ran the maps…), 0 = no share">Share</span>
        <span class="w-24 text-right">Gets</span>
        <span class="w-10" />
      </div>
      <div v-for="(m, i) of state.members" :key="i" class="flex items-center gap-2">
        <input v-model="m.name" class="flex-1 min-w-0 bg-gray-900 rounded px-1" :placeholder="`Player ${i + 1}`" spellcheck="false"
          :maxlength="MAX_NAME" @change="save">
        <input :value="m.weight" type="number" min="0" :max="MAX_WEIGHT" step="0.5" class="w-12 bg-gray-900 rounded px-1 text-right"
          @input="setWeight(i, ($event.target as HTMLInputElement).valueAsNumber)">
        <span class="w-24 text-right font-mono" :class="shares[i]?.core ? 'text-yellow-300' : 'text-gray-500'">{{ shares[i] ? fmt(shares[i].core) : '' }}</span>
        <button class="ui-btn ui-btn-quiet px-1" title="Copy this share" aria-label="Copy this share" :disabled="!shares[i]?.core" @click="copy(fmt(shares[i].core), `m${i}`)">
          <i :class="copiedKey === `m${i}` ? 'fas fa-check text-green-400' : 'far fa-copy'" /></button>
        <button class="ui-btn ui-btn-quiet px-1" title="Remove" :disabled="state.members.length <= 1" @click="remove(i)"><i class="fas fa-times" /></button>
      </div>
      <div class="flex items-center gap-2 pt-1">
        <button class="ui-btn" :disabled="state.members.length >= MAX_MEMBERS" @click="addMember"><i class="fas fa-plus mr-1" />Add player</button>
        <button class="ui-btn ml-auto" :disabled="!total" @click="copy(line, 'all')">
          <i :class="copiedKey === 'all' ? 'fas fa-check text-green-400 mr-1' : 'far fa-copy mr-1'" />Copy split</button>
      </div>
      <div v-if="total == null" class="text-gray-500">No divine price yet: type the value in {{ unit.word }}.</div>
      <div v-else-if="total" class="text-gray-400 break-words select-text">{{ line }}</div>
    </div>
    <div class="px-2 py-1 text-gray-500 shrink-0">
      <i class="fas fa-info-circle mr-1" />Shares are whole {{ unit.word }} and add up to the drop's value; divines at today's poe.ninja rate. Copy and paste it in party chat. The party list stays on this PC.
    </div>
  </div>
</template>

<script setup lang="ts">
import ItemIcon from '@/web/ui/ItemIcon.vue'
import { computed, ref } from 'vue'
import { AppConfig } from '@/web/Config'
import { usePoeninja } from '@/web/background/Prices'
import { coreUnitFor } from '../market-history/core-unit'
import { useCopyFeedback } from '../pob/market'
import { MAX_MEMBERS, MAX_NAME, MAX_WEIGHT, cleanName, cleanWeight, loadSplit, saveSplit, splitLoot, toCore, fmtShare, splitLine, type SplitState } from './loot-split'

// divine: from the Profit panel; Mapping → Loot split reads poe.ninja itself
const props = defineProps<{ divine?: number | null }>()
const ninja = usePoeninja()
if (props.divine === undefined) ninja.queuePricesFetch()

const unit = computed(() => coreUnitFor(AppConfig().game))
const rate = computed(() => {
  const d = props.divine ?? ninja.xchgRate.value
  return d && d > 0 ? d : null
})
const { copiedKey, copy } = useCopyFeedback()

const state = ref<SplitState>(loadSplit())
const amount = ref<number>(NaN)
const unitSel = ref<'div' | 'core'>('div')

function save () {
  state.value.drop = cleanName(state.value.drop)
  state.value.members = state.value.members.map(m => ({ name: cleanName(m.name), weight: cleanWeight(m.weight) }))
  saveSplit(state.value)
}
function setWeight (i: number, v: number) {
  state.value.members[i].weight = Number.isFinite(v) ? cleanWeight(v) : 1
  save()
}
function addMember () {
  if (state.value.members.length >= MAX_MEMBERS) return
  state.value.members.push({ name: '', weight: 1 })
  save()
}
function remove (i: number) {
  if (state.value.members.length <= 1) return
  state.value.members.splice(i, 1)
  save()
}

const total = computed(() => toCore(amount.value, unitSel.value, rate.value))
const shares = computed(() => splitLoot(total.value ?? 0, state.value.members))
function fmt (core: number) { return fmtShare(core, rate.value, unit.value.short) }
const line = computed(() => splitLine({ drop: state.value.drop, total: total.value ?? 0, shares: shares.value, divRate: rate.value, short: unit.value.short }))
</script>
