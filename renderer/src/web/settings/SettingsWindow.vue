<template>
<div>
  <div :class="$style.window" class="grow layout-column">
    <AppTitleBar @close="cancel" :title="t('settings.title')" />
    <div class="flex grow min-h-0">
      <div class="pl-2 pt-2 bg-gray-900 flex flex-col gap-1 min-h-0" style="min-width: 10rem;">
        <!-- Deathloom fork (wave R3): grouped pages + search, as in the Orbhoarder window -->
        <SettingsMenu v-if="!configWidget" class="flex-1" :selected="selectedComponent" @select="c => { selectedComponent = c }" />
        <template v-else v-for="item of menuItems">
          <button v-if="item.type === 'menu-item'"
            @click="item.select" :class="[$style['menu-item'], { [$style['active']]: item.isSelected }]">{{ item.name }}</button>
          <div v-else
            class="border-b mx-2 border-gray-800" />
        </template>
        <button v-if="!configWidget"
          :class="$style['quit-btn']" @click="quit">{{ t('app.quit') }}</button>
      </div>
      <div class="text-gray-100 grow layout-column bg-gray-900">
        <div class="grow overflow-y-auto bg-gray-800 rounded-tl">
          <component v-if="configClone"
            :is="selectedComponent" :config="configClone" :configWidget="configWidget" />
        </div>
        <div class="border-t bg-gray-900 border-gray-600 p-2 flex justify-end gap-x-2">
          <!-- Deathloom fork: Save is the main action, tinted with the accent (readable with any theme) -->
          <button @click="save" class="ui-btn ui-btn-primary px-3">{{ t('Save') }}</button>
          <button @click="cancel" class="ui-btn ui-btn-quiet px-3">{{ t('Cancel') }}</button>
        </div>
      </div>
    </div>
  </div>
</div>
</template>

<script lang="ts">
import { SETTINGS_SPEC } from '../overlay/widget-specs'
import { defineComponent, shallowRef, computed, Component, PropType, nextTick, inject, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { AppConfig, updateConfig, saveConfig, pushHostConfig, Config } from '@/web/Config'
import { saveSettingsToAccount } from './settings-sync-store'
import { Host } from '@/web/background/IPC'
import type { Widget, WidgetManager } from '@/web/overlay/interfaces'
import AppTitleBar from '@/web/ui/AppTitlebar.vue'
import SettingsHotkeys from './hotkeys.vue'
import SettingsGeneral from './general.vue'
import SettingsPricecheck from './price-check-page.vue'
import SettingsMaps from './map-mods-page.vue'
import SettingsStashSearch from '../stash-search/stash-search-editor.vue'
import SettingsMenu from './SettingsMenu.vue'
import { SETTINGS_GROUPS, SETTINGS_PAGES, findSettingsPage, settingsPageShown } from './settings-groups'
import { settingsPageRequest } from '../help/help-nav'
import { applyGameSwitch } from '@ipc/game'

function quit () {
  Host.sendEvent({
    name: 'CLIENT->MAIN::user-action',
    payload: { action: 'quit' }
  })
}

export default defineComponent({
  widget: SETTINGS_SPEC,
  components: { AppTitleBar, SettingsMenu },
  props: {
    config: {
      type: Object as PropType<Widget>,
      required: true
    }
  },
  setup (props) {
    const wm = inject<WidgetManager>('wm')!
    const { t } = useI18n()

    nextTick(() => {
      props.config.wmWants = 'hide'
    })

    // UI review 13 Dec 2026: opens on General (game, league, paths: the top of the
    // menu), then on the page you last had open
    const selectedComponent = shallowRef<Component>(lastPage)
    // Deathloom fork: a page asked for by id (About → Credits and licences)
    watch(settingsPageRequest, (id) => {
      if (!id) return
      const page = findSettingsPage(id)
      if (!page) return
      settingsPageRequest.value = null
      // UI review 13 Dec 2026: a page for the other game (Map mods in PoE2) opens General instead
      selectedComponent.value = settingsPageShown(page, AppConfig().game) ? page.component : SettingsGeneral
    })

    const configClone = shallowRef<Config | null>(null)
    // review 12 Dec 2026: the game when Settings opened (an automatic switch while it's
    // open must not be undone by Save)
    let gameAtOpen: Config['game'] | undefined
    watch(() => props.config.wmWants, (wmWants) => {
      if (wmWants === 'show') {
        configClone.value = reactive(JSON.parse(JSON.stringify(AppConfig())))
        gameAtOpen = AppConfig().game
        // a page for the other game (switched since): back to General
        const page = SETTINGS_PAGES.find(p => p.component === selectedComponent.value)
        if (page && !settingsPageShown(page, gameAtOpen)) selectedComponent.value = SettingsGeneral
      } else {
        configClone.value = null
        if (selectedWmId.value != null) {
          selectedWmId.value = null
          selectedComponent.value = lastPage
        }
      }
    })

    const selectedWmId = shallowRef<number | null>(null)
    watch(selectedComponent, (c) => { if (selectedWmId.value == null) lastPage = c })
    const configWidget = computed(() => configClone.value?.widgets.find(w => w.wmId === selectedWmId.value))

    watch(() => props.config.wmFlags, (wmFlags) => {
      const flagStr = wmFlags.find(flag => flag.startsWith('settings::widget='))
      if (flagStr) {
        const _wmId = Number(flagStr.split('=')[1])
        const _widget = wm.widgets.value.find(w => w.wmId === _wmId)!
        selectedWmId.value = _wmId
        selectedComponent.value = menuByType(_widget.wmType)[0][0]
        wm.setFlag(props.config.wmId, flagStr, false)
      }
    }, { deep: true })

    const menuItems = computed(() => flatJoin(
      menuByType(configWidget.value?.wmType)
        .map(group => group.map(component => ({
          name: t(component.name!),
          select () { selectedComponent.value = component },
          isSelected: (selectedComponent.value === component),
          type: 'menu-item' as const
        }))),
      () => ({ type: 'separator' as const })
    ))

    return {
      t,
      save () {
        const clone = configClone.value!
        const live = AppConfig().game
        if (clone.gameMode === 'auto' && live !== gameAtOpen && clone.game === gameAtOpen) applyGameSwitch(clone, live)
        updateConfig(clone)
        saveConfig()
        pushHostConfig()
        // 1 Jan 2027 (idea H7): settings sync, only when turned on
        if (clone.pob?.settingsSync === true) saveSettingsToAccount(clone, true).catch(() => {})

        wm.hide(props.config.wmId)
        // Deathloom fork: saveConfig skips while this (exclusive) window is open,
        // so other windows only got the change when the overlay closed; send it now
        saveConfig()
      },
      cancel () {
        wm.hide(props.config.wmId)
      },
      quit,
      menuItems,
      selectedComponent,
      configClone,
      configWidget
    }
  }
})

function menuByType (type?: string) {
  switch (type) {
    case 'stash-search':
      return [[SettingsStashSearch]]
    // review 12 Dec 2026: the item info keys are only in Hotkeys → Direct shortcuts now
    // UI review 13 Dec 2026: Map mods is PoE1 only
    case 'item-check':
      return AppConfig().game === 'poe2' ? [[SettingsHotkeys]] : [[SettingsHotkeys, SettingsMaps]]
    case 'price-check':
      return [[SettingsPricecheck]]
    default:
      return SETTINGS_GROUPS.map(g => g.pages.filter(p => settingsPageShown(p, AppConfig().game)).map(p => p.component))
  }
}

// the page Settings opens on (kept while the app runs)
let lastPage: Component = SettingsGeneral

function flatJoin<T, J> (arr: T[][], joinEl: () => J) {
  const out: Array<T | J> = []
  for (const nested of arr) {
    out.push(...nested)
    out.push(joinEl())
  }
  return out.slice(0, -1)
}
</script>

<style lang="postcss" module>
.window {
  position: absolute;
  top: 0; bottom: 0; left: 0; right: 0;
  margin: 0 auto;
  max-width: 50rem;
  max-height: 38rem;
  overflow: hidden;
  @apply bg-gray-800;
  @apply rounded-b;
  &:global {
    animation-name: slideInDown;
    animation-duration: 1s;
  }
}

.menu-item {
  text-align: left;
  @apply p-2;
  line-height: 1;
  @apply text-gray-600;
  @apply rounded-l;

  &:hover {
    @apply text-gray-100;
  }

  &.active {
    /* Deathloom fork: picked page readable, with an accent mark */
    @apply text-gray-100;
    @apply bg-gray-800;
    box-shadow: inset 2px 0 0 rgb(var(--accent));
  }
}

.quit-btn {
  @apply text-gray-600;
  @apply border border-gray-800;
  @apply p-1 mt-2 mr-2 rounded;

  &:hover {
    @apply text-red-400;
    @apply border-red-400;
  }
}
</style>
