<template>
  <!-- Deathloom fork: themes and look settings (src/web/appearance.ts) -->
  <div class="max-w-2xl p-2">
    <div class="text-gray-500 text-sm mb-4">
      Changes show straight away in this window; Save applies them to the overlay, the in-game panels and the Orbhoarder window.
    </div>
    <div v-if="isWindow2" class="mb-4 p-2 rounded bg-gray-800">
      <ui-toggle :modelValue="ownLook" @update:modelValue="setOwnLook">This window has its own look</ui-toggle>
      <div class="text-gray-500 text-sm mt-1">{{ ownLook ? 'Changes below only apply to this second window.' : 'Off: this window looks like the main Orbhoarder window.' }}</div>
    </div>

    <div class="mb-4">
      <div class="mb-1 flex items-center gap-2">Theme <GameTag game="both" /></div>
      <div class="flex flex-col items-start gap-0.5 mb-1" role="radiogroup" aria-label="How the theme is chosen">
        <ui-radio v-model="a.themeMode" value="league">Match the current league</ui-radio>
        <ui-radio v-model="a.themeMode" value="seasonal">Seasonal</ui-radio>
        <ui-radio v-model="a.themeMode" value="fixed">Pick a theme</ui-radio>
      </div>
      <div v-if="a.themeMode === 'league'" class="text-gray-500 text-sm mb-2">
        Follows the league picked in Settings → General, for the game you play now ({{ gameName }}).
        <template v-if="currentLeague">The current {{ gameName }} league theme is {{ THEMES[currentLeague.theme].name }}.</template>
        A league without a theme yet uses your picked theme, {{ THEMES[pickedId].name }}.
      </div>
      <div v-if="a.themeMode === 'seasonal'" class="mb-2 p-2 rounded bg-gray-800">
        <div class="flex flex-wrap gap-x-4">
          <ui-radio v-model="a.hemisphere" value="south">Southern hemisphere (summer Dec–Feb)</ui-radio>
          <ui-radio v-model="a.hemisphere" value="north">Northern hemisphere (summer Jun–Aug)</ui-radio>
        </div>
        <ui-toggle v-model="a.holidays" class="mt-1">Holidays for a few days (Valentine's, Easter, Halloween, festive season, New Year)</ui-toggle>
      </div>
      <div v-if="a.themeMode === 'fixed'" class="text-gray-500 text-sm mb-2">Uses the theme you pick below, in both games.</div>

      <!-- live preview of the theme in use: its colours, a heading, text and both kinds of button -->
      <div class="flex items-stretch gap-2 p-2 rounded mb-2 border border-gray-700" :style="{ background: preview.ground }" aria-label="Theme preview">
        <div class="flex flex-col gap-1 justify-center">
          <div class="flex rounded overflow-hidden" :style="{ boxShadow: `0 0 0 1px ${preview.edge}` }">
            <span v-for="sw in preview.swatches" :key="sw.name" class="w-5 h-5" :style="{ background: sw.color }" :title="sw.name" />
          </div>
        </div>
        <div class="flex-1 min-w-0 rounded px-2 py-1" :style="{ background: preview.panel, boxShadow: `inset 0 0 0 1px ${preview.line}` }">
          <div class="text-sm" :style="{ color: preview.line, fontFamily: preview.heading }">{{ preview.name }}</div>
          <div :style="{ color: preview.text }">Divine Orb, 182 chaos</div>
          <div class="text-sm" :style="{ color: preview.muted }">Muted hint text</div>
          <div class="flex gap-2 mt-1">
            <span class="px-2 rounded text-sm" :style="{ background: preview.button, color: preview.buttonText, boxShadow: `inset 0 0 0 1px ${preview.edge}` }">Button</span>
            <span class="px-2 rounded text-sm font-semibold" :style="{ background: preview.accent, color: preview.onAccent }">Main action</span>
          </div>
        </div>
      </div>
      <div class="text-sm mb-1">
        <span class="text-gray-500">Now:</span> {{ active.why }}
        <template v-if="active.next">
          <br><span class="text-gray-500">Changes to</span> {{ THEMES[active.next.id].name }} <span class="text-gray-500">on</span> {{ fmtDate(active.next.date) }}
        </template>
      </div>
      <div class="text-gray-500 text-sm mb-2">The older themes are under Classic themes at the bottom. Covens is now under League themes.</div>

      <template v-for="(s, i) in sections" :key="s.id">
        <div v-if="i === firstClassic" class="mt-3 mb-1 pt-2 border-t border-gray-700 flex items-center gap-2">Classic themes <GameTag game="both" /></div>
        <div v-if="s.themes.length" class="mb-2">
          <div class="text-gray-500 text-sm flex items-center gap-2 mb-0.5">{{ s.name }} <GameTag v-if="!s.classic" :game="s.game" /></div>
          <div class="grid grid-cols-1 gap-1">
            <button v-for="id in s.themes" :key="id" type="button"
              class="flex items-center gap-2 px-2 py-1 rounded text-left"
              :class="[a.theme === id ? 'bg-accent/20 text-gray-100 ring-1 ring-accent/60' : 'bg-gray-800 text-gray-300 hover:bg-gray-700', active.id === id && a.theme !== id ? 'ring-1 ring-accent' : '']"
              @click="pick(id)">
              <span class="flex shrink-0 rounded overflow-hidden border border-gray-600">
                <span v-for="(c, n) in strip(id)" :key="n" class="w-3 h-4" :style="{ background: c }" />
              </span>
              <span class="min-w-0">
                <span class="block">{{ THEMES[id].name }}</span>
                <span v-if="leagueOf[id]" class="block text-xs text-gray-500">{{ leagueOf[id] }}</span>
              </span>
              <span class="ml-auto flex items-center gap-2 shrink-0">
                <span v-if="active.id === id" class="text-xs text-accent">in use</span>
                <GameTag :game="themeGame(id)" />
              </span>
            </button>
          </div>
        </div>
      </template>
      <div class="text-gray-500 text-sm">In Match the current league, the theme you pick is used for a league that has no theme yet. With Seasonal, picking a theme switches to Pick a theme.
        Some themes bring their own font and corners unless you changed those below.</div>
      <ui-toggle v-model="a.decorations" class="mt-1">Theme background decorations in the Orbhoarder window</ui-toggle>
      <div v-if="a.decorations" class="mt-1">
        <div>Decoration strength <span class="text-gray-500">{{ a.decorStrength }}%</span></div>
        <input type="range" min="50" max="300" step="10" v-model.number="a.decorStrength" class="w-full" aria-label="Decoration strength" />
      </div>
      <ui-toggle v-model="a.glass" class="mt-1">Glass panels in the Orbhoarder window (see-through and blurred, so the theme shows)</ui-toggle>
      <div v-if="THEMES[active.id].flat" class="text-gray-500 text-sm">{{ THEMES[active.id].name }} has solid panels for easy reading, so no glass.</div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Animations</div>
      <div class="flex flex-wrap gap-x-4">
        <ui-radio v-model="a.motion" value="full">Full</ui-radio>
        <ui-radio v-model="a.motion" value="subtle">Subtle</ui-radio>
        <ui-radio v-model="a.motion" value="off">Off</ui-radio>
      </div>
      <div class="text-gray-500 text-sm mt-1">{{ a.motion === 'off' ? 'Everything appears instantly.' : a.motion === 'subtle' ? 'Smooth hover and click effects only. Theme backgrounds stay still.' : 'Panels and tabs ease in, new rows slide in, buttons glow when you point at them, and theme backgrounds move slowly in the Orbhoarder window (embers rise, mist drifts, banners sway). Moving backgrounds pause while you play.' }}
        The overlay over the game never has moving backgrounds. Windows' "Show animations" setting off turns all animations off too.</div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Accent colour</div>
      <div class="flex items-center gap-2">
        <ui-toggle :modelValue="a.accent !== ''" @update:modelValue="a.accent = $event ? THEMES[active.id].accent : ''">Own colour</ui-toggle>
        <input v-if="a.accent !== ''" type="color" v-model="a.accent" class="w-10 h-6 bg-transparent cursor-pointer" />
        <span v-else class="text-gray-500 text-sm">theme's accent</span>
      </div>
      <div class="text-gray-500 text-sm mt-1">Used for highlighted buttons, focused fields and links.</div>
    </div>

    <!-- 22 Dec ideas #39 -->
    <div class="mb-4">
      <ui-toggle v-model="a.gameStrip">Game colour strip</ui-toggle>
      <div class="text-gray-500 text-sm mt-1">A thin strip along the top of this window in the game's colour: orange for PoE1, teal for PoE2, as on the game tags. Turn off for the old look.</div>
    </div>

    <div class="mb-4">
      <ui-toggle v-model="a.readableText">Easier-to-read small print</ui-toggle>
      <div class="text-gray-500 text-sm mt-1">Small text (hints, notes, counts) a bit bigger and brighter, in a plain font even when the theme uses Fontin. Turn off for the old look.</div>
    </div>

    <div class="mb-4 flex gap-4">
      <div>
        <div class="mb-1">Font</div>
        <select v-model="a.font" class="p-1 rounded bg-gray-700">
          <option v-for="(f, id) in FONTS" :key="id" :value="id">{{ f.name }}</option>
        </select>
      </div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Text size <span class="text-gray-500">{{ fontSize }} px{{ fontSize === 16 ? ' (normal)' : '' }}</span></div>
      <div class="flex items-center gap-2">
        <span class="text-xs text-gray-500">A</span>
        <input type="range" :min="FONT_MIN" :max="FONT_MAX" step="1" v-model.number="fontSize" class="flex-1" aria-label="Text size" />
        <span class="text-lg text-gray-500">A</span>
        <button v-if="fontSize !== 16" type="button" class="ui-btn ui-btn-quiet px-1 text-sm" @click="fontSize = 16">Normal</button>
      </div>
      <div class="text-gray-500 text-sm mt-1">Everything scales with it: the overlay, the in-game panels and the Orbhoarder window.</div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Spacing</div>
      <div class="flex gap-x-4">
        <ui-radio v-model="density" value="normal">Normal</ui-radio>
        <ui-radio v-model="density" value="compact">Compact</ui-radio>
      </div>
      <div class="text-gray-500 text-sm mt-1">Compact puts less space between rows and around panels, so more fits on a 1080p screen. Text stays the size you set above.</div>
    </div>

    <!-- 22 Dec idea 40 -->
    <div class="mb-4">
      <div class="mb-1 flex items-center gap-2">Large screens <GameTag game="both" /></div>
      <div class="flex gap-x-4">
        <ui-radio v-model="sideBySide" value="off">One sub-tab at a time</ui-radio>
        <ui-radio v-model="sideBySide" value="wide">Two side by side on a wide window</ui-radio>
      </div>
      <div class="text-gray-500 text-sm mt-1">On a 1440p or 4K screen (Orbhoarder window at least {{ SIDE_BY_SIDE_MIN_PX }} pixels wide), tabs with sub-tabs show a second one on the right, with its own picker. Trade and Levelling stay one at a time (their websites can't show twice).</div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Card text size <span class="text-gray-500">{{ cardFontSize ? `${cardFontSize} px` : 'same as the app' }}</span></div>
      <div class="flex items-center gap-2">
        <span class="text-xs text-gray-500">A</span>
        <input type="range" :min="FONT_MIN - 1" :max="FONT_MAX" step="1" :value="cardFontSize || FONT_MIN - 1" class="flex-1" aria-label="Card text size"
          @input="setCardSize(Number(($event.target as HTMLInputElement).value))" />
        <span class="text-lg text-gray-500">A</span>
        <button v-if="cardFontSize" type="button" class="ui-btn ui-btn-quiet px-1 text-sm" @click="setCardSize(0)">Same as the app</button>
      </div>
      <div class="text-gray-500 text-sm mt-1">Only the cards over the game (Conquerors card, zone sheet, death recap, level-up ping). Slide fully left for the same size as the app.</div>
    </div>

    <div class="mb-4">
      <ui-toggle v-model="a.colorBlind">Colour-blind-safe colours</ui-toggle>
      <div class="flex items-center gap-3 text-sm mt-1">
        <span class="text-gray-500">Good / up:</span><span class="w-4 h-3 rounded-sm bg-green-500" /><span class="text-green-400">+12%</span>
        <span class="text-gray-500">Bad / down:</span><span class="w-4 h-3 rounded-sm bg-red-500" /><span class="text-red-400">−8%</span>
      </div>
      <div class="text-gray-500 text-sm mt-1">Green and red become blue and orange everywhere (price trends, warnings, map mods), for red-green colour blindness.</div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Corners</div>
      <div class="flex gap-x-4">
        <ui-radio v-model="a.rounding" :value="0">Square</ui-radio>
        <ui-radio v-model="a.rounding" :value="1">Normal</ui-radio>
        <ui-radio v-model="a.rounding" :value="2">Round</ui-radio>
      </div>
    </div>

    <div class="mb-4">
      <div class="mb-1">Overlay panel opacity <span class="text-gray-500">{{ a.overlayOpacity }}%</span></div>
      <input type="range" min="40" max="100" step="5" v-model.number="a.overlayOpacity" class="w-full" />
      <div class="text-gray-500 text-sm">Lower lets the game show through the overlay's panels.</div>
    </div>

    <div class="mb-2 pt-2 border-t border-gray-700">Orbhoarder window</div>
    <div class="mb-2">
      <div class="flex gap-x-4">
        <ui-radio v-model="a.windowBg" value="theme">Theme</ui-radio>
        <ui-radio v-model="a.windowBg" value="color">Colour</ui-radio>
        <ui-radio v-model="a.windowBg" value="image">Picture</ui-radio>
      </div>
    </div>
    <div v-if="a.windowBg === 'color'" class="mb-2">
      <input type="color" v-model="a.windowBgColor" class="w-10 h-6 bg-transparent cursor-pointer" />
    </div>
    <div v-if="a.windowBg === 'image'" class="mb-2">
      <div class="flex items-center gap-2 mb-2">
        <button type="button" class="ui-btn" @click="pickImage">Choose picture…</button>
        <span class="text-gray-500 text-sm truncate">{{ a.windowBgImage ? 'Picture set' : 'No picture yet' }}</span>
        <input ref="fileEl" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" @change="onFile" />
      </div>
      <div v-if="error" class="text-red-400 text-sm mb-2">{{ error }}</div>
      <div class="mb-1">Darken picture <span class="text-gray-500">{{ a.windowBgDim }}%</span></div>
      <input type="range" min="0" max="90" step="5" v-model.number="a.windowBgDim" class="w-full" />
    </div>
    <div class="mb-4">
      <div class="mb-1">Window panel opacity <span class="text-gray-500">{{ a.windowOpacity }}%</span></div>
      <input type="range" min="40" max="100" step="5" v-model.number="a.windowOpacity" class="w-full" />
      <div class="text-gray-500 text-sm">Lower lets the background show through the panels.</div>
    </div>

    <button type="button" class="ui-btn" @click="reset">Reset to defaults</button>
  </div>
</template>

<script lang="ts">
import { SIDE_BY_SIDE_MIN_PX } from '@/web/desktop/side-by-side'
import { defineComponent, computed, watch, onUnmounted, shallowRef, type PropType } from 'vue'
import UiRadio from '@/web/ui/UiRadio.vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import { AppConfig, surfaceAppearance, type Config } from '@/web/Config'
import { Host } from '@/web/background/IPC'
import GameTag from '@/web/ui/GameTag.vue'
import { asGame } from '@ipc/game'
import {
  THEMES, FONTS, LEAGUE_THEMES, applyAppearance, defaultAppearance, resolveTheme, themeSections, themeGame,
  currentLeagueTheme, onAccent, blend, isValidColor, BUTTON_EDGE_ALPHA, FRAMED_EDGE_ALPHA, type ThemeId
} from '@/web/appearance'
import { IS_HUD, IS_DESKTOP, IS_DESKTOP2 } from '@/web/hud/is-hud'
import { configModelValue } from './utils'

const MAX_IMAGE_BYTES = 15_000_000
const FONT_MIN = 12
const FONT_MAX = 24
const SURFACE = IS_HUD ? 'hud' : IS_DESKTOP ? 'desktop' : 'overlay'

export default defineComponent({
  name: 'Appearance',
  components: { UiRadio, UiToggle, GameTag },
  props: {
    config: {
      type: Object as PropType<Config>,
      required: true
    }
  },
  setup (props) {
    // settings edits a copy of the config: preview it, put the saved look back on close
    // second window with its own look: edit that copy instead
    const ownLook = computed(() => IS_DESKTOP2 && props.config.window2Appearance != null)
    const a = computed(() => surfaceAppearance(props.config))
    const game = computed(() => asGame(props.config.game))
    watch([a, game], ([v, g]) => { applyAppearance(v, SURFACE, props.config.leagueId, g) }, { deep: true, immediate: true })
    // text size previews live too; the saved size comes back on close
    watch(() => props.config.fontSize, (px) => {
      if (px >= FONT_MIN && px <= FONT_MAX) document.documentElement.style.fontSize = `${px}px`
    })
    onUnmounted(() => {
      applyAppearance(surfaceAppearance(AppConfig()), SURFACE, AppConfig().leagueId, asGame(AppConfig().game))
      document.documentElement.style.fontSize = `${AppConfig().fontSize}px`
    })
    const active = computed(() => resolveTheme(a.value, props.config.leagueId, game.value))
    // themes overhaul: the game being played first, then the other game, leagues, Classic
    const sections = computed(() => themeSections(game.value))
    const firstClassic = computed(() => sections.value.findIndex(s => s.classic))
    const currentLeague = computed(() => currentLeagueTheme(game.value))
    const pickedId = computed<ThemeId>(() => THEMES[a.value.theme] ? a.value.theme : defaultAppearance().theme)
    // "PoE1 3.30 league: Covens of Umbra" under each league theme
    const leagueOf = Object.fromEntries(LEAGUE_THEMES.map(l =>
      [l.theme, `${l.game === 'poe2' ? 'PoE2' : 'PoE1'} ${l.version} league: ${l.league}`])) as Partial<Record<ThemeId, string>>
    // the preview row: the theme in use with your own accent, if you set one
    const preview = computed(() => {
      const t = THEMES[active.value.id]
      // a custom accent only when it is a real colour (it goes into inline styles)
      const accent = a.value.accent && isValidColor(a.value.accent) ? a.value.accent : t.accent
      const line = t.tokens?.line ?? accent
      const g = t.gray
      // framed themes draw raised buttons with a line-colour edge (theme-decor.css)
      const framed = (t.style ?? '').split(/\s+/).includes('relic')
      return {
        name: t.name,
        ground: t.windowBg,
        panel: g[8],
        button: framed ? g[7] : g[6],
        buttonText: framed ? g[1] : g[2],
        text: g[1],
        muted: g[3],
        line,
        accent,
        onAccent: onAccent(accent, t.windowBg),
        edge: framed ? blend(line, FRAMED_EDGE_ALPHA, g[7]) : blend(g[4], BUTTON_EDGE_ALPHA, g[6]),
        heading: FONTS[t.tokens?.heading ?? 'poe-sc'].css,
        swatches: [
          { name: 'Window', color: t.windowBg },
          { name: 'Panel', color: g[8] },
          { name: 'Raised', color: g[6] },
          { name: 'Muted text', color: g[3] },
          { name: 'Text', color: g[1] },
          { name: 'Accent', color: accent },
          { name: 'Frame', color: line },
          { name: 'Second accent', color: t.tokens?.alt ?? accent }
        ]
      }
    })
    const strip = (id: ThemeId) => {
      const t = THEMES[id]
      return [t.windowBg, t.gray[6], t.gray[3], t.gray[1], t.tokens?.line ?? t.accent, t.accent]
    }

    const fileEl = shallowRef<HTMLInputElement | null>(null)
    const error = shallowRef('')

    return {
      a,
      isWindow2: IS_DESKTOP2,
      ownLook,
      setOwnLook (on: boolean) {
        if (on) props.config.window2Appearance = JSON.parse(JSON.stringify(props.config.appearance))
        else delete props.config.window2Appearance
      },
      THEMES,
      FONTS,
      FONT_MIN,
      FONT_MAX,
      active,
      sections,
      firstClassic,
      currentLeague,
      pickedId,
      leagueOf,
      preview,
      strip,
      themeGame,
      gameName: computed(() => game.value === 'poe2' ? 'PoE2' : 'PoE1'),
      fmtDate: (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
      // UI review 13 Dec 2026: in Match the current league the pick is the fallback theme
      // (leagues without a theme) and league mode stays; Seasonal switches to Pick a theme
      pick (id: ThemeId) {
        a.value.theme = id
        if (a.value.themeMode !== 'league') a.value.themeMode = 'fixed'
      },
      error,
      fileEl,
      fontSize: configModelValue(() => props.config, 'fontSize'),
      density: computed({
        get: () => a.value.density === 'compact' ? 'compact' : 'normal',
        set: (v: 'normal' | 'compact') => { a.value.density = v }
      }),
      sideBySide: computed({
        get: () => a.value.sideBySide === 'wide' ? 'wide' : 'off',
        set: (v: 'off' | 'wide') => { a.value.sideBySide = v }
      }),
      SIDE_BY_SIDE_MIN_PX,
      cardFontSize: computed(() => props.config.cardFontSize ?? 0),
      // fully left (one below the smallest size) = same as the app
      setCardSize (px: number) { props.config.cardFontSize = px < FONT_MIN ? 0 : Math.min(FONT_MAX, px) },
      pickImage () { fileEl.value?.click() },
      async onFile (e: Event) {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) return
        error.value = ''
        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
          error.value = 'Use a PNG, JPG, WebP or GIF picture.'
          return
        }
        if (file.size > MAX_IMAGE_BYTES) {
          error.value = 'That picture is over 15 MB.'
          return
        }
        try {
          const ext = file.type === 'image/jpeg' ? '.jpg' : '.' + file.type.split('/')[1]
          const name = await Host.importFile(new File([file], 'background' + ext, { type: file.type }))
          a.value.windowBgImage = name
        } catch {
          error.value = "Couldn't save the picture."
        }
      },
      reset () {
        if (ownLook.value) {
          props.config.window2Appearance = defaultAppearance()
          return
        }
        props.config.appearance = defaultAppearance()
        props.config.fontSize = 16
        props.config.cardFontSize = 0
      }
    }
  }
})
</script>
