<template>
  <!-- Deathloom fork: Path of Building settings. One card per game, same rows in the same
       order; a row that only one game has says so in the other card. Hotkeys are in
       Hotkeys, panel placement in Panels, startup and updates in General. -->
  <div class="max-w-2xl p-2 flex flex-col gap-4">
    <div>
      <div class="flex items-center gap-2">
        <ui-toggle v-model="pob.enabled">Show build impact when price-checking</ui-toggle>
        <GameTag game="both" />
      </div>
      <div class="setting-help">
        Runs Path of Building in the background and shows what an item does to your active build
        (the same numbers as PoB's item tooltip). Uses the Path of Building below for the game you're playing.
      </div>
    </div>

    <!-- 22 Dec idea 18: defence drift warning on the Build panel -->
    <div>
      <div class="flex items-center gap-2">
        <span>Warn when a new version of a build has weaker defences</span>
        <GameTag game="both" />
        <select v-model.number="driftPct" class="p-1 rounded bg-gray-700 ml-auto" aria-label="Warn when defences drop by">
          <option v-for="c of driftChoices" :key="c" :value="c">{{ c ? `${c}% or more` : 'Off' }}</option>
        </select>
      </div>
      <div class="setting-help">
        When a build you load again in Path of Building has less life, energy shield, effective HP or max hit by this much
        (or resistances by this many points, or a capped resistance falls below 75%), the Build panel says what dropped.
      </div>
    </div>

    <!-- ===== PoE1 ===== -->
    <section class="rounded bg-gray-900 p-2 flex flex-col gap-3" aria-label="Path of Building (PoE1)">
      <header class="flex items-center gap-2">
        <i class="fas fa-hammer" />
        <span class="font-medium">Path of Building (PoE1)</span>
        <GameTag game="poe1" />
        <span v-if="!poe2" class="text-gray-500 text-sm">playing now</span>
        <button type="button" class="ui-btn ml-auto" @click="openPob1">Open</button>
      </header>

      <div>
        <div class="mb-1">Path of Building folder</div>
        <div class="flex gap-1">
          <input v-model.trim="pob.pobDir"
          class="rounded bg-gray-800 px-1 flex-1 min-w-0 font-sans placeholder:text-gray-600 placeholder:italic" :placeholder="defaults.pobDir ? `Default: ${defaults.pobDir}` : 'e.g. C:\\Games\\PathOfBuilding'">
          <button type="button" @click="browsePobDir" class="ui-btn shrink-0">Browse…</button>
        </div>
        <div class="setting-help">
          The folder that contains <code>src</code> and <code>runtime\PoBHeadless.exe</code>.
          Leave empty to use Orbhoarder's own Path of Building (PoE1): downloaded once, keeps itself up to date.
        </div>
        <PobInstallStatus v-if="!pob.pobDir" class="mt-2" />
      </div>

      <div>
        <div class="mb-1">Builds folder</div>
        <div class="flex gap-1">
          <input v-model.trim="pob.buildsDir"
          class="rounded bg-gray-800 px-1 flex-1 min-w-0 font-sans placeholder:text-gray-600 placeholder:italic" :placeholder="defaults.buildsDir ? `Default: ${defaults.buildsDir}` : 'e.g. C:\\Games\\poe-builds\\poe1'">
          <button type="button" @click="browseBuildsDir" class="ui-btn shrink-0">Browse…</button>
        </div>
        <div class="setting-help">Leave empty to use the folder Path of Building (PoE1) saves and syncs builds in.</div>
      </div>

      <div>
        <div class="mb-1">Player folder</div>
        <div class="flex gap-1">
          <input v-model.trim="pob.player"
          class="rounded bg-gray-800 px-1 flex-1 min-w-0 font-sans placeholder:text-gray-600 placeholder:italic" :placeholder="defaults.player ? `Default: ${defaults.player}` : 'empty: the builds folder itself'">
          <button type="button" @click="browsePlayer" class="ui-btn shrink-0">Browse…</button>
        </div>
        <div class="setting-help">
          Your own folder inside the builds folder; its <code>active.txt</code> names the build to compare against.
          Leave empty to use Player folder from build sharing (Build → Build sync), or the builds folder itself if you don't share builds.
        </div>
      </div>

      <div>
        <div class="mb-1">Copy builds from another Path of Building</div>
        <div class="setting-help mt-0 mb-2">
          <template v-if="existingPob">Found {{ existingPob.count }} build{{ existingPob.count === 1 ? '' : 's' }} in
            <span class="break-all text-gray-400">{{ existingPob.buildsDir }}</span>.</template>
          <template v-else>No other Path of Building (PoE1) found in Documents. Pick its builds folder yourself.</template>
          Copied into your PoE1 builds{{ defaults.player || pob.player ? ` (folder ${pob.player || defaults.player})` : '' }}; the originals stay
          where they are, builds with the same name are skipped.
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="ui-btn" :disabled="copying || !existingPob" :title="copying ? 'Copying…' : !existingPob ? 'No Path of Building install found to copy from' : undefined" @click="copyBuilds()">{{ copying ? 'Copying…' : 'Copy builds' }}</button>
          <button type="button" class="ui-btn" :disabled="copying" :title="copying ? 'Copying…' : undefined" @click="copyFromFolder">Choose folder…</button>
          <span v-if="copyResult" class="text-sm" :class="copyResult.ok ? 'text-green-500' : 'text-red-400'">{{ copyResult.text }}</span>
        </div>
      </div>

      <div>
        <div class="mb-1 flex items-center gap-2">Open a build <GameTag game="poe2" only /></div>
        <div class="setting-help mt-0">For PoE1, paste a build in Path of Building (PoE1) itself: Import/Export Build.</div>
      </div>

      <div>
        <div class="mb-1 flex items-center gap-2">Build Planner files <GameTag game="poe2" only /></div>
        <div class="setting-help mt-0">PoE1 has no in-game Build Planner.</div>
      </div>
    </section>

    <!-- ===== PoE2 ===== -->
    <section class="rounded bg-gray-900 p-2 flex flex-col gap-3" aria-label="Path of Building (PoE2)">
      <header class="flex items-center gap-2">
        <i class="fas fa-hammer" />
        <span class="font-medium">Path of Building (PoE2)</span>
        <GameTag game="poe2" />
        <span v-if="poe2" class="text-gray-500 text-sm">playing now</span>
        <button type="button" class="ui-btn ml-auto" :disabled="pob2Busy" :title="pob2Busy ? 'Path of Building (PoE2) is busy: wait for it to finish' : undefined" @click="pob2Op('open')">{{ pob2Busy ? 'Downloading…' : 'Open' }}</button>
      </header>

      <div>
        <div class="mb-1">Path of Building folder</div>
        <input :value="defaults.poe2.pobDir" readonly class="w-full rounded bg-gray-800 px-1 font-sans text-gray-400">
        <div class="setting-help">
          Always Orbhoarder's own Path of Building (PoE2), based on the official one and kept in step with it; it can't be changed.
          <template v-if="pob2">{{ pob2.version ? `Version ${pob2.version}.` : `Version ${pob2.pinned} downloads the first time you open it (about 420 MB).` }}</template>
        </div>
        <template v-if="pob2Busy && pob2">
          <div class="h-2 rounded bg-gray-700 overflow-hidden mt-1">
            <div class="h-full bg-blue-500 transition-all" :style="{ width: pob2Pct + '%' }" />
          </div>
          <div class="text-gray-400 text-sm">{{ pob2.message || `${pob2.done} of ${pob2.total} files` }}</div>
        </template>
        <div v-else-if="pob2?.error" class="text-red-400 text-sm mt-1 break-all">{{ pob2.error }}</div>
        <div v-else-if="pob2?.message" class="text-green-500 text-sm mt-1">{{ pob2.message }}</div>
        <!-- 22 Dec 2026: the same Check files as PoE1 (hashes every file, fixes damaged or missing ones) -->
        <div v-if="pob2?.state === 'ready' && pob2.version && !pob2Busy" class="flex items-center gap-2 mt-1">
          <span class="text-sm"><i class="fas fa-check text-green-500 mr-1" />Path of Building (PoE2) {{ pob2.version }} is ready</span>
          <button type="button" class="ui-btn ml-auto" title="Checks every file and fixes damaged or missing ones" @click="pob2Op('repair')">Check files</button>
        </div>
      </div>

      <div>
        <div class="mb-1">Builds folder</div>
        <input :value="defaults.poe2.buildsDir" readonly class="w-full rounded bg-gray-800 px-1 font-sans text-gray-400">
        <div class="setting-help">
          The folder Path of Building (PoE2) saves and syncs builds in, shared with any PoB for PoE2 you already have.
          To move it, change Build save path in Path of Building (PoE2)'s Options.
        </div>
      </div>

      <div>
        <div class="mb-1">Player folder</div>
        <input :value="defaults.poe2.player || '(not set)'" readonly class="w-full rounded bg-gray-800 px-1 font-sans text-gray-400">
        <div class="setting-help">
          Your own folder inside the builds folder. Set it with Player folder in Build → Build sync while playing PoE2.
          Until it has a build, the builds folder itself is used.
        </div>
      </div>

      <div>
        <div class="mb-1 flex items-center gap-2">Copy builds from another Path of Building <GameTag game="poe1" only /></div>
        <div class="setting-help mt-0">Not needed for PoE2: Path of Building (PoE2) already uses the builds of any PoB for PoE2 you have.</div>
      </div>

      <div>
        <div class="mb-1">Open a build</div>
        <div class="flex gap-1">
          <input v-model.trim="pasted" class="rounded bg-gray-800 px-1 flex-1 min-w-0 font-sans placeholder:text-gray-600 placeholder:italic"
            placeholder="Paste a build link (pobb.in, poe.ninja, maxroll…) or a PoB code" @keydown.enter="importBuild()">
          <button type="button" class="ui-btn shrink-0" :disabled="pob2Busy || !pasted" :title="pob2Busy ? 'Path of Building (PoE2) is busy: wait for it to finish' : !pasted ? 'Paste a build link or code first' : undefined" @click="importBuild()">Open build</button>
        </div>
      </div>

      <div>
        <div class="mb-1">Build Planner files</div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="ui-btn" :disabled="pob2Busy" title="A .build file from the game's Build Planner, or the .zip a Mobalytics guide's &quot;Download Build File&quot; gives"
            @click="pob2Op('importFile')"><i class="fas fa-file-import mr-1" />Open Build Planner file…</button>
          <button type="button" class="ui-btn" :disabled="pob2Busy"
            title="Pick any PoB (PoE2) build file and turn it into Build Planner files. For the build you have picked in Orbhoarder, use the save button next to Build on the Build panel."
            @click="pob2Op('exportFile')"><i class="fas fa-file-export mr-1" />Build file → Build Planner files…</button>
        </div>
        <div class="setting-help">
          Open: a .build or Mobalytics .zip becomes a PoB build in your builds' Imported folder.
          Export: a PoB build becomes in-game Build Planner files in Documents\My Games\Path of Exile 2\BuildPlanner.
        </div>
      </div>
    </section>

    <div class="setting-help mt-0">
      <GameTag game="both" class="mr-1" />
      Comparing with your live character (equipped gear, tree, gems, following the character you play) is
      turned off: GGG's rules don't allow shared apps to read character data from pathofexile.com outside
      its official API. Everything compares with your PoB build. It can come back once GGG reopens app
      registration for its official API.
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, computed, onUnmounted } from 'vue'
import type { Pob2State } from '@ipc/types'
import UiToggle from '@/web/ui/UiToggle.vue'
import GameTag from '@/web/ui/GameTag.vue'
import PobInstallStatus from '@/web/pob/PobInstallStatus.vue'
import { isPoe2 } from '@/web/desktop/panels'
import { configProp } from './utils'
import { Host } from '@/web/background/IPC'
import { usePobConfig } from './pob-config'
import { DRIFT_PCT_CHOICES, DRIFT_PCT_KEY, driftPct as readDriftPct } from '@/web/pob/defence-drift'

export default defineComponent({
  name: 'Path of Building',
  components: { UiToggle, GameTag, PobInstallStatus },
  props: configProp(),
  setup (props) {
    const pob = usePobConfig(() => props.config)

    const driftValue = ref(readDriftPct())
    const driftPct = computed({
      get: () => driftValue.value,
      set: (v: number) => { driftValue.value = v; try { localStorage.setItem(DRIFT_PCT_KEY, String(v)) } catch {} }
    })
    const driftChoices = DRIFT_PCT_CHOICES

    let nextId = 1

    // What empty fields fall back to (bundled PoB, Documents\Orbhoarder\Builds, PoB's sync player)
    const defaults = ref({ pobDir: '', buildsDir: '', player: '', poe2: { pobDir: '', buildsDir: '', player: '' } })
    {
      const requestId = nextId++
      const listener = Host.onEvent('MAIN->CLIENT::pob-defaults', (e) => {
        if (e.requestId !== requestId) return
        listener.abort()
        defaults.value = { pobDir: e.pobDir, buildsDir: e.buildsDir, player: e.player, poe2: e.poe2 ?? defaults.value.poe2 }
      })
      Host.sendEvent({ name: 'CLIENT->MAIN::pob-defaults', payload: { requestId } })
    }
    const buildsDir = () => pob.value.buildsDir || defaults.value.buildsDir
    function pickFolder (title: string, defaultPath: string): Promise<string | null> {
      const requestId = nextId++
      return new Promise((resolve) => {
        const listener = Host.onEvent('MAIN->CLIENT::pob-pick-folder', (e) => {
          if (e.requestId !== requestId) return
          listener.abort()
          resolve(e.path)
        })
        Host.sendEvent({
          name: 'CLIENT->MAIN::pob-pick-folder',
          payload: { requestId, title, defaultPath }
        })
      })
    }

    function joinPath (dir: string, name: string) {
      return dir ? dir.replace(/[\\/]+$/, '') + '\\' + name : name
    }
    function baseName (p: string) {
      return p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? ''
    }

    // Builds of an earlier Path of Building (found in Documents) or a folder the player picks
    const existingPob = ref<{ buildsDir: string, count: number } | null>(null)
    function probeExisting () {
      const requestId = nextId++
      const listener = Host.onEvent('MAIN->CLIENT::pob-setup-probe', (e) => {
        if (e.requestId !== requestId) return
        listener.abort()
        existingPob.value = e.existingPob ?? null
      })
      Host.sendEvent({ name: 'CLIENT->MAIN::pob-setup-probe', payload: { requestId } })
    }
    probeExisting()
    const copying = ref(false)
    const copyResult = ref<{ ok: boolean, text: string } | null>(null)
    function copyBuilds (source?: string) {
      if (copying.value) return
      copying.value = true
      copyResult.value = null
      const requestId = nextId++
      const listener = Host.onEvent('MAIN->CLIENT::pob-copy-builds', (e) => {
        if (e.requestId !== requestId) return
        listener.abort()
        copying.value = false
        copyResult.value = e.ok
          ? { ok: true, text: `Copied ${e.copied ?? 0}${e.skipped ? `, ${e.skipped} already there` : ''}.` }
          : { ok: false, text: e.error ?? 'Copy failed' }
        probeExisting()
      })
      Host.sendEvent({ name: 'CLIENT->MAIN::pob-copy-builds', payload: { requestId, source } })
    }

    // Path of Building (PoE2): download state, Open, a pasted build, Build Planner files
    const pob2 = ref<Pob2State | null>(null)
    const pob2Listener = Host.onEvent('MAIN->CLIENT::pob2-state', (e) => { pob2.value = e })
    onUnmounted(() => { pob2Listener.abort() })
    Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'status' } })
    const pob2Busy = computed(() => pob2.value?.state === 'installing' || pob2.value?.state === 'updating')
    const pasted = ref('')

    return {
      driftPct,
      driftChoices,
      // the "playing now" note on the card of the game being played
      poe2: computed(() => isPoe2()),
      pob2,
      pob2Busy,
      pob2Pct: computed(() => {
        const s = pob2.value
        return s && s.total ? Math.min(100, Math.round(100 * s.done / s.total)) : 0
      }),
      pasted,
      pob2Op (op: 'open' | 'importFile' | 'exportFile' | 'repair') {
        if (op !== 'open' && pob2Busy.value) return
        Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op } })
      },
      importBuild () {
        if (!pasted.value || pob2Busy.value) return
        Host.sendEvent({ name: 'CLIENT->MAIN::pob2', payload: { op: 'import', text: pasted.value } })
        pasted.value = ''
      },
      openPob1 () {
        Host.sendEvent({ name: 'CLIENT->MAIN::user-action', payload: { action: 'open-pob', game: 'poe1' } })
      },
      pob,
      defaults,
      existingPob,
      copying,
      copyResult,
      copyBuilds,
      async copyFromFolder () {
        const picked = await pickFolder('Builds folder of the other Path of Building (PoE1)', existingPob.value?.buildsDir ?? '')
        if (picked) copyBuilds(picked)
      },
      async browsePobDir () {
        const picked = await pickFolder('Path of Building (PoE1) folder', pob.value.pobDir || defaults.value.pobDir)
        if (picked) pob.value.pobDir = picked
      },
      async browseBuildsDir () {
        const picked = await pickFolder('PoE1 builds folder', buildsDir())
        if (picked) pob.value.buildsDir = picked
      },
      async browsePlayer () {
        const player = pob.value.player || defaults.value.player
        const start = player ? joinPath(buildsDir(), player) : buildsDir()
        const picked = await pickFolder('Your PoE1 player folder', start)
        if (!picked) return
        const parent = picked.replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, '')
        // a player folder outside the current builds folder moves the builds folder too
        if (parent.toLowerCase() !== buildsDir().replace(/[\\/]+$/, '').toLowerCase()) {
          pob.value.buildsDir = parent
        }
        pob.value.player = baseName(picked)
      }
    }
  }
})
</script>
