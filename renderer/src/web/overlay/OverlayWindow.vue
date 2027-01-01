<template>
  <div id="overlay-window" class="overflow-hidden relative w-full h-full"
    :style="{ '--game-panel': poePanelWidth.toFixed(4) + 'px' }">
    <!-- <div style="border: 4px solid red; top: 0; left: 0; height: 100%; width: 100%; position: absolute;"></div> -->
    <div style="top: 0; left: 0; height: 100%; width: 100%; position: absolute;"
      :style="{ background: overlayBackground }"
      @click="handleBackgroundClick"></div>
    <template v-for="widget of widgets" :key="widget.wmId">
      <component
        v-show="isVisible(widget.wmId)"
        :config="widget"
        :id="`widget-${widget.wmId}`"
        :is="registry.getWidgetComponent(widget.wmType)" />
    </template>
    <pre v-if="showLogs"
      class="widget-default-style p-4 mx-auto mt-6 overflow-hidden"
      style="max-width: 38rem; z-index: 999; position: absolute; left: 0; right: 0;"
    >{{ logs }}</pre>
    <loading-animation />
    <update-toast />
    <callouts-speaker />
    <WhatsNew :active="overlayActive" />
    <CommandPalette v-model:open="paletteOpen" over-game @pick="pickPlace" />
    <UndoToast />
    <HotkeySheet />
    <div v-if="showEditingNotification"
      class="widget-default-style p-6 bg-blue-600 mx-auto text-center text-base mt-6"
      style="min-width: 30rem; z-index: 998; width: fit-content; position: absolute; left: 0; right: 0;">
      <i18n-t keypath="reopen_settings">
        <span class="bg-blue-800 rounded px-1">{{ overlayKey }}</span>
      </i18n-t>
    </div>
    <!-- <div v-show="!gameFocused && !active">
      <div style="right: 24px; bottom: 24px; position: absolute;" class="bg-red-500 p-2 rounded">Game window is not active</div>
    </div> -->
  </div>
</template>

<script lang="ts">
import { defineComponent, provide, shallowRef, watch, readonly, computed, onMounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Host } from '@/web/background/IPC'
import { Widget, WidgetManager } from './interfaces'
import { registry } from './widget-registry.js'
import { AppConfig, saveConfig, pushHostConfig } from '@/web/Config'
import LoadingAnimation from './LoadingAnimation.vue'
import { initGameSwitch } from '@/web/background/game-switch'
import { initGamepad } from '@/web/gamepad/gamepad-listener'
import UpdateToast from './UpdateToast.vue'
import CalloutsSpeaker from '@/web/callouts/CalloutsSpeaker.vue'
import WhatsNew from '../whats-new/WhatsNew.vue'
import CommandPalette from '../palette/CommandPalette.vue'
import UndoToast from '../undo/UndoToast.vue'
import HotkeySheet from './HotkeySheet.vue'
import { snapshotBeforeUpdate } from '../settings/update-snapshot'
import type { PaletteEntry } from '../palette/palette-index'
// ---
import { usePoeninja } from '@/web/background/Prices'
import { usePoeninja as usePoe2Ninja } from '@/poe2/web/background/Prices'
import { useLeagues } from '@/web/background/Leagues'
import { WARMUP_DELAY_MS, wantsWarmup } from '@/web/background/price-warmup'
import { handleLine } from '@/web/client-log/client-log'

type WMID = Widget['wmId']

export default defineComponent({
  components: {
    LoadingAnimation,
    UpdateToast,
    CalloutsSpeaker,
    WhatsNew,
    CommandPalette,
    UndoToast,
    HotkeySheet
  },
  setup () {
    usePoeninja()
    // backlog #44: settings copy before each update
    snapshotBeforeUpdate()
    // backlog #44: price check used lately? Download prices now, not on the first check
    useLeagues().load().then(() => {
      const game = AppConfig().game === 'poe2' ? 'poe2' : 'poe1'
      if (!Host.isElectron || !wantsWarmup(game)) return
      setTimeout(() => {
        if (game === 'poe2') usePoe2Ninja().queuePricesFetch()
        else usePoeninja().queuePricesFetch()
      }, WARMUP_DELAY_MS)
    }).catch(() => {})

    const active = shallowRef(!Host.isElectron)
    const gameFocused = shallowRef(false)
    const hideUI = shallowRef(false)
    const showEditingNotification = shallowRef(false)
    // Deathloom fork: panel opened by its hotkey from in game: only it shows (hotkey-toggle.ts)
    const soloId = shallowRef<number | null>(null)

    watch(active, (active) => {
      if (active) {
        showEditingNotification.value = false
      }
    })

    // Deathloom fork (4 Dec 2026): Jump to anything over the game; a pick opens the
    // Orbhoarder window there and gives the game its focus back
    const paletteOpen = shallowRef(false)
    Host.onEvent('MAIN->CLIENT::widget-action', (e) => {
      if (e.target === 'command-palette') paletteOpen.value = !paletteOpen.value
    })
    watch(active, (a) => { if (!a) paletteOpen.value = false })
    function pickPlace (e: PaletteEntry) {
      Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-window-view', view: e.go } })
      Host.sendEvent({ name: 'OVERLAY->MAIN::focus-game', payload: undefined })
    }

    const widgets = computed<Widget[]>({
      get () {
        return AppConfig().widgets
      },
      set (value) {
        AppConfig().widgets = value
      }
    })

    window.addEventListener('blur', () => {
      nextTick(() => { saveConfig() })
    })
    window.addEventListener('focus', () => {
      Host.sendEvent({
        name: 'CLIENT->MAIN::used-recently',
        payload: { isOverlay: Host.isElectron }
      })
    })

    Host.onEvent('MAIN->CLIENT::config-changed', () => {
      const widget = topmostOrExclusiveWidget.value
      if (widget.wmType === 'settings') {
        hide(widget.wmId)
      }
    })

    Host.onEvent('MAIN->OVERLAY::focus-change', (state) => {
      active.value = state.overlay
      gameFocused.value = state.game

      if (active.value === false) {
        soloId.value = null
        for (const w of widgets.value) {
          if (w.wmFlags.includes('hide-on-blur')) {
            hide(w.wmId)
          }
        }
      } else {
        for (const w of widgets.value) {
          if (w.wmFlags.includes('hide-on-focus')) {
            hide(w.wmId)
          }
        }
      }
    })
    // Deathloom fork (wave 6): Automatic game switch
    initGameSwitch()

    Host.onEvent('MAIN->OVERLAY::visibility', (e) => {
      hideUI.value = !e.isVisible
    })

    Host.onEvent('MAIN->CLIENT::game-log', (e) => {
      for (const line of e.lines) {
        handleLine(line)
      }
    })

    onMounted(() => {
      // 1 Jan 2027 (H9): controller keys (off unless turned on in Settings → Hotkeys)
      if (Host.isElectron) initGamepad()
      nextTick(() => {
        Host.sendEvent({
          name: 'CLIENT->MAIN::used-recently',
          payload: { isOverlay: Host.isElectron }
        })
        pushHostConfig()
      })
    })

    const size = (() => {
      const size = shallowRef({
        width: window.innerWidth,
        height: window.innerHeight
      })
      window.addEventListener('resize', () => {
        size.value = {
          width: window.innerWidth,
          height: window.innerHeight
        }
      })
      return readonly(size)
    })()

    function show (wmId: WMID) {
      bringToTop(wmId)
      const topmostWidget = topmostOrExclusiveWidget.value
      if (topmostWidget.wmZorder === 'exclusive') {
        hide(topmostWidget.wmId)
      }
      const w = widgets.value.find(_ => _.wmId === wmId)!
      w.wmWants = 'show'
      if (soloId.value !== null && soloId.value !== wmId && w.wmZorder !== 'exclusive') soloId.value = null
    }

    function hide (wmId: WMID) {
      widgets.value.find(_ => _.wmId === wmId)!.wmWants = 'hide'
      if (soloId.value === wmId) soloId.value = null
    }

    function solo (wmId: WMID) {
      soloId.value = wmId
    }

    function remove (wmId: WMID) {
      widgets.value = widgets.value.filter(_ => _.wmId !== wmId)
    }

    function setFlag (wmId: WMID, flag: Widget['wmFlags'][number], state: boolean) {
      const widget = AppConfig().widgets.find(_ => _.wmId === wmId)!
      const hasFlag = widget.wmFlags.includes(flag)
      if (state === false && hasFlag === true) {
        widget.wmFlags = widget.wmFlags.filter(_ => _ !== flag)
        return true
      }
      if (state === true && hasFlag === false) {
        widget.wmFlags.push(flag)
        return true
      }
      return false
    }

    function bringToTop (wmId: WMID) {
      if (wmId === topmostWidget.value.wmId) return

      const widget = AppConfig().widgets.find(_ => _.wmId === wmId)!
      if (widget.wmZorder !== 'exclusive') {
        widget.wmZorder = (topmostWidget.value.wmZorder as number) + 1
      }
    }

    function create (wmType: Widget['wmType']) {
      AppConfig().widgets.push({
        wmId: Math.max(0, ...AppConfig().widgets.map(_ => _.wmId)) + 1,
        wmType,
        wmTitle: '',
        wmWants: 'hide',
        wmZorder: null,
        wmFlags: ['uninitialized']
      })
    }

    const visibilityState = computed(() => {
      let showExclusive = AppConfig().widgets
        .find(w => w.wmZorder === 'exclusive' && w.wmWants === 'show')
      if (!active.value && showExclusive && showExclusive.wmFlags.includes('invisible-on-blur')) {
        showExclusive = undefined
      }

      return AppConfig().widgets.map(w => ({
        wmId: w.wmId,
        isVisible:
          hideUI.value ? (active.value && w.wmWants === 'show' && w.wmFlags.includes('ignore-ui-visibility'))
            : !active.value && w.wmFlags.includes('invisible-on-blur') ? false
                : showExclusive ? w === showExclusive
                  : (active.value && soloId.value !== null && w.wmId !== soloId.value &&
                      w.wmFlags.includes('invisible-on-blur')) ? false
                      : w.wmWants === 'show'
      }))
    })

    const topmostWidget = computed<Widget>(() => {
      // guaranteed to always exist because of the 'widget-menu'
      return AppConfig().widgets
        .filter(w => w.wmZorder !== 'exclusive' && w.wmZorder != null)
        .sort((a, b) => (b.wmZorder as number) - (a.wmZorder as number))[0]
    })

    const topmostOrExclusiveWidget = computed<Widget>(() => {
      const showExclusive = AppConfig().widgets
        .find(w => w.wmZorder === 'exclusive' && w.wmWants === 'show')

      return showExclusive || topmostWidget.value
    })

    watch(topmostOrExclusiveWidget, (widget, wasWidget) => {
      showEditingNotification.value = (widget.wmType === 'settings')
      // TODO: hack, should find a better way to save config
      if (wasWidget && wasWidget.wmZorder === 'exclusive' && wasWidget.wmType !== 'settings') {
        saveConfig()
      }
    }, { immediate: false })

    const poePanelWidth = computed(() => {
      if (!Host.isElectron) return 0
      // sidebar is 986px at Wx1600H
      const ratio = 986 / 1600
      return size.value.height * ratio
    })

    provide<WidgetManager>('wm', {
      poePanelWidth,
      size,
      active,
      widgets: computed(() => AppConfig().widgets),
      show,
      hide,
      remove,
      bringToTop,
      create,
      setFlag,
      solo
    })

    function handleBackgroundClick () {
      if (!Host.isElectron) {
        const widget = topmostOrExclusiveWidget.value
        if (widget.wmZorder === 'exclusive') {
          hide(widget.wmId)
        }
      } else if (AppConfig().overlayBackgroundClose) {
        Host.sendEvent({ name: 'OVERLAY->MAIN::focus-game', payload: undefined })
      }
    }

    const overlayBackground = computed<string | undefined>(() => {
      if (!active.value) return undefined
      return AppConfig().overlayBackground
    })

    function isVisible (wmId: Widget['wmId']): boolean {
      return visibilityState.value
        .find(_ => _.wmId === wmId)!
        .isVisible
    }

    document.addEventListener('click', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'file') {
        showEditingNotification.value = true
      }
    })

    function sliceLastLines (text: string, numLines: number) {
      let lfIndex = text.length - 1
      for (let i = 0; i < numLines; i++) {
        lfIndex = text.lastIndexOf('\n', lfIndex - 1)
        if (lfIndex === -1) return text
      }
      return text.slice(lfIndex + 1)
    }

    const { t } = useI18n()

    return {
      t,
      paletteOpen,
      pickPlace,
      poePanelWidth,
      overlayBackground,
      widgets: computed(() => AppConfig().widgets),
      handleBackgroundClick,
      isVisible,
      overlayKey: computed(() => AppConfig().overlayKey),
      overlayActive: active,
      get showLogs () { return !active.value && AppConfig().logKeys },
      logs: computed(() => sliceLastLines(Host.logs.value, 11)),
      showEditingNotification: computed(() => !active.value && showEditingNotification.value),
      registry
    }
  }
})
</script>
