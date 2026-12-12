<template>
  <widget :config="config" :hideable="false" :removable="false" move-handles="corners" v-slot="{ isEditing }">
    <div class="widget-default-style">
      <div class="p-1 flex gap-1 items-center text-base">
        <template v-for="widget in widgets" :key="widget.wmId">
          <button @click="toggle(widget)" :title="widget.hint"
            :class="widget.wmWants === 'show' ? 'border-gray-500 wm-btn-on' : 'border-gray-800'"
            class="wm-btn bg-gray-800 rounded text-gray-100 p-2 leading-none whitespace-nowrap border"
          >
            <i v-if="widget.icon" class="fas align-bottom" :class="widget.icon" />
            <template v-if="widget.title">{{ widget.title }}</template>
          </button>
        </template>
        <ui-popover>
          <template #target>
            <button class="rounded text-gray-600 px-2 py-1 leading-none" title="Add a widget"><i class="fas fa-ellipsis-h"></i></button>
          </template>
          <template #content>
            <div class="flex flex-col justify-center text-base">
              <div class="text-gray-600 text-sm px-1 select-none whitespace-nowrap">{{ t(':add') }}</div>
              <button v-for="spec in instantiableWidgets" :key="spec.type"
                class="text-left hover:bg-gray-400 rounded px-1 whitespace-nowrap"
                @click="createOfType(spec.type)">{{ t(spec.trNameKey ?? spec.type) }}</button>
            </div>
          </template>
        </ui-popover>
        <!-- Deathloom fork: setup guide + how-to -->
        <button class="rounded px-2 py-1 leading-none text-gray-600 hover:text-gray-100"
          title="Setup guide (run it again)" @click="openSetup"><i class="fas fa-magic"></i></button>
        <button class="rounded px-2 py-1 leading-none" :class="showHelp ? 'text-gray-100' : 'text-gray-600'"
          title="How to use the overlay" @click="showHelp = !showHelp"><i class="fas fa-question-circle"></i></button>
        <!-- Deathloom fork (4 Dec 2026): lights up when something is wrong -->
        <ProblemDot @open-log="openErrorLog" />
      </div>
      <div v-if="showHelp" class="px-2 pb-2 text-sm text-gray-300 leading-snug" style="max-width: 34rem;">
        <div class="text-gray-100 mb-1">How to use it</div>
        <ul class="list-disc pl-4 space-y-0.5">
          <li><b>{{ help.overlayKey }}</b>: open / close the overlay (this bar). Esc closes it too.</li>
          <li><b>{{ help.priceKey }}</b> over an item in game: price check, with what it does to your PoB build.</li>
          <li><b>{{ help.gearKey }}</b> build gear, <b>{{ help.guideKey }}</b> campaign guide, <b>{{ help.tradesKey }}</b> trade companion: show / hide.</li>
          <li><b>{{ help.openPobKey }}</b> opens Path of Building. The buttons on this bar open or close a panel; hover one to see its name.</li>
          <li>Everything else (build sharing, pinned panels, trade buttons, search strings, FAQ) is in the full help below.</li>
        </ul>
        <button class="mt-2 px-2 rounded bg-gray-700 hover:bg-gray-600 text-gray-100" @click="openFullHelp">
          <i class="fas fa-book mr-1"></i>Full help, FAQ and where to get a build (Orbhoarder window)</button>
      </div>
      <div v-if="isEditing" class="text-gray-100 px-2 pb-1 whitespace-nowrap">
        <ui-toggle v-model="config.alwaysShow">{{ t(':always_show') }}</ui-toggle>
      </div>
      <div v-else class="px-1 pb-1">
        <textarea class="px-2 py-1.5 bg-gray-700 rounded resize-none block"
          rows="1" spellcheck="false"
          :placeholder="t(':price_check')" @input="handleItemPaste"></textarea>
      </div>
    </div>
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed, inject, ref } from 'vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import UiPopover from '@/web/ui/Popover.vue'
import { Widget as IWidget, WidgetManager, WidgetMenu, WidgetSpec } from './interfaces'
import { registry, REMOVED_WIDGETS } from './widget-registry'
import { Host } from '@/web/background/IPC'
import Widget from './Widget.vue'
import ProblemDot from '@/web/problems/ProblemDot.vue'
import { useI18nNs } from '@/web/i18n'
import { AppConfig } from '@/web/Config'
import { POE1_ONLY_WIDGETS } from '@ipc/game'
import type { PriceCheckWidget } from './widgets'
import { PANEL_HINTS, PANEL_NAMES, WIDGET_PANEL, widgetOrder, type NamedPanel } from '@/web/desktop/panel-names'

// Deathloom fork: names for the icon-only buttons (shown on hover)
function hintFor (type: string): string | undefined {
  const pob = AppConfig().pob
  const key = (k: string | null | undefined) => k ? ` (${k})` : ''
  const named = (p: NamedPanel, k: string | null | undefined) => `${PANEL_NAMES[p]}: ${PANEL_HINTS[p]}${key(k)}`
  switch (type) {
    case 'settings': return 'Settings'
    case 'item-search': return 'Item search'
    case 'pob-gear': return named('gear', pob?.gearPanelKey)
    case 'campaign-guide': return named('guide', pob?.guideKey)
    case 'trade-companion': return named('trades', pob?.tradesKey)
    case 'market-search': return named('search', pob?.marketSearchKey)
    case 'trade-board': return named('board', pob?.boardKey)
    case 'stash-search': return 'Stash search'
    case 'image-strip': return 'Image strip'
    case 'delve-grid': return 'Delve grid'
    case 'tree-overlay': return `Tree over the game: your build's passives drawn over the game's passive tree${key(pob?.treeOverlayKey)}`
    default: {
      // app review S3: the other panels by their one name (panel-names.ts)
      const p = WIDGET_PANEL[type]
      return p ? named(p, (pob?.panelKeys as Record<string, string | null> | undefined)?.[p]) : undefined
    }
  }
}

export default defineComponent({
  widget: {
    type: 'menu',
    instances: 'single',
    initInstance: (): WidgetMenu => {
      return {
        wmId: 0,
        wmType: 'menu',
        wmTitle: '',
        wmWants: 'show',
        wmZorder: 1,
        wmFlags: ['invisible-on-blur', 'menu::skip'],
        anchor: {
          pos: 'tl',
          x: 5,
          y: 5
        },
        alwaysShow: false
      }
    }
  } satisfies WidgetSpec,
  components: { Widget, UiToggle, UiPopover, ProblemDot },
  props: {
    config: {
      type: Object as PropType<WidgetMenu>,
      required: true
    }
  },
  setup (props) {
    const wm = inject<WidgetManager>('wm')!

    const widgets = computed(() => {
      // app review S3: panels in the order of the window's tabs, then the rest
      return wm.widgets.value.filter(widget =>
        !widget.wmFlags.includes('menu::skip') &&
        // review 12 Dec 2026: PoE1 tools aren't offered while PoE2 is played
        !(AppConfig().game === 'poe2' && POE1_ONLY_WIDGETS.has(widget.wmType)) &&
        (props.config.alwaysShow || (widget.wmWants === 'hide'))
      ).map((widget, i) => ({ widget, i })).sort((a, b) => widgetOrder(a.widget.wmType) - widgetOrder(b.widget.wmType) || a.i - b.i).map(({ widget }) => {
        const regexMatch = widget.wmTitle
          .match(/^(?:\{icon=(?<icon>[^}]+)\}\s*)?(?<title>.*)$/)
        return {
          wmId: widget.wmId,
          wmWants: widget.wmWants,
          hint: hintFor(widget.wmType) ?? (regexMatch?.groups!.title || undefined),
          title: regexMatch?.groups!.title ||
            ((!regexMatch?.groups!.icon) ? `#${widget.wmId}` : undefined),
          icon: regexMatch?.groups!.icon
        }
      })
    })

    const { t } = useI18nNs('widget_menu')

    const showHelp = ref(false)
    function openFullHelp () {
      Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: 'help' } })
    }
    // the problem dot: Settings → Tools (Error log) in the Orbhoarder window
    function openErrorLog () {
      Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: 'settings/tools' } })
    }
    const help = computed(() => {
      const pob = AppConfig().pob
      const pc = AppConfig<PriceCheckWidget>('price-check')
      return {
        overlayKey: AppConfig().overlayKey,
        priceKey: pc?.hotkey ? `${pc.hotkeyHold} + ${pc.hotkey}` : 'the price check hotkey',
        gearKey: pob?.gearPanelKey || 'no hotkey',
        guideKey: pob?.guideKey || 'no hotkey',
        tradesKey: pob?.tradesKey || 'no hotkey',
        openPobKey: pob?.openPobKey || 'No hotkey'
      }
    })

    return {
      t,
      showHelp,
      openFullHelp,
      openErrorLog,
      help,
      widgets,
      instantiableWidgets: computed(() => {
        return registry.widgets
          .filter(({ widget }) => widget.instances === 'multi')
          // Deathloom fork: replaced by other panels (see REMOVED_WIDGETS)
          .filter(({ widget }) => !REMOVED_WIDGETS.has(widget.type))
          .map(({ widget }) => widget)
      }),
      openSetup () {
        const w = wm.widgets.value.find(w => w.wmType === 'setup-guide')
        if (w) wm.show(w.wmId)
      },
      createOfType (type: string) {
        wm.create(type)
      },
      toggle (widget: Pick<IWidget, 'wmId' | 'wmWants'>) {
        if (widget.wmWants === 'hide') {
          wm.show(widget.wmId)
        } else {
          wm.hide(widget.wmId)
        }
      },
      handleItemPaste (e: Event) {
        const target = e.target as HTMLInputElement
        const inputRect = target.getBoundingClientRect()
        Host.selfDispatch({
          name: 'MAIN->CLIENT::item-text',
          payload: {
            clipboard: target.value,
            position: {
              x: window.screenX + inputRect.x + inputRect.width / 2,
              y: window.screenY + inputRect.y + inputRect.height / 2
            },
            focusOverlay: true,
            target: 'price-check'
          }
        })
        target.value = ''
      }
    }
  }
})
</script>
