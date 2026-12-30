<template>
  <!-- Deathloom fork (30 Dec 2026, ideas A1–A8): milestones earned in the app, and opt-in posts
       in the Orbhoarder Discord server's #milestones channel (off until you turn it on). -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <SettingsCard title="Milestones" game="both" icon="fa-trophy">
      <div class="setting-help mt-0">
        Milestones Orbhoarder has seen for {{ gameName }}, {{ league || 'no league picked' }}, from your levels,
        map runs{{ game === 'poe2' ? ', Conquerors battles' : '' }} and the app version. They stay on this PC unless you share them below.
      </div>
      <div v-if="!earnedHere.length" class="text-gray-400">None yet for this league.</div>
      <ul v-else class="flex flex-col gap-1">
        <li v-for="m of earnedHere" :key="id(m)" class="flex items-center gap-2">
          <i class="fas fa-check text-green-400" />
          <span class="flex-1">{{ label(m.key) }}<span v-if="m.cls" class="text-gray-400"> ({{ m.cls }})</span></span>
          <template v-if="sentIds.has(id(m))">
            <span class="text-gray-500">done</span>
            <!-- 30 Dec 2026: after Remove my posts (or a Don't post), it can go out again -->
            <button v-if="s.settings.share && !s.settings.off.includes(m.key)" class="ui-btn ui-btn-quiet" :disabled="busy" @click="post(m, false)">Post again</button>
          </template>
          <template v-else-if="s.settings.share && !s.settings.off.includes(m.key)">
            <button class="ui-btn ui-btn-primary" :disabled="busy" @click="post(m, false)">Post</button>
            <button v-if="role(m.key)" class="ui-btn" :disabled="busy" :title="`Post and get a code for the ${role(m.key)} role`" @click="post(m, true)">Post + role</button>
            <button class="ui-btn ui-btn-quiet" :disabled="busy" @click="dismiss(m)">Don't post</button>
          </template>
        </li>
      </ul>
      <button class="ui-btn self-start" @click="recheck">Check now</button>
    </SettingsCard>

    <SettingsCard title="Share milestones in Discord" game="both" icon="fa-bullhorn">
      <ui-toggle :modelValue="s.settings.share" @update:modelValue="set({ share: $event })">Post my milestones in the Orbhoarder Discord's #milestones channel</ui-toggle>
      <div class="setting-help">
        Off by default. Needs the Discord sign-in under Settings → Path of Building → Build sharing. Only the milestone, the game,
        the league, and (if you choose below) your class and the name you type leave this PC. Character names, account names,
        wealth and game log lines never do. Posts don't ping anyone, and the service takes at most 5 a day from you.
      </div>
      <template v-if="s.settings.share">
        <div class="flex flex-col gap-1">
          <ui-radio :modelValue="s.settings.mode" value="ask" @update:modelValue="set({ mode: $event })">Ask me: each new milestone waits for a Post press here</ui-radio>
          <ui-radio :modelValue="s.settings.mode" value="auto" @update:modelValue="set({ mode: $event })">Post new ones by themselves</ui-radio>
        </div>
        <div>
          <div class="text-gray-400 mb-1">Which milestones</div>
          <div class="grid grid-cols-2 gap-x-4">
            <ui-checkbox v-for="d of defs" :key="d.key" :modelValue="!s.settings.off.includes(d.key)" @update:modelValue="tick(d.key, $event)">
              {{ d.label }}<span v-if="d.game" class="text-gray-500"> (PoE2)</span>
            </ui-checkbox>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-gray-400">Post as</span>
          <input class="px-1 rounded bg-gray-900 w-48" maxlength="32" placeholder="A player" :value="s.settings.name"
            title="Starts as your Discord name from the sign-in. Type another name, or clear it to post as &quot;A player&quot;."
            @change="set({ name: ($event.target as HTMLInputElement).value.trim(), nameSet: true })">
          <ui-checkbox :modelValue="s.settings.showClass" @update:modelValue="set({ showClass: $event })">Show my class</ui-checkbox>
        </div>
        <div v-if="preview" class="setting-help">Preview: <span class="text-gray-200">{{ preview }}</span></div>
        <div v-if="s.claim" class="bg-gray-800 rounded p-2">
          Your code for the <b>{{ role(s.claim.role) }}</b> role: <code class="select-all">{{ s.claim.code }}</code>.
          In the Orbhoarder Discord, type <code>/claim {{ s.claim.code }}</code> within 30 days. It works once.
          <button class="ui-btn ui-btn-quiet" @click="clearClaim">Hide</button>
        </div>
        <div>
          <ui-toggle :modelValue="s.settings.drops" @update:modelValue="set({ drops: $event })">Show a Share to #drops button on price checks</ui-toggle>
          <div v-if="s.settings.drops" class="flex items-center gap-2 mt-1">
            <span class="text-gray-400">for items worth at least</span>
            <input type="number" min="1" max="1000" class="px-1 rounded bg-gray-900 w-20" :value="s.settings.dropsMin"
              @change="set({ dropsMin: Math.min(1000, Math.max(1, Number(($event.target as HTMLInputElement).value) || 5)) })">
            <span class="text-gray-400">divine</span>
          </div>
          <div class="setting-help">Nothing is posted until you press the button. A post names the item (only items poe.ninja lists, such as uniques and currency) and a value band like "5 to 20 divine", never the exact price. At most 3 a day.</div>
        </div>
        <div>
          <button class="ui-btn" :disabled="busy" @click="removeAll">Remove my posts</button>
          <span class="setting-help ml-1">Takes down every #milestones and #drops post of yours within the hour, and the service forgets them.</span>
        </div>
      </template>
      <div v-if="msg" :class="msgBad ? 'text-red-400' : 'text-green-400'">{{ msg }}</div>
    </SettingsCard>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import UiToggle from '@/web/ui/UiToggle.vue'
import UiRadio from '@/web/ui/UiRadio.vue'
import UiCheckbox from '@/web/ui/UiCheckbox.vue'
import SettingsCard from '@/web/settings/SettingsCard.vue'
import { AppConfig } from '@/web/Config'
import { useLeagues } from '@/web/background/Leagues'
import { MILESTONE_DEFS, defFor, milestoneId, previewLine, waitingToPost, type EarnedMilestone, type MilestoneSettings } from './milestones'
import { milestoneStore, saveMilestones, checkMilestones, postMilestone, dismissMilestone, removeMyPosts } from './milestone-store'

defineOptions({ name: 'Milestones and Discord' })

const s = milestoneStore
const defs = MILESTONE_DEFS
const game = computed(() => AppConfig().game)
const gameName = computed(() => game.value === 'poe2' ? 'PoE2' : 'PoE1')
const league = computed(() => useLeagues().selectedId.value ?? '')
const busy = ref(false)
const msg = ref('')
const msgBad = ref(false)

checkMilestones()

const earnedHere = computed(() => s.value.earned.filter(e => e.game === game.value && e.league === league.value))
const sentIds = computed(() => new Set(s.value.sent))
const preview = computed(() => {
  const m = waitingToPost(s.value)[0] ?? earnedHere.value[0]
  return m ? previewLine(m, s.value.settings) : ''
})
const id = (m: EarnedMilestone) => milestoneId(m)
const label = (k: string) => defFor(k)?.label ?? k
const role = (k: string) => defFor(k)?.role

function set (patch: Partial<MilestoneSettings>) {
  saveMilestones({ ...s.value, settings: { ...s.value.settings, ...patch } })
}
function tick (key: string, on: boolean) {
  const off = s.value.settings.off.filter(k => k !== key)
  set({ off: on ? off : [...off, key] })
}
function recheck () { checkMilestones(); say('Checked.', false) }
function say (text: string, bad: boolean) { msg.value = text; msgBad.value = bad }
async function post (m: EarnedMilestone, withRole: boolean) {
  busy.value = true
  const r = await postMilestone(m, withRole)
  busy.value = false
  say(r.ok ? 'Sent. It shows in #milestones within the hour.' : `Not sent: ${r.reason ?? 'unknown'}`, !r.ok)
}
function dismiss (m: EarnedMilestone) { dismissMilestone(m) }
function clearClaim () { saveMilestones({ ...s.value, claim: undefined }) }
async function removeAll () {
  busy.value = true
  const r = await removeMyPosts()
  busy.value = false
  say(r.ok ? 'Your posts come down within the hour.' : `Couldn't remove them: ${r.reason ?? 'unknown'}`, !r.ok)
}
</script>
