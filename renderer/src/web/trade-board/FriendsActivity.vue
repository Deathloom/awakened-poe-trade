<template>
  <!-- Deathloom fork (N13): Friends → Activity. One line per thing your group did. -->
  <div class="flex flex-col h-full min-h-0 rounded bg-gray-800 text-sm">
    <div class="flex items-baseline px-2 py-1 border-b border-gray-700">
      <span class="lg-head"><i class="fas fa-stream mr-1 text-gray-500" />Friends' activity</span>
      <span class="ml-2 text-gray-500 text-xs">board posts and replies, builds your Pulls brought in</span>
    </div>
    <div class="flex-1 min-h-0 overflow-y-auto px-2 py-1">
      <div v-if="!feed.length" class="text-gray-500 py-2">
        Nothing yet. Posts on the friends' trade board and builds that a Pull (Friends → Build sharing) brings in show
        up here. Sign in under Build sharing (Discord or GitHub) to see your group.
        <button class="ui-btn ml-1" @click="setSub('friends', 'sharing')"><i class="fas fa-cloud" />Open Build sharing</button>
      </div>
      <div v-for="(l, i) of feed" :key="i" class="flex items-baseline gap-x-2 py-0.5 border-b border-gray-700/50">
        <span class="text-gray-500 w-24 shrink-0 text-xs" :title="new Date(l.at).toLocaleString()">{{ agoText(l.at, now) }}</span>
        <i class="fas w-4 text-center text-gray-400 shrink-0" :class="l.icon" />
        <span class="min-w-0 break-words"><span class="text-yellow-300">{{ l.who }}</span> {{ l.text }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useNow } from '@/web/ui/use-now'
import { computed, onUnmounted, shallowRef } from 'vue'
import type { PullChange } from '@ipc/types'
import { Host } from '@/web/background/IPC'
import { useBoard } from './board'
import { friendsFeed, agoText } from './friends-feed'
import { setSub } from '../desktop/view-route'

const { state, listings } = useBoard()
const changes = shallowRef<PullChange[]>([])
const listener = Host.onEvent('MAIN->CLIENT::pob-sync-state', (e) => { changes.value = e.changes ?? [] })
Host.sendEvent({ name: 'CLIENT->MAIN::pob-sync', payload: { op: 'status' } })
const now = useNow(60_000)
onUnmounted(() => { listener.abort() })

const feed = computed(() => friendsFeed(listings.value, changes.value, state.value.login ?? ''))
</script>
