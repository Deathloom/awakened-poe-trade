<template>
  <!-- Deathloom fork: Help, FAQ and where to get a build (Orbhoarder window → Help;
       the overlay's ? links here). Keep it in step with the features. -->
  <div class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm leading-snug">
    <div class="max-w-4xl mx-auto p-4 space-y-5">
      <div class="flex items-center gap-x-3">
        <div class="text-xl text-gray-100"><i class="fas fa-coins text-yellow-500 mr-2" />Orbhoarder help</div>
        <span class="text-gray-500 text-xs">{{ version }}</span>
        <!-- UI review 13 Dec 2026: the first-time tips once more -->
        <button class="ui-btn ui-btn-quiet text-xs" title="Bring back the short first-time tips: each shows once more, one at a time, when you open its tab"
          @click="showTips"><i class="fas fa-lightbulb mr-1" />{{ tipsBack ? 'Tips are back' : 'Show tips again' }}</button>
        <div class="ml-auto flex gap-x-1">
          <button v-for="s of SECTIONS" :key="s.id" class="px-2 rounded text-xs"
            :class="section === s.id ? 'bg-gray-600 text-gray-100' : 'text-gray-400 hover:bg-gray-700'" @click="section = s.id">{{ s.label }}</button>
        </div>
      </div>

      <!-- ===== How to use it (wave S1: generated from the window's tabs, tabs.ts + help-index.ts) ===== -->
      <template v-if="section === 'use'">
        <p class="hint">{{ poe2 ? 'Showing Path of Exile 2.' : 'Showing Path of Exile 1.' }} Switch game in Settings → General and this page follows.
          The <i class="fas fa-question-circle" /> at the top right of every tab opens its part here, and <b>{{ paletteKeyLabel }}</b> (the <i class="fas fa-search" /> at the top) jumps to any tab, tool, panel or setting.</p>
        <section>
          <h2>Hotkeys</h2>
          <table class="text-gray-300">
            <tr v-for="k of keys" :key="k.label"><td class="pr-4 py-0.5 text-yellow-200 whitespace-nowrap">{{ k.key || 'no hotkey' }}</td><td>{{ k.label }}</td></tr>
          </table>
          <p class="hint">Change them in Settings → Hotkeys. Keys for one job each (wiki, loot filter, map scan only…) are under Direct shortcuts there; they're optional because the card's Open as… switch does the same.</p>
        </section>

        <!-- 1 Jan 2027 (E8): controller players -->
        <section id="help-controller">
          <h2>Playing with a controller</h2>
          <ul class="list-disc pl-4 text-gray-300">
            <li><b>Controller keys</b> (Settings → Hotkeys → Controller, off until you turn it on): hold one button and press another to Check the item under the game's cursor, open or close the overlay, or Scan. Xbox and PlayStation controllers both work, with their own button names.</li>
            <li>A suggested layout: hold View (Create on PlayStation), then D-pad up for Check, D-pad down for the overlay, D-pad left for Scan. Change any of them there.</li>
            <li>Works without the mouse: cards that open by themselves (zone, boss, level-up, death recap), the mini bar, price alerts and Windows notifications.</li>
            <li>Needs the mouse or keyboard: clicking inside panels and the price check, typing in searches, and the Orbhoarder window.</li>
          </ul>
        </section>

        <section>
          <h2>Where is what (the Orbhoarder window)</h2>
          <p>A normal window for your second screen with everything in one place. Open it from the tray (double-click), or let it open when the game starts (Settings → General). Click a name to go there.</p>
          <div v-for="v of index" :key="v.key" :id="`help-${v.key}`" class="mt-2 rounded px-2 py-1" :class="{ 'help-hit': hit === v.key }">
            <h3><button class="hover:underline" @click="showMe(v.key)"><i class="fas mr-1 text-gray-400" :class="v.icon" />{{ v.label }}</button></h3>
            <p v-html="v.text" />
            <ul v-if="v.subs.length">
              <li v-for="t of v.subs" :key="t.id" :id="`help-${v.key}/${t.id}`" :class="{ 'help-hit': hit === `${v.key}/${t.id}` }">
                <button class="text-gray-100 font-bold hover:underline" @click="showMe(`${v.key}/${t.id}`)">{{ t.label }}</button>: <span v-html="t.text" /></li>
            </ul>
          </div>
        </section>

        <section id="help-panels">
          <h2>Dashboard panels</h2>
          <p>Edit layout → Add panel puts any of these on the Dashboard. The same names are used in the overlay menu and Settings → Panels and layouts.</p>
          <ul>
            <li v-for="p of panels" :key="p.id"><i class="fas mr-1 text-gray-400" :class="p.icon" /><b>{{ p.label }}</b>: {{ p.text }}</li>
          </ul>
        </section>

        <section>
          <h2>In game</h2>
          <ul>
            <li><b>Panels over the game</b>: switch a panel on under <b>In game</b> in Settings → Panels and layouts → Where panels show.
              Drag them by the top bar, resize from the bottom-right corner. A panel set to click-through can't be dragged while you play: press Shift+Space first.</li>
            <li><b>Panels in the overlay</b>: the overlay menu lists them in the same order as the window's tabs. Hover a panel, click <b>Move</b> and drag one of the corner squares. A panel's hotkey pressed in game shows only that panel; Shift+Space shows the menu and every open panel.</li>
            <li><b>Chat buttons</b> (Whispers and ledger, Market search) copy the command, or send one chat message per click (Settings → Chat and search keys → Chat buttons). Nothing is ever sent by itself.</li>
            <template v-if="!poe2">
              <li><b>Fate reward values</b> (button at the bottom of the Covens cheat sheet): Fate reward types with their poe.ninja price per item, dearest first, and how many copies of a Fate pay.
                GGG doesn't say how many items most rewards give, so the star only means "highest price per item".</li>
              <li><b>Thread planner</b> (League → This league): pick a Thread and how many you put in the map device (1–8) for the guaranteed mods, the 3 / 6 / 8 bonus, the area level the strongest effects need, the cost per map and the atlas notables that help.</li>
              <li><b>Challenges</b> (League → This league): this league's challenges with steps and a tip. Tick them yourself (the app doesn't read your account); saved per league, Hardcore and SSF share the list, Ruthless has its own.</li>
            </template>
          </ul>
        </section>

        <section>
          <h2>Your build</h2>
          <ul>
            <li>Orbhoarder uses your Path of Building build: keep it up to date in PoB (re-import your character, save) and the panels follow.</li>
            <li><b>Loadouts</b>: name PoB trees after a level ("Level 12", "Level 30") and the levelling planner uses them as steps (click a step in Levelling → Levelling guide to switch; it never switches by itself). ⋯ → Edit loadouts and gems → New loadout copies the picked one.</li>
            <li><b>Edit loadouts</b> (window, Build tab → ⋯ → Edit loadouts and gems): rename / copy / delete trees, item sets and skill sets; change gem level, quality and on/off.
              Tree map → <b>Edit</b>: click a passive to take or refund it. The old file is kept in <i>Build backups</i> next to your builds folder.</li>
            <li><b>Manage builds</b> (window, Build tab → ⋯ → Manage builds): rename, move to a folder, duplicate, delete. Deleted builds go to <i>Deleted builds</i> next to your builds folder. The clock button lists <b>earlier versions</b> (kept each time Orbhoarder loads a newly saved copy, last 20, this PC only) and restores one; the current version is kept first, so a restore can be undone.</li>
            <li><b>Sharing</b> (Build → ⋯ → Build sharing, or Build → Build sync): sign in with any Discord account, then builds sync by themselves (deletions too). Builds are encrypted on your PC and a friend sees them only after you approve.</li>
          </ul>
        </section>

        <section v-if="!poe2">
          <h2>Levelling guide</h2>
          <ul>
            <li>Moves on by itself when you enter the next zone on the route (from the game's log file). The arrows fix it by hand.</li>
            <li>Hand-ins show what to pick for your build ("take …") and what to buy after. <span class="tag">optional</span> quests can be hidden with <i class="fas fa-plus-square" />.</li>
            <li>Bandit choice comes from your PoB build's Configuration tab.</li>
            <li><b>Labyrinth</b> (Levelling → Levelling guide, and the Labyrinth panel on the Dashboard): the 12 trials for Normal, Cruel and Merciless, ticked from the game's log (a trial-completed message in that zone, or entering that lab) or by hand with <i class="fas fa-tasks" /> Trials; labs done from Izaro's "Triumphant at last" or entering a higher lab (type it in under Trials if it's behind); and the ascendancy notables your PoB levelling tree adds over the previous tree, minus what the game log shows taken (PoB sets no order, so pick which first). The guide's trial lines get a tick too; its lab banner lists those notables only in the Orbhoarder window (where the build is loaded).</li>

            <li>"crafting recipe: …" lines are crafting bench recipes to pick up in that zone. Click one when you have it: it's crossed out and ticked in Levelling → Recipes, which lists them all by act with the next one on your route. Ticks are by hand (the game log doesn't say) and count for all your characters, like recipes in game.</li>
          </ul>
        </section>
      </template>

      <!-- ===== Tools (wave S1: help-index.ts) ===== -->
      <template v-else-if="section === 'tools'">
        <section id="help-tools">
          <h2>Tools</h2>
          <p>Smaller tools inside the tabs or over the game. Click where it is to go there.</p>
          <div v-for="t of tools" :key="t.id" :id="`help-tool:${t.id}`" class="py-0.5 px-2 rounded" :class="{ 'help-hit': hit === `tool:${t.id}` }">
            <b class="text-gray-100">{{ t.name }}</b>
            <span class="text-xs text-gray-400 ml-1">
              <button v-if="t.where !== 'game'" class="hover:underline text-blue-300" @click="showMe(t.where)">{{ t.whereLabel }}</button>
              <template v-else>in game</template><template v-if="t.how">: {{ t.how }}</template></span>
            <p class="pl-3" v-html="t.text" />
          </div>
        </section>
      </template>

      <!-- ===== Get a build ===== -->

      <template v-else-if="section === 'builds'">
        <section>
          <h2>No build yet? Get one</h2>
          <p>Pick a build guide, copy its Path of Building code or pobb.in link, then paste it in <b>Build → Get a build</b> (or the <i class="fas fa-file-import" /> button in the Build panel).
            {{ poe2 ? 'In PoE2 it opens in Path of Building (PoE2); save it there.' : "It's saved in your builds folder and becomes your active build." }} Links open in your browser. These are the {{ poe2 ? 'PoE2' : 'PoE1' }} sites; switch game in Settings → General for the other list.</p>
          <div class="grid gap-2" style="grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));">
            <button v-for="s of buildSites" :key="s.url" class="site" @click="open(s.url)">
              <div class="text-gray-100"><i class="fas fa-external-link-alt mr-1 text-xs text-gray-500" />{{ s.name }}</div>
              <div class="text-xs text-gray-400">{{ s.what }}</div>
            </button>
          </div>
        </section>
        <section v-if="!poe2">
          <h2>Atlas trees</h2>
          <p>Guides for your atlas passive tree (endgame maps). Paste a guide's pathofexile.com atlas link in Mapping → Atlas tree, or make a ready-made tree there.</p>
          <div class="grid gap-2" style="grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));">
            <button v-for="s of ATLAS_SITES" :key="s.url" class="site" @click="open(s.url)">
              <div class="text-gray-100"><i class="fas fa-external-link-alt mr-1 text-xs text-gray-500" />{{ s.name }}</div>
              <div class="text-xs text-gray-400">{{ s.what }}</div>
            </button>
          </div>
        </section>
      </template>

      <!-- ===== FAQ ===== -->
      <template v-else>
        <section v-for="(f, i) of FAQ" :key="i">
          <h3>{{ f.q }}</h3>
          <p>{{ f.a }}</p>
        </section>
      </template>

      <div class="hint pt-2 border-t border-gray-700">
        Orbhoarder is not affiliated with or endorsed by Grinding Gear Games. Something wrong? Tray icon → Report a problem…
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { DEFAULT_PALETTE_KEY } from '../palette/palette-index'
import { computed, nextTick, ref, watch } from 'vue'
import { HOTKEY_EXTRA_PANELS } from '@/web/desktop/panel-defs'
import { PANEL_NAMES } from '@/web/desktop/panel-names'
import { resetHints } from '@/web/onboarding/hints'
import { POE1_ONLY_PANELS } from '@ipc/game'
import { AppConfig } from '@/web/Config'
import type { PriceCheckWidget } from '@/web/overlay/widgets'
import { Host } from '@/web/background/IPC'

// idea 34: Windows "reduce motion" or Animations: Off also stops smooth scrolling
const lessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('lg-motion-off')
import { buildSitesFor, ATLAS_SITES } from './build-sites'
import { VIEWS, allSubTabs, subTabsFor } from '@/web/desktop/tabs'
import { ALL_PANELS, panelForGame } from '@/web/desktop/all-panels'
import { PANEL_HELP, TAB_HELP, TOOL_HELP, helpText, toolForGame, toolName } from './help-index'
import { helpFocus, showMe } from './help-nav'

const props = defineProps<{ start?: 'use' | 'builds' | 'faq' }>()
const SECTIONS = [
  { id: 'use', label: 'Where is what' },
  { id: 'tools', label: 'Tools' },
  { id: 'builds', label: 'Get a build' },
  { id: 'faq', label: 'FAQ' }
] as const
const section = ref<'use' | 'tools' | 'builds' | 'faq'>(props.start ?? 'use')

const version = computed(() => Host.version.value && !Host.version.value.startsWith('0.0.0') ? `version ${Host.version.value}` : '')

const keys = computed(() => {
  const cfg = AppConfig()
  const pob = cfg.pob
  const pc = AppConfig<PriceCheckWidget>('price-check')
  return [
    { key: cfg.overlayKey, label: 'Open / close the overlay (Esc closes it too)' },
    {
      key: pc?.hotkey ? `${pc.hotkeyHold} + ${pc.hotkey}` : '',
      label: poe2.value
        ? 'Check the item under the mouse: price card (again on a waystone / essence: its mods / info); Open as… on the card for loot filter, board post, wiki, poedb, find similar'
        : 'Check the item under the mouse: price card (again on a map / essence: map check / essence info); Open as… on the card for the rest'
    },
    { key: pc?.hotkeyLocked ?? '', label: 'Check, focused (full window)' },
    { key: pob?.scanKey ?? '', label: 'Scan (Windows): hovered map / waystone mods, else the essence monster' },
    { key: pob?.gearPanelKey, label: PANEL_NAMES.gear },
    { key: pob?.guideKey, label: PANEL_NAMES.guide },
    { key: pob?.tradesKey, label: PANEL_NAMES.trades },
    { key: pob?.marketSearchKey, label: PANEL_NAMES.search },
    { key: pob?.openPobKey, label: 'Open Path of Building' },
    { key: pob?.paletteKey === undefined ? DEFAULT_PALETTE_KEY : (pob.paletteKey ?? ''), label: 'Jump to anything: type a tab, tool, panel or setting (in the Orbhoarder window too)' },
    { key: pob?.hotkeySheetKey ?? '', label: 'Hold over the game for a card of every hotkey (pick it in Settings → Hotkeys)' },
    // panels added in 1.0.63: no hotkey until the player sets one (the ones offered with a
    // panel hotkey; UI review 13 Dec 2026: was every extra panel, All prices included)
    ...HOTKEY_EXTRA_PANELS.filter(p => !(poe2.value && POE1_ONLY_PANELS.has(p.panel))).map(p => ({ key: pob?.panelKeys?.[p.panel] ?? '', label: p.label }))
  ]
})

// wave R4: the active game's build sites
const poe2 = computed(() => AppConfig().game === 'poe2')
const game = computed(() => AppConfig().game)

// wave S1: Where is what, from the same tab lists the window uses
const index = computed(() => VIEWS.map(v => ({
  key: v.key,
  label: v.label,
  icon: v.icon,
  text: helpText(TAB_HELP[v.key], game.value),
  subs: subTabsFor(v.key, game.value).map(t => ({ id: t.id, label: t.label, text: helpText(TAB_HELP[`${v.key}/${t.id}`], game.value) }))
})))
const panels = computed(() => ALL_PANELS.filter(p => panelForGame(p.id, game.value)).map(p => ({ ...p, text: helpText(PANEL_HELP[p.id], game.value) })))
function whereLabel (key: string): string {
  if (key === 'settings') return 'Settings'
  const [view, sub] = key.split('/')
  const v = VIEWS.find(x => x.key === view)?.label ?? view
  const t = sub ? allSubTabs(view).find(x => x.id === sub)?.label : undefined
  return t ? `${v} → ${t}` : v
}
const tools = computed(() => TOOL_HELP.filter(t => toolForGame(t, game.value)).map(t => ({ ...t, name: toolName(t, game.value), text: helpText(t, game.value), whereLabel: whereLabel(t.where) })))
// UI review 13 Dec 2026: Show tips again (first-time tips, onboarding/hints.ts)
const tipsBack = ref(false)
function showTips () {
  resetHints()
  tipsBack.value = true
}
const paletteKeyLabel = computed(() => {
  const k = AppConfig().pob?.paletteKey
  return (k === undefined ? DEFAULT_PALETTE_KEY : k) || 'Jump to anything'
})

// "?" on a tab: open the right section and scroll to that tab's entry
const hit = ref<string | null>(null)
watch(helpFocus, async (key) => {
  if (!key) return
  section.value = key.startsWith('tool:') ? 'tools' : 'use'
  hit.value = key
  helpFocus.value = null
  await nextTick()
  document.getElementById(`help-${key}`)?.scrollIntoView({ block: 'start', behavior: lessMotion() ? 'auto' : 'smooth' })
  setTimeout(() => { if (hit.value === key) hit.value = null }, 2500)
}, { immediate: true })
const buildSites = computed(() => buildSitesFor(AppConfig().game))
function open (url: string) {
  window.open(url)
}

// UI review 13 Dec 2026: per game where the answer differs (computed)
const FAQ = computed(() => [
  { q: 'Can I get banned for using Orbhoarder?', a: 'Orbhoarder is built to stay inside GGG\'s rules for third-party tools: it reads the game\'s log file (Client.txt) and your clipboard, never game memory or game files, never buys or trades by itself, and sends at most one chat command per click. It doesn\'t read your pathofexile.com login. Orbhoarder\'s own features that needed a login or unofficial character data (its stash tracker, live character comparison) were removed; the poe.ninja tab shows poe.ninja\'s own site, signed in on poe.ninja\'s page, and Orbhoarder never reads it. To compare your character, Path of Building imports it when you click Import there.' },
  { q: 'Do I need a Discord or GitHub account?', a: 'No. Everything works without one. A sign-in is only needed for build sync (sharing builds with friends). Sign in under Build → Build sync with any Discord account.' },
  { q: 'Who can see my builds?', a: 'Nobody, until you let them. Your builds are encrypted on your PC before they upload, so neither the sharing service nor whoever runs it can read them. A friend asks with your share code, and sees your builds only after you approve; Remove takes their access away again. The service never stores your Discord ID or name: friends see only the name you choose.' },
  { q: 'Where are my builds and backups?', a: 'Documents\\Orbhoarder\\Builds (your player folder inside it; it was Documents\\Loot Goblin before 22 Dec 2026 and moves by itself). Next to it: "Deleted builds" (builds you or a friend deleted) and "Build backups" (the file as it was before an edit in Loot Goblin).' },
  { q: 'I deleted a build by mistake.', a: 'Copy it back from "Deleted builds" next to your builds folder into your player folder. Sync uploads it again.' },
  {
    q: 'The Levelling guide is on the wrong step.',
    a: poe2.value
      ? 'Use the arrows at the top of the guide. It also catches up by itself when you enter a zone further along the route.'
      : 'Use the arrows at the top of the guide. It also catches up by itself when you enter a zone further along the route. Quests, passives, deaths or act times missing? Levelling → Levelling guide → From the game log → Rebuild from game log reads your whole log again.'
  },
  { q: 'Can I compare my build with a friend\'s?', a: 'Yes. Build → Gear, gems and tree → Gear → ⚖ Compare: both pickers also list every friend\'s builds that build sharing brought to this PC (under their name). Pick yours on the left and theirs on the right, Compare, then Passive tree shows the passives only one of you took (and mastery choices that differ), plus stats, gear and gems. Their files are only read, never changed.' },
  { q: 'How do I compare my character\'s gear with my build?', a: 'Build → Gear, gems and tree → Gear → ⚖ Compare → "Your character vs this build". Make your character\'s file ("My characters/<character name>", once per character, not per build), and in Path of Building open it → Import/Export Build → Import character → your character → Items and Skills → Ctrl+S. Any build you follow compares against it, so renaming or updating the build is fine; the Gems tab uses it too (Equipped from → my character). Then Compare gear: your character on the left (blue), the build you follow on the right (yellow); green + lines are upgrades you still need. Path of Building does the import when you click it (Orbhoarder doesn\'t fetch character data itself), so redo it whenever your gear changes.' },
  { q: 'The trees don\'t move when I allocate passives.', a: 'That\'s on purpose: step along the build with the arrows next to "next" (‹ › one passive, « » five) on the passive tree and the atlas tree. Every panel shows the same step. Atlas ✓✓ jumps to the whole build or to nothing.' },
  { q: 'Can the price check compare an item with my character?', a: 'Yes: the PoB part of the price check has "vs build gear" and "vs character". "vs character" uses your character file (set it up once: Build panel → Gems → Equipped from: my character). It compares the item with the gear in that file, using the build\'s tree and gems. The file is only as new as your last Import character in Path of Building, so after changing gear click Update in PoB, import Items and Skills and save; the price check shows when the file was saved.' },
  { q: 'The price check shows no build impact.', a: 'Check Settings → Path of Building: build impact on, and a build picked in the Build panel. The first check after starting can take a few seconds while Path of Building loads.' },
  { q: 'The Whisper / Hideout button did nothing in game.', a: 'With Chat buttons set to "copy", the command is on your clipboard: press Enter in game, Ctrl+V, Enter. Set it to "send" to have one chat message sent per click.' },
  { q: 'Why does Hideout not take me to the seller?', a: '/hideout name only works when the seller lets visitors in. Most sellers invite you to their party after your whisper. Instant buyout listings use GGG\'s own Travel to Hideout button on the trade site, which Trade buttons open in your browser.' },
  { q: 'Do I have to sign in to the trade site?', a: 'Only for things that need your account on GGG\'s site, like Travel to Hideout for instant buyout. You sign in on GGG\'s own page inside Trade → Trade site; it stays signed in and Orbhoarder never sees the login.' },
  { q: 'The game crashes with panels over it.', a: 'Set the game\'s Display mode to Windowed Fullscreen, and try Solid background (Settings → Panels and layouts → Panels over the game). A crash on PoE 3.30 with Vulkan was fixed by switching the game\'s renderer to DirectX 12.' },
  { q: 'How do updates work?', a: 'Orbhoarder downloads updates by itself and installs them when the game isn\'t running (or click Install now in the window). Path of Building updates itself at the next start. After an update, What\'s new shows what changed.' },
  { q: 'How do I start over?', a: 'Orbhoarder window → Settings → About → Setup guide (or the wand button on the overlay\'s top bar). The Levelling guide\'s ↺ button starts the route again for a new character.' },
  { q: 'Where did the first-time tips go?', a: 'Each tip shows once. Learn → Using Orbhoarder → Show tips again (or Show tips again in Jump to anything) brings them all back.' }
])
</script>

<style scoped>
h2 { @apply text-base text-gray-100 mb-1; }
h3 { @apply text-gray-100 font-bold mb-0.5; }
p { @apply text-gray-300 mb-1; }
ul { @apply list-disc pl-5 space-y-0.5 text-gray-300; }
.hint { @apply text-xs text-gray-500; }
.tag { @apply px-1 rounded bg-indigo-900 text-indigo-200 text-xs; }
.site { @apply text-left p-2 rounded bg-gray-900 hover:bg-gray-700; }
.help-hit { @apply bg-yellow-900/40; transition: background-color 0.6s; }
</style>
