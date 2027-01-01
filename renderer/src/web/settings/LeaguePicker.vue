<template>
  <!-- Deathloom fork (review 12 Dec 2026): the league for prices, trade, Market, Profit
       and the league theme. Was at the top of Settings → Price check; now in General. -->
  <div v-if="otherGame" class="mb-4">
    <div class="flex-1 mb-1">{{ t('league') }}</div>
    <div class="text-gray-500 text-sm">Save to see the {{ config.game === 'poe2' ? 'Path of Exile 2' : 'Path of Exile 1' }} leagues here
      <template v-if="config.leagueId"> (now: {{ config.leagueId }})</template>.</div>
  </div>
  <div class="mb-2" v-else-if="!leagues.error.value">
    <div class="flex-1 mb-1">{{ t('league') }}
      <button class="btn" @click="leagues.load()" :disabled="leagues.isLoading.value" :title="leagues.isLoading.value ? 'Loading the leagues…' : undefined">{{ t('Refresh') }}</button>
    </div>
    <div v-if="leagues.isLoading.value" class="mb-4">
      <i class="fas fa-info-circle text-gray-600"></i> {{ t('app.leagues_loading') }}</div>
    <template v-else-if="leagues.list.value.length">
      <div class="mb-2 flex flex-col gap-1 items-start whitespace-nowrap">
        <ui-radio v-for="league of leagues.list.value" :key="league.id"
          v-model="leagueId" :value="league.id">{{ league.id }}</ui-radio>
      </div>
      <div class="flex gap-x-2 mb-4">
        <div class="text-gray-500">{{ t('settings.private_league') }}</div>
        <input v-model="customLeagueId" placeholder="My League (PL12345)" class="rounded bg-gray-900 px-1 mb-1 flex-1" />
      </div>
    </template>
  </div>
  <ui-error-box v-else class="mb-4">
    <template #name>{{ t('app.leagues_failed') }}</template>
    <p>{{ t('app.leagues_failed_help_alt') }}</p>
    <template #actions>
      <button class="btn" @click="leagues.load()">{{ t('Retry') }}</button>
    </template>
  </ui-error-box>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiRadio from '@/web/ui/UiRadio.vue'
import UiErrorBox from '@/web/ui/UiErrorBox.vue'
import { AppConfig, type Config } from '@/web/Config'
import { useLeagues } from '../background/Leagues'

const props = defineProps<{ config: Config }>()
const { t } = useI18n()
const leagues = useLeagues()

// the game was switched above but not saved yet: the list is still the other game's
const otherGame = computed(() => props.config.game !== AppConfig().game)
const leagueId = computed<Config['leagueId']>({
  get: () => props.config.leagueId,
  set: (value) => { props.config.leagueId = value }
})
const customLeagueId = computed<string>({
  get: () => !leagues.list.value.some(league => league.id === props.config.leagueId)
    ? props.config.leagueId ?? ''
    : '',
  set: (value) => { props.config.leagueId = value }
})
</script>
