<template>
  <!-- Deathloom fork (Q28): spoken callouts (web/callouts).
       UI review 13 Dec 2026: "Alerts and sounds" (it holds a sound per alert too), in cards -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SavedNow />
    <div v-if="!supported" class="text-yellow-300">Not available here (only on the PC).</div>
    <SettingsCard v-else title="Spoken callouts" game="both" icon="fa-volume-up">
      <div class="setting-help mt-0">
        A voice says what just happened, so you needn't look away from the fight. Uses the voices installed in Windows
        (Windows Settings → Time &amp; language → Speech to add more); the words never leave this PC. Callouts only react to things
        Orbhoarder already sees: nothing is read from the game and nothing is sent to it.
      </div>
      <ui-toggle :modelValue="s.on" @update:modelValue="(on: boolean) => set({ on })">Spoken callouts</ui-toggle>

      <div class="grid gap-x-3 gap-y-1 items-center" style="grid-template-columns: max-content 1fr;">
        <span>Voice</span>
        <select class="p-1 rounded bg-gray-800 border border-gray-700" :value="s.voice" @change="set({ voice: ($event.target as HTMLSelectElement).value })">
          <option value="">Windows default</option>
          <option v-for="v of voices" :key="v.name" :value="v.name">{{ v.name }} ({{ v.lang }})</option>
        </select>
        <span>Speed</span>
        <div class="flex items-center gap-2">
          <input type="range" min="0.5" max="2" step="0.1" :value="s.rate" @input="set({ rate: Number(($event.target as HTMLInputElement).value) })">
          <span class="text-gray-400">{{ s.rate.toFixed(1) }}×</span>
        </div>
        <span>Volume <span class="text-gray-500">(voice and sounds)</span></span>
        <div class="flex items-center gap-2">
          <input type="range" min="0" max="1" step="0.05" :value="s.volume" @input="set({ volume: Number(($event.target as HTMLInputElement).value) })">
          <span class="text-gray-400">{{ Math.round(s.volume * 100) }} %</span>
        </div>
      </div>
      <div v-if="!voices.length" class="text-yellow-300">No Windows voices found, so nothing will be said. Add one in Windows Settings → Time &amp; language → Speech.</div>
      <div><button class="ui-btn" :disabled="!voices.length" :title="!voices.length ? 'Windows has no voices installed for speech' : undefined" @click="test"><i class="fas fa-volume-up mr-1" />Test</button></div>
    </SettingsCard>
    <SettingsCard v-if="supported" title="Alerts" game="both" icon="fa-bell">
      <div class="flex items-baseline">
        <span class="flex-1 font-semibold">Say</span>
        <span class="w-56 font-semibold">Sound</span>
      </div>
      <div v-for="c of kinds" :key="c.k" class="mb-1 flex items-start gap-x-3">
        <div class="flex-1" :class="{ 'opacity-50': !s.on }">
          <ui-toggle :modelValue="s.kinds[c.k]" @update:modelValue="(on: boolean) => set({ kinds: { ...s.kinds, [c.k]: on } })">{{ c.label }}</ui-toggle>
          <div class="setting-help mt-0 ml-8">{{ c.help }}</div>
        </div>
        <!-- backlog #50: a sound per alert type, also with the voice off -->
        <div class="w-56 flex items-center gap-x-1">
          <select class="flex-1 p-1 rounded bg-gray-800 border border-gray-700" :aria-label="`Sound for ${c.label}`" :value="s.sounds[c.k]"
            @change="pickSound(c.k, ($event.target as HTMLSelectElement).value)">
            <option v-for="o of sounds" :key="o.id" :value="o.id">{{ o.label }}</option>
          </select>
          <button class="ui-btn px-2" :disabled="s.sounds[c.k] === 'none'" :title="`Play the ${c.label} sound`" :aria-label="`Play the ${c.label} sound`" @click="playAlertSound(s.sounds[c.k], s.volume)"><i class="fas fa-play" /></button>
        </div>
      </div>
      <!-- 100 ideas #13, #14 -->
      <div class="flex items-center gap-2 mt-1">
        <span>Valuable items line</span>
        <input type="number" min="0" step="0.5" class="w-20 p-1 rounded bg-gray-800 border border-gray-700 text-right" :value="s.valuableDiv"
          aria-label="Valuable items line in divines" @change="set({ valuableDiv: Number(($event.target as HTMLInputElement).value) || 0 })">
        <span class="text-gray-400">divine <span class="text-gray-500">(0 = off)</span></span>
      </div>
      <div class="setting-help mt-0">A price check worth at least this much turns the price line gold, and plays the Valuable items sound or callout above (once per item). Off until you set it.</div>
      <div class="setting-help mt-0">
        Sounds play even with the voice off; pick No sound to mute one. They are Orbhoarder's own short tones.
        At most one callout every few seconds; the same words aren't repeated within 30 seconds. Heard from the overlay, so the game must be running with Orbhoarder.
      </div>
    </SettingsCard>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, onUnmounted, shallowRef } from 'vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import SettingsCard from './SettingsCard.vue'
import SavedNow from './SavedNow.vue'
import { configProp } from './utils'
import { CALLOUT_KINDS, type CalloutKind, type CalloutSettings } from '../callouts/callouts'
import { ALERT_SOUNDS, playAlertSound, readAlertSound } from '../callouts/alert-sounds'
import { calloutSettings, setCalloutSettings, canSpeak, localVoices, speakNow } from '../callouts/callouts-store'

export default defineComponent({
  name: 'Notifications and sounds',
  components: { UiToggle, SettingsCard, SavedNow },
  props: configProp(),
  setup () {
    const supported = canSpeak()
    const voices = shallowRef<SpeechSynthesisVoice[]>(localVoices())
    // Chromium fills the voice list a moment after start
    const onVoices = () => { voices.value = localVoices() }
    if (supported) window.speechSynthesis.addEventListener('voiceschanged', onVoices)
    onUnmounted(() => { if (supported) window.speechSynthesis.removeEventListener('voiceschanged', onVoices) })

    const s = computed(() => calloutSettings.value)
    const set = (patch: Partial<CalloutSettings>) => { setCalloutSettings(patch) }
    function test () {
      window.speechSynthesis.cancel()
      speakNow('Trade: Headhunter, for 120 divine')
    }
    function pickSound (k: CalloutKind, v: string) {
      const id = readAlertSound(v)
      set({ sounds: { ...s.value.sounds, [k]: id } })
      playAlertSound(id, s.value.volume)
    }
    return { supported, voices, s, set, test, kinds: CALLOUT_KINDS, sounds: ALERT_SOUNDS, pickSound, playAlertSound }
  }
})
</script>
