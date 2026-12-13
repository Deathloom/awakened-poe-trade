<template>
  <!-- Deathloom fork (layout review step 4): Friends tab. The group's trade board
       and build sharing (Discord or GitHub sign-in); the phone link is in Settings → Phone and other devices. -->
  <SubTabView view="friends" :tabs="TABS">
    <template #default="{ sub }">
      <TradeBoardBody v-if="sub === 'board'" fill />
      <FriendsActivity v-else-if="sub === 'activity'" />
      <FriendsGroup v-else-if="sub === 'group'" />
      <FriendsGoals v-else-if="sub === 'goals'" />
      <div v-else class="h-full min-h-0 overflow-y-auto rounded bg-gray-800 text-sm">
        <div class="max-w-3xl p-3 space-y-2">
          <div class="text-gray-400">Share builds with your group, PoE1 and PoE2: sign in once with Discord (or GitHub), then builds sync by themselves (deletions too). With Discord and Private sharing on, builds are encrypted on your PC and a friend sees them only after you approve. Shared builds show in Build → Gear, gems and tree → Switch build. The same sign-in opens the Trade board, Group and Goals.</div>
          <BuildSync class="rounded bg-gray-900" />
          <div class="text-gray-500 text-xs"><i class="fas fa-mobile-alt mr-1" />Open this window on your phone: Settings → Phone and other devices.</div>
        </div>
      </div>
    </template>
  </SubTabView>
</template>

<script setup lang="ts">
import SubTabView from './SubTabView.vue'
import { FRIENDS_TABS } from './tabs'
import BuildSync from '../pob/BuildSync.vue'
import FriendsActivity from '../trade-board/FriendsActivity.vue'
import FriendsGroup from '../trade-board/FriendsGroup.vue'
import FriendsGoals from '../trade-board/FriendsGoals.vue'
import { LazyTradeBoardBody as TradeBoardBody } from '../ui/LazyBodies'

const TABS = FRIENDS_TABS
</script>
