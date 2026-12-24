<template>
  <!-- Deathloom fork (new-player mode, 22 Dec 2026): a coaching card over the game while
       Learning mode is on, once per tip and game, when its moment comes up in the game log.
       Read only and click-through; Shift+Space to move or hide it. -->
  <Widget :config="config" move-handles="corners" readonly :removable="false" :inline-edit="false" card>
    <div v-if="tip" class="widget-default-style p-2 text-xs leading-snug overflow-hidden" style="width: 19rem;">
      <div class="text-gray-100 font-semibold mb-1"><i class="fas mr-1 text-accent" :class="tip.icon" />{{ tip.title }}</div>
      <div class="text-gray-300">{{ tip.text }}</div>
      <div class="text-gray-600 mt-1">{{ tip.foot ?? 'Learning mode tip, shown once. Off: Settings → General → Tips.' }}</div>
    </div>
  </Widget>
</template>

<script lang="ts">
import { COACH_CARD_SPEC } from '../overlay/widget-specs'
import type { Widget as WidgetT, Anchor } from '../overlay/widgets'

export default {
  widget: COACH_CARD_SPEC
}
</script>

<script setup lang="ts">
import { inject, onUnmounted, ref, watch } from 'vue'
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { gameKey } from '@/web/game-storage'
import { parseLogLine } from '../companion/game-log'
import { currentChar, loadCharLevels } from '../companion/char-level'
import Widget from '../overlay/Widget.vue'
import type { WidgetManager } from '../overlay/interfaces'
import { loadLearning } from './learning-mode'
import { COACH_SEEN_KEY, MAP_CHECK_KEY, coachFor, mapCheckFor, parseMapCheck, parseSeen, type CoachTip } from './coach'
import { coachOn, mapCheckOn } from './coach-store'
import { loadPlaySession } from '../companion/play-session'

const props = defineProps<{ config: WidgetT & { anchor: Anchor } }>()
const wm = inject<WidgetManager>('wm')!

const SHOW_MS = 20_000
const tip = ref<CoachTip | null>(null)
let applied: 'show' | 'hide' = 'hide'
let hideTimer: ReturnType<typeof setTimeout> | undefined

function set (want: 'show' | 'hide') {
  applied = want
  if (want === 'show' && props.config.wmWants !== 'show') wm.bringToTop(props.config.wmId)
  props.config.wmWants = want
}
props.config.wmWants = 'hide'
watch([() => props.config, () => props.config.wmWants], ([config, wants], [oldConfig]) => {
  // settings saved in another window replace the whole config: keep the state
  if (config !== oldConfig) {
    if (config.wmWants !== applied) config.wmWants = applied
    return
  }
  if (wants === 'hide') applied = 'hide'
})

const game = () => AppConfig().game === 'poe2' ? 'poe2' as const : 'poe1' as const
function me (): string | null { try { return currentChar(loadCharLevels())?.name ?? null } catch { return null } }

function show (t: CoachTip) {
  tip.value = t
  set('show')
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => { if (applied === 'show') set('hide') }, SHOW_MS)
}
// 100 ideas #25, #31: the first map of each play session (its own switch)
function mapCheck (lines: string[]): boolean {
  if (!mapCheckOn()) return false
  for (const line of lines) {
    const ev = parseLogLine(line, AppConfig().language, game())
    if (!ev || ev.type !== 'area') continue
    const state = parseMapCheck(localStorage.getItem(gameKey(MAP_CHECK_KEY)))
    // This session updates from the same lines: give it a moment to start a new session
    const r = mapCheckFor(ev, game(), state, loadPlaySession().start, AppConfig().leagueId ?? '')
    if (!r) continue
    try { localStorage.setItem(gameKey(MAP_CHECK_KEY), JSON.stringify(r.state)) } catch {}
    show(r.tip)
    return true
  }
  return false
}

const sub = Host.onEvent('MAIN->CLIENT::game-log', (e) => {
  if (mapCheck(e.lines)) return
  // Learning mode is read fresh: the switch can change in the Orbhoarder window
  if (!loadLearning().on || !coachOn()) return
  const seen = parseSeen(localStorage.getItem(gameKey(COACH_SEEN_KEY)))
  for (const line of e.lines) {
    const ev = parseLogLine(line, AppConfig().language, game())
    if (!ev) continue
    const t = coachFor(ev, game(), seen, me())
    if (!t) continue
    seen.add(t.id)
    try { localStorage.setItem(gameKey(COACH_SEEN_KEY), JSON.stringify([...seen])) } catch {}
    show(t)
    break
  }
})
onUnmounted(() => { sub.abort(); clearTimeout(hideTimer) })
</script>
