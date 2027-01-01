<template>
  <!-- Deathloom fork (backlog #43, 11 Dec 2026): which tabs you open, counted on this PC
       only (usage/usage-stats.ts). PoE1 and PoE2 counted apart. -->
  <div class="p-3 text-sm max-w-2xl">
    <!-- UI review 13 Dec 2026: "Tab usage stats" (was Your tab use); game buttons in the GameTag colours -->
    <p class="text-gray-300 mb-1">How often you open each tab and sub-tab of the Orbhoarder window, so you (and the friend who builds Orbhoarder) can see which tools get used and which nobody finds.</p>
    <p class="setting-help mt-0 mb-3">Counted on this PC only. Nothing is sent anywhere, and the counts are not in diagnostics, bug reports or a settings backup. Share them only if you want to, with Copy as text.</p>

    <div class="flex flex-wrap items-center gap-2 mb-3">
      <div class="flex rounded overflow-hidden border border-gray-700" role="group" aria-label="Game">
        <button v-for="g of games" :key="g.id" class="px-2 py-0.5" :aria-pressed="game === g.id"
          :class="game === g.id ? g.on : g.off" @click="game = g.id">{{ g.label }}</button>
      </div>
      <span class="text-gray-500">{{ sinceText }}</span>
      <button class="ml-auto ui-btn" :disabled="!summary.total" :title="!summary.total ? 'Nothing counted yet' : undefined" @click="copy">
        <i class="fas mr-1" :class="copied ? 'fa-check' : 'fa-copy'" />{{ copied ? 'Copied' : 'Copy as text' }}</button>
    </div>

    <div v-if="!summary.total" class="text-gray-400 py-4">
      {{ off ? 'Counting is off.' : 'No tabs counted yet for this game. Open a few tabs in the Orbhoarder window and come back.' }}
    </div>
    <ol v-else class="mb-4" aria-label="Tabs, most opened first">
      <li v-for="r of opened" :key="r.key" class="py-1 border-b border-gray-700">
        <div class="usage-row">
          <span class="text-gray-100">{{ r.label }}</span>
          <span class="usage-bar" aria-hidden="true"><span :style="{ width: pct(r.count) }" /></span>
          <span class="text-right tabular-nums">{{ r.count }}</span>
          <span class="text-gray-500 text-right">{{ ago(r.last) }}</span>
        </div>
        <div v-for="s of r.subs.filter(x => x.count)" :key="s.key" class="usage-row usage-sub">
          <span class="text-gray-300">{{ s.label }}</span>
          <span class="usage-bar usage-bar-sub" aria-hidden="true"><span :style="{ width: pct(s.count) }" /></span>
          <span class="text-right tabular-nums text-gray-300">{{ s.count }}</span>
          <span class="text-gray-500 text-right">{{ ago(s.last) }}</span>
        </div>
      </li>
    </ol>

    <div v-if="summary.total && summary.never.length" class="mb-4">
      <div class="text-gray-400 mb-1">Never opened ({{ summary.never.length }})</div>
      <div class="flex flex-wrap gap-1">
        <span v-for="n of summary.never" :key="n" class="px-1.5 rounded bg-gray-800 border border-gray-700 text-gray-400">{{ n }}</span>
      </div>
    </div>

    <!-- 22 Dec ideas #37: Dashboard panel thumbs -->
    <div class="mb-4">
      <div class="text-gray-400 mb-1">Dashboard panels you rated (hover a panel for its thumbs)</div>
      <div v-if="!votes.liked.length && !votes.disliked.length" class="text-gray-500">None yet.</div>
      <div v-if="votes.liked.length"><i class="fas fa-thumbs-up text-green-400 mr-1" />{{ votes.liked.join(', ') }}</div>
      <div v-if="votes.disliked.length"><i class="fas fa-thumbs-down text-red-400 mr-1" />{{ votes.disliked.join(', ') }}</div>
      <button v-if="votes.liked.length || votes.disliked.length" class="ui-btn ui-btn-quiet mt-1" @click="clearVotes">Clear ratings</button>
    </div>
    <!-- 100 ideas I7: Learn guides you rated (this game) -->
    <div class="mb-4">
      <div class="text-gray-400 mb-1">Learn guides you rated, this game (the thumbs under each guide)</div>
      <div v-if="!guideRated.liked.length && !guideRated.disliked.length" class="text-gray-500">None yet.</div>
      <div v-if="guideRated.liked.length"><i class="fas fa-thumbs-up text-green-400 mr-1" />{{ guideRated.liked.join(', ') }}</div>
      <div v-if="guideRated.disliked.length"><i class="fas fa-thumbs-down text-red-400 mr-1" />{{ guideRated.disliked.join(', ') }}</div>
      <button v-if="guideRated.liked.length || guideRated.disliked.length" class="ui-btn ui-btn-quiet mt-1" @click="clearGuideVotes(guideKey)">Clear ratings</button>
    </div>

    <div class="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-700">
      <ui-toggle :modelValue="!off" @update:modelValue="toggle">Count which tabs I open</ui-toggle>
      <button v-if="!confirmReset" class="ml-auto ui-btn" :disabled="!hasAny" :title="!hasAny ? 'Nothing to reset yet' : undefined" @click="confirmReset = true">
        <i class="fas fa-eraser mr-1" />Clear counts…</button>
      <template v-else>
        <span class="ml-auto text-gray-300">Clear counts for both games?</span>
        <button class="ui-btn" @click="clear">Clear</button>
        <button class="ui-btn" @click="confirmReset = false">Keep</button>
      </template>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, onUnmounted, ref } from 'vue'
import type { Game } from '@ipc/game'
import { Host } from '@/web/background/IPC'
import { VIEWS, subTabsFor } from '../desktop/tabs'
import { isPoe2, POE1_ONLY_VIEWS } from '../desktop/panels'
import { USAGE_KEY, GUIDE_VOTES_KEY, agoText, summarize, usageText, voteLists } from '../usage/usage-stats'
import { ALL_PANELS } from '../desktop/all-panels'
import { loadUsage, resetUsage, setUsageOff, usageOff, panelVotes, clearVotes, guideVotes, loadGuideVotes, clearGuideVotes } from '../usage/usage-track'
import { AppConfig } from '@/web/Config'
import { gameKey } from '../game-storage'
import { useLearnData, guidesFor } from '../learn/learn-store'
import { keepStorage, offerUndo } from '../undo/undo'
import UiToggle from '@/web/ui/UiToggle.vue'

export default defineComponent({
  name: 'Tab usage stats',
  components: { UiToggle },
  inheritAttrs: false,
  setup () {
    const game = ref<Game>(isPoe2() ? 'poe2' : 'poe1')
    // the same colours as GameTag (PoE1 orange, PoE2 teal)
    const games = [
      { id: 'poe1' as const, label: 'PoE1', on: 'bg-orange-900/60 text-orange-200', off: 'text-orange-300/70 hover:text-orange-200' },
      { id: 'poe2' as const, label: 'PoE2', on: 'bg-teal-900/60 text-teal-200', off: 'text-teal-300/70 hover:text-teal-200' }
    ]
    const stats = ref(loadUsage())
    const onStorage = (e: StorageEvent) => { if (e.key === USAGE_KEY || e.key == null) stats.value = loadUsage() }
    window.addEventListener('storage', onStorage)
    // this window's own counts (storage events only come from other windows)
    // idea 39: not while the window is hidden
    const timer = setInterval(() => { if (!document.hidden) stats.value = loadUsage() }, 5000)
    onUnmounted(() => { window.removeEventListener('storage', onStorage); clearInterval(timer) })

    const tabs = computed(() => VIEWS
      .filter(v => game.value !== 'poe2' || !POE1_ONLY_VIEWS.has(v.key))
      .map(v => ({ key: v.key, label: v.label, subs: subTabsFor(v.key, game.value) })))
    const summary = computed(() => summarize(stats.value, game.value, tabs.value))
    // 22 Dec ideas #37
    const votes = computed(() => voteLists(panelVotes.value, id => ALL_PANELS.find(p => p.id === id)?.label))
    const guideKey = gameKey(GUIDE_VOTES_KEY)
    loadGuideVotes(guideKey)
    const learn = useLearnData(AppConfig().game === 'poe2' ? 'poe2' : 'poe1')
    const guideRated = computed(() => voteLists(guideVotes.value, id => guidesFor(learn.value).find(g => g.id === id)?.title))
    const opened = computed(() => summary.value.rows.filter(r => r.count))
    const max = computed(() => Math.max(1, ...summary.value.rows.map(r => r.count)))
    const hasAny = computed(() => Object.keys(stats.value.counts).length > 0)
    const sinceText = computed(() => {
      if (!summary.value.total) return ''
      const d = new Date(summary.value.since)
      return `Since ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${summary.value.total} opens`
    })

    const copied = ref(false)
    // same way as Settings → Phone and other devices (works in the overlay's Settings too)
    function copy () {
      Host.sendEvent({ name: 'CLIENT->MAIN::write-clipboard', payload: { text: usageText(summary.value, game.value, Date.now()) } })
      copied.value = true
      setTimeout(() => { copied.value = false }, 1500)
    }
    const confirmReset = ref(false)
    function clear () {
      const restore = keepStorage([USAGE_KEY])
      offerUndo('Tab counts cleared', () => { restore(); stats.value = loadUsage() })
      resetUsage()
      stats.value = loadUsage()
      confirmReset.value = false
    }

    return {
      votes,
      guideRated,
      guideKey,
      clearGuideVotes,
      clearVotes,
      game,
      games,
      summary,
      opened,
      hasAny,
      sinceText,
      copied,
      copy,
      confirmReset,
      clear,
      off: usageOff,
      toggle: (on: boolean) => setUsageOff(!on),
      pct: (n: number) => `${Math.round(100 * n / max.value)}%`,
      ago: (t: number | null) => agoText(t, Date.now())
    }
  }
})
</script>

<style scoped>
.usage-row {
  display: grid;
  grid-template-columns: minmax(7rem, 11rem) 1fr 3rem 5rem;
  align-items: center;
  column-gap: 0.75rem;
}
.usage-sub { padding-left: 1rem; font-size: 0.75rem; line-height: 1.4; }
.usage-bar { display: block; height: 0.375rem; border-radius: 9999px; background: rgb(255 255 255 / 0.06); overflow: hidden; }
.usage-bar > span { display: block; height: 100%; border-radius: inherit; background: rgb(var(--accent, 59 130 246)); }
.usage-bar-sub > span { background: rgb(var(--accent, 59 130 246) / 0.5); }
</style>
