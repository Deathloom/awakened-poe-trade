<template>
  <!-- Deathloom fork: the whole passive tree (desktop window). The build's loadout
       picked above vs the character: pan (drag), zoom (wheel), hover for stats. -->
  <div class="flex flex-col min-h-0 h-full text-sm">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1 text-xs shrink-0">
      <span v-if="alloc" class="text-gray-300">{{ alloc.ascendancy ?? alloc.className }}</span>
      <span v-if="alloc" class="text-gray-500">{{ alloc.points }} points · {{ alloc.ascendancyPoints }} ascendancy</span>
      <!-- Deathloom fork (backlog #36): PoE2 weapon-set point split -->
      <button v-if="wsSplit" class="hover:text-gray-200" :class="wsOn ? 'text-gray-300' : 'text-gray-500'"
        title="PoE2 weapon sets: passives that only work with weapon set 1 or 2 get a coloured ring; the rest work with both. Click to show or hide the rings."
        @click="wsOn = !wsOn"><i class="fas fa-exchange-alt mr-1" />Weapon sets:
        <span :style="{ color: WEAPON_SET_COLOR[1] }">I {{ wsSplit.set1 }}</span> ·
        <span :style="{ color: WEAPON_SET_COLOR[2] }">II {{ wsSplit.set2 }}</span> ·
        both {{ wsSplit.both }}</button>
      <template v-if="fromOn">
        <span><i class="fas fa-circle text-green-500" /> keep ({{ counts.both }})</span>
        <span><i class="fas fa-circle text-orange-400" /> to take ({{ counts.build }})</span>
        <button class="text-red-400 hover:text-red-200" :title="`Passives of the build you switch from that this one doesn't have. ${respec.title} Click for the list.`"
          @click="refundListOpen = !refundListOpen"><i class="fas fa-circle" /> to remove ({{ refundIds.length }})</button>
      </template>
      <template v-else-if="levellingOn && levelPlan">
        <span class="text-gray-400">Levelling: {{ plan?.phases[plan.phase - 1]?.title }}</span>
        <span><i class="fas fa-circle text-green-500" /> stepped past</span>
        <span><i class="fas fa-circle text-cyan-300" /> next ({{ levelPlan.next.length }})</span>
        <tree-stepper v-if="planStep" :pos="planStep.pos" :len="planStep.len" @step="stepPlan" />
        <button v-if="planStep && planStep.pos !== planStep.byLevel" class="ui-btn ui-btn-quiet"
          :title="`Jump to where your level and quest points say you are (${planStep.byLevel}/${planStep.len}, once: it won't follow your level)`"
          @click="jumpToLevel"><i class="fas fa-user-check" />My level</button>
        <span><i class="fas fa-circle text-orange-400" /> later</span>
      </template>
      <template v-else-if="live">
        <span class="text-gray-400">{{ character }}: {{ live.points }} points<template v-if="live.level"> · level {{ live.level }}</template></span>
        <span><i class="fas fa-circle text-green-500" /> have ({{ counts.both }})</span>
        <span><i class="fas fa-circle text-orange-400" /> to take ({{ counts.build }})</span>
        <span><i class="fas fa-circle text-purple-400" /> not in the build ({{ counts.live }})</span>
      </template>
      <span v-else-if="alloc"><i class="fas fa-circle text-yellow-400" /> in the build</span>
      <span class="flex-1" />
      <input v-if="!compact" v-model="search" class="px-1 rounded bg-gray-800 text-gray-200 w-40" placeholder="Search nodes / stats" spellcheck="false">
      <button v-if="alloc || live || levelPlan" class="ui-btn ui-btn-quiet" :title="levelPlan ? 'Zoom to the next passives' : 'Zoom to the passives still to take (or the build)'" :aria-label="levelPlan ? 'Zoom to the next passives' : 'Zoom to the passives still to take (or the build)'" @click="focusTarget"><i class="fas fa-crosshairs" /></button>
      <button v-if="!compact" class="hover:text-gray-200" :class="editMode ? 'text-yellow-300' : 'text-gray-500'"
        title="Edit: click a passive to take it (with the path to it) or refund it (with what hangs off it). Saved to the build file; masteries are picked in Path of Building."
        :disabled="editBusy" @click="editMode = !editMode"><i class="fas fa-pen mr-1" />{{ editMode ? 'Editing' : 'Edit' }}</button>
      <span v-if="editError" class="text-red-400">{{ editError }}</span>
      <button v-if="hasArt" class="ui-btn ui-btn-quiet" :class="{ 'text-yellow-300': artOn }"
        title="Tree art from your Path of Building copy (off: plain background)" aria-label="Tree art from your Path of Building copy (off: plain background)" @click="artOn = !artOn"><i class="fas fa-image" /></button>
      <button v-if="!compact && layout" class="ui-btn ui-btn-quiet" :class="{ 'text-yellow-300': jewelPanel }"
        title="Jewels: a small map of the whole tree with each jewel's socket numbered, and the list (click one to zoom to it)"
        @click="jewelPanel = !jewelPanel"><i class="fas fa-gem" />{{ treeJewelList.length + clusterSubJewels.length || '' }}</button>
      <build-card-button v-if="!compact && activePath && alloc" :path="activePath" :layout="layout" />
      <button class="ui-btn ui-btn-quiet" title="Fit the tree in the window" aria-label="Fit the tree in the window" @click="fit"><i class="fas fa-expand" /></button>
      <button class="ui-btn ui-btn-quiet" title="Reload (and fetch the character again, rate-limited)" aria-label="Reload (and fetch the character again, rate-limited)"
        :disabled="loading" @click="request(true)"><i class="fas fa-sync-alt" :class="{ 'fa-spin': loading }" /></button>
    </div>
    <!-- the fixed "live character is turned off" notice only where it explains a missing view (not over the levelling / switch maps) -->
    <!-- idea 24: no build = one line and where to get one, not the long error -->
    <div v-if="error && error.startsWith('No build yet')" class="px-2 pb-1 text-xs" :title="error"><div class="text-gray-300 mb-1">No build yet: the tree shows your passives once you have one.</div><GetABuild compact /></div>
    <div v-else-if="error" class="px-2 text-gray-400">{{ error }}</div>
    <div v-else-if="liveError && !levelPlan && !fromOn" class="px-2 pb-1 text-xs text-gray-500">{{ liveError }}</div>
    <div v-if="!compact && alloc && otherBuilds.length" class="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 pb-1 text-xs shrink-0">
      <span class="text-gray-400" title="Moving on from another build? Pick it: passives only in that one turn red (refund them), the ones in both stay green. Fills in by itself when you switch your active build.">Switching from</span>
      <select class="rounded bg-gray-800 px-1 max-w-[16rem]" :value="fromPath ?? ''" @change="setFrom(($event.target as HTMLSelectElement).value || null)">
        <option value="">nothing</option>
        <option v-for="b of otherBuilds" :key="b" :value="b">{{ b.replace(/\.xml$/i, '').replace(/\\/g, '/') }}</option>
      </select>
      <span v-if="fromOn" class="text-gray-500" :title="respec.title">{{ refundIds.length }} to remove ({{ respec.text }}), {{ counts.build }} to take</span>
      <span v-else-if="fromError" class="text-red-400">{{ fromError }}</span>
    </div>
    <div v-if="fromOn && refundListOpen && refundIds.length" class="px-2 pb-1 text-xs shrink-0 max-h-24 overflow-y-auto">
      <span class="text-gray-400">Refund, outermost first (click to show): </span>
      <button v-for="(id, i) of refundIds" :key="id" class="mr-2 text-red-300 hover:text-red-100" @click="zoomTo([id])">{{ i + 1 }}. {{ byId.get(id)?.[6] || 'Passive' }}</button>
    </div>
    <div v-if="!compact && alloc && (alloc.clusterNodes || live?.clusterNodes)" class="px-2 pb-1 text-xs text-gray-600">
      Cluster jewel passives are not drawn ({{ alloc.clusterNodes }} in the build<template v-if="live">, {{ live.clusterNodes }} on the character</template>); the six-sided sockets are the ones that take cluster jewels.
    </div>
    <div ref="boxRef" class="relative flex-1 min-h-0 rounded overflow-hidden" :style="{ background: '#1a2232', minHeight: compact ? '12rem' : '20rem' }"
      @wheel.prevent="onWheel" @mousedown="onDown" @mousemove="onMove" @mouseleave="hover = null" @dblclick="fit">
      <canvas ref="canvasRef" class="absolute inset-0" :style="{ cursor: dragging ? 'grabbing' : 'grab' }" />
      <!-- Deathloom fork (4 Dec 2026): who laid the tree out; GGG's data export needs the notice -->
      <div v-if="!compact && layout" class="absolute right-2 bottom-1 z-10 pointer-events-none text-[10px] text-gray-500">{{ source === 'ggg' ? "Tree data from GGG's passive tree export. Not affiliated with or endorsed by Grinding Gear Games." : 'Tree layout from Path of Building.' }}</div>
      <div v-if="!layout && loading" class="absolute inset-0 flex items-center justify-center text-gray-500">Loading the tree from Path of Building…</div>
      <!-- Deathloom fork (Gerhard 1 Dec): where the jewels sit, like PoB's jewel tooltip map -->
      <div v-if="showJewels" class="absolute left-2 bottom-2 z-10 flex items-end gap-2" @mousedown.stop @wheel.stop @mousemove.stop @dblclick.stop @mouseenter="hover = null">
        <canvas ref="miniRef" class="rounded border border-gray-700 cursor-pointer shrink-0" :style="{ width: `${MINI}px`, height: `${MINI}px` }"
          title="The whole tree: the box is what you see, numbers are your jewels. Click to look there." @click="miniClick" />
        <div v-if="treeJewelList.length || clusterSubJewels.length" class="max-h-40 overflow-y-auto rounded bg-gray-900/90 border border-gray-700 px-2 py-1 text-xs max-w-[16rem]">
          <div class="text-gray-400 pb-px">Jewels in the build</div>
          <button v-for="(j, i) of treeJewelList" :key="j.node" class="flex items-center gap-1 w-full text-left rounded hover:bg-gray-800"
            :title="[j.base, ...j.mods].filter(Boolean).join('\n')" @click="zoomTo([j.node])"
            @mouseenter="setHoverJewel(j.node)" @mouseleave="setHoverJewel(null)">
            <span class="inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold text-gray-900 shrink-0" :style="{ background: jewelColor(j) }">{{ i + 1 }}</span>
            <span class="truncate" :style="{ color: jewelColor(j) }">{{ j.name }}</span>
            <span v-if="j.cluster" class="text-gray-500 shrink-0">cluster</span>
          </button>
          <template v-if="clusterSubJewels.length">
            <div class="text-gray-500 pt-px" title="Socketed in a cluster jewel: those passives aren't on this map">On cluster jewels</div>
            <div v-for="j of clusterSubJewels" :key="j.node" class="truncate pl-5" :style="{ color: jewelColor(j) }"
              :title="[j.base, ...j.mods].filter(Boolean).join('\n')">{{ j.name }}</div>
          </template>
        </div>
      </div>
      <div v-if="hover" class="absolute pointer-events-none z-10 max-w-xs px-2 py-1 rounded bg-gray-800 border border-gray-600 text-xs shadow"
        :style="tipStyle">
        <div class="text-gray-100 font-bold">{{ hover.name || 'Passive' }}</div>
        <template v-if="hover.jewel">
          <div class="font-bold" :style="{ color: jewelColor(hover.jewel) }">{{ hover.jewel.name }}</div>
          <div v-if="hover.jewel.base && hover.jewel.base !== hover.jewel.name" class="text-gray-400">{{ hover.jewel.base }}</div>
          <div v-for="(line, i) of hover.jewel.mods" :key="`j${i}`" class="text-blue-300">{{ line }}</div>
        </template>
        <div v-else-if="hover.socket" class="text-gray-500">{{ hover.socket }}</div>
        <div v-for="(line, i) of hover.stats" :key="i" class="text-blue-300">{{ line }}</div>
        <div v-if="hover.buildEffect" class="text-purple-300">Build: {{ hover.buildEffect }}</div>
        <div v-if="hover.liveEffect" class="text-purple-300">Yours: {{ hover.liveEffect }}</div>
        <div v-if="hover.weaponSet" :style="{ color: WEAPON_SET_COLOR[hover.weaponSet] }">{{ weaponSetLabel(hover.weaponSet) }}</div>
        <div class="pt-px" :class="hover.statusClass">{{ hover.status }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PobTreeAlloc, PobTreeArt, PobTreeJewel, PobTreeMapLayout, PobTreeMapNode } from '@ipc/types'
import { groupDiscs, paintBackdrop, paintGroupDiscs } from '../ui/tree-paint'
import { currentPlan as plan, planStep, stepPlan as stepPlanStore, jumpPlanToLevel, treeLayout } from './plan-store'
import TreeStepper from '../ui/TreeStepper.vue'
import BuildCardButton from './BuildCardButton.vue'
import GetABuild from './GetABuild.vue'
import { AppConfig } from '@/web/Config'
import { usePoeninja } from '@/web/background/Prices'
import { respecCost } from './respec'
import { weaponSetSplit, weaponSetLabel, WEAPON_SET_COLOR, type WeaponSet } from './weapon-sets'

const props = defineProps<{
  // levelling view: colours from the levelling plan (taken / next / later) and
  // zoom to the next passives (Orbhoarder window)
  levelling?: boolean
  // smaller header (All tab)
  compact?: boolean
}>()
const levellingOn = computed(() => props.levelling === true)
// Deathloom fork (backlog #20): what the refunds cost (Orbs of Regret priced in PoE1, gold in PoE2)
const ninja = usePoeninja()
const respec = computed(() => {
  const poe2 = AppConfig().game === 'poe2'
  const regret = poe2 || ninja.dbVersion.value < 0 ? null : ninja.findPriceByQuery({ ns: 'ITEM', name: 'Orb of Regret', variant: undefined })?.chaos
  return respecCost({ game: poe2 ? 'poe2' : 'poe1', refunds: refundIds.value.length, regretChaos: regret, divineChaos: ninja.xchgRate.value })
})
import { Host } from '@/web/background/IPC'

const loading = ref(false)
const error = ref<string | null>(null)
const layout = shallowRef<PobTreeMapLayout | null>(null)
const version = ref<string | undefined>(undefined)
const source = ref<'ggg' | 'pob'>('pob')
const alloc = shallowRef<PobTreeAlloc | undefined>(undefined)
const live = shallowRef<PobTreeAlloc | undefined>(undefined)
const character = ref('Character')
const liveError = ref<string | null>(null)
const search = ref('')
let lastRequestId = 0

const listener = Host.onEvent('MAIN->CLIENT::pob-tree-map', (e) => {
  if (e.requestId !== lastRequestId) return
  loading.value = false
  if (!e.ok) {
    error.value = (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')
    return
  }
  error.value = null
  const newVersion = e.version !== version.value
  if (e.layout) {
    loadArt(e.art)
    layout.value = e.layout
    treeLayout.value = e.layout
    version.value = e.version
    source.value = e.source === 'ggg' ? 'ggg' : 'pob'
  }
  alloc.value = e.alloc
  live.value = e.live
  character.value = e.character ?? 'Character'
  liveError.value = e.liveError ?? null
  // the active build may have changed (Switching from fills in by itself)
  if (!props.compact) requestBuilds()
  if (newVersion || !fitted) {
    focusTarget()
  } else draw()
})
const characterListener = Host.onEvent('MAIN->CLIENT::pob-character', () => { request() })

// ---- Deathloom fork (Gerhard 1 Dec 2026, approved for the tree views only):
// the tree's own background tile and group art, from the player's PoB copy ----
const ART_KEY = 'deathloom.pob-tree-art.v1'
const artOn = ref((() => { try { return localStorage.getItem(ART_KEY) !== '0' } catch { return true } })())
watch(artOn, (v) => { try { localStorage.setItem(ART_KEY, v ? '1' : '0') } catch {}; draw() })
const hasArt = ref(false)
interface TreeArt { bg?: CanvasPattern, bgSize: number, tileW: number, sheet?: HTMLImageElement, coords: Record<string, [number, number, number, number]> }
let art = null as TreeArt | null
function currentArt (): TreeArt | null { return art }
function loadArt (a?: PobTreeArt) {
  art = null; hasArt.value = false
  if (!a) return
  const next: TreeArt = { bgSize: 0, tileW: 1, coords: a.group?.coords ?? {} }
  const done = () => { art = next; hasArt.value = true; draw() }
  if (a.background) {
    const tile = a.background.coords.Background2 ?? a.background.coords.Background1
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = tile[2]; c.height = tile[3]
      c.getContext('2d')!.drawImage(img, tile[0], tile[1], tile[2], tile[3], 0, 0, tile[2], tile[3])
      next.bg = c.getContext('2d')!.createPattern(c, 'repeat') ?? undefined
      // PoB: tile = width * 1.33 * 2.5 tree units
      next.bgSize = tile[2] * 1.33 * 2.5
      next.tileW = tile[2]
      done()
    }
    img.src = a.background.url
  }
  if (a.group) {
    const img = new Image()
    img.onload = () => { next.sheet = img; done() }
    img.src = a.group.url
  }
}
// PoB's group backgrounds: by the group's biggest orbit (1-3), 3 = half image mirrored
const groupArt = computed(() => {
  const lay = layout.value
  const out: Array<[number, number, number]> = []
  if (!lay) return out
  const big = new Map<number, number>()
  for (const n of lay.nodes) {
    if (n[7] || n[3] === 5 || n[3] === 6) continue
    if (n[5] >= 1 && n[5] <= 3 && n[5] > (big.get(n[4]) ?? 0)) big.set(n[4], n[5])
  }
  for (const [g, o] of big) {
    const c = lay.groups[String(g)]
    if (c) out.push([c[0], c[1], o])
  }
  return out
})
// world transform; x0..y1 = the part of the tree in view
function paintArt (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const art = currentArt()
  if (!art || !artOn.value) return false
  if (art.bg && art.bgSize) {
    art.bg.setTransform(new DOMMatrix().scale(art.bgSize / art.tileW))
    ctx.fillStyle = art.bg
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  }
  const sheet = art.sheet
  if (sheet) {
    for (const [x, y, o] of groupArt.value) {
      const c = art.coords[`PSGroupBackground${o}`]
      if (!c) continue
      // PoB draws assets at 2.66 tree units per sprite pixel
      const W = c[2] * 2.66; const H = c[3] * 2.66
      if (x + W / 2 < x0 || x - W / 2 > x1 || y + H < y0 || y - H > y1) continue
      if (o === 3) {
        ctx.drawImage(sheet, c[0], c[1], c[2], c[3], x - W / 2, y - H, W, H)
        ctx.save(); ctx.translate(x, y); ctx.scale(1, -1)
        ctx.drawImage(sheet, c[0], c[1], c[2], c[3], -W / 2, -H, W, H)
        ctx.restore()
      } else {
        ctx.drawImage(sheet, c[0], c[1], c[2], c[3], x - W / 2, y - H / 2, W, H)
      }
    }
  }
  // keep the state colours readable on top of the art
  ctx.fillStyle = 'rgba(8, 11, 18, 0.3)'
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  return true
}

function request (refreshGear = false) {
  loading.value = true
  lastRequestId += 1
  Host.sendEvent({
    name: 'CLIENT->MAIN::pob-tree-map',
    payload: { requestId: lastRequestId, refreshGear, haveVersion: layout.value ? version.value : undefined }
  })
}
defineExpose({ request })
request()

// ---- node state ----
const KIND_RADIUS = [10, 16, 22, 14, 14, 30, 16]
// Deathloom fork (Gerhard 11 Dec 2026): PoE2's tree draws its nodes about three
// times bigger for the same spacing; without this the small passives vanish
const nodeScale = computed(() => layout.value?.game === 'poe2' ? 3 : 1)
function kindR (kind: number) { return (KIND_RADIUS[kind] ?? 10) * nodeScale.value }
// PoE2 links that curve: pair -> arc centre (GGG's export)
const arcAt = computed(() => {
  const m = new Map<string, [number, number]>()
  for (const [a, b, x, y] of layout.value?.arcs ?? []) m.set(a < b ? `${a},${b}` : `${b},${a}`, [x, y])
  return m
})

const byId = computed(() => {
  const m = new Map<number, PobTreeMapNode>()
  for (const n of layout.value?.nodes ?? []) m.set(n[0], n)
  return m
})
// ---- Deathloom fork (Gerhard 1 Dec 2026): jewels ----
// Sockets are drawn bigger (and six-sided where a cluster jewel fits), filled in
// the jewel's colour and numbered; the inset shows where each one is on the tree.
const JEWEL_KEY = 'deathloom.pob-tree-jewels.v1'
const jewelPanel = ref((() => { try { return localStorage.getItem(JEWEL_KEY) !== '0' } catch { return true } })())
watch(jewelPanel, (v) => {
  try { localStorage.setItem(JEWEL_KEY, v ? '1' : '0') } catch {}
  nextTick(() => draw()).catch(() => {})
})
const showJewels = computed(() => !props.compact && jewelPanel.value && layout.value != null)
const treeJewelList = computed(() => (alloc.value?.jewels ?? []).filter(j => j.node < 65536 && byId.value.has(j.node)))
const clusterSubJewels = computed(() => (alloc.value?.jewels ?? []).filter(j => j.node >= 65536))
const jewelAt = computed(() => new Map(treeJewelList.value.map((j, i) => [j.node, { j, no: i + 1 }])))
const RARITY_COLOR: Record<string, string> = { Unique: '#e0893b', Rare: '#facc15', Magic: '#8b8bff', Normal: '#d1d5db' }
function jewelColor (j: PobTreeJewel) {
  return j.cluster ? '#c084fc' : RARITY_COLOR[j.rarity] ?? '#d1d5db'
}
function isClusterSocket (n: PobTreeMapNode) {
  return n[3] === 4 && /^(large|medium|small) jewel socket/i.test(n[6])
}
const hoverJewel = ref<number | null>(null)
// ---- Deathloom fork (backlog #36): weapon-set passives (PoE2) ----
const WS_KEY = 'deathloom.pob-tree-weapon-sets.v1'
const wsOn = ref((() => { try { return localStorage.getItem(WS_KEY) !== '0' } catch { return true } })())
watch(wsOn, (v) => {
  try { localStorage.setItem(WS_KEY, v ? '1' : '0') } catch {}
  draw()
})
const wsSplit = computed(() => weaponSetSplit(alloc.value))
function setHoverJewel (id: number | null) {
  hoverJewel.value = id
  draw()
}
// socket size on screen: never smaller than a few pixels, so they show zoomed out
function socketRadius (n: PobTreeMapNode) {
  return Math.max(34, 8 / scale) * (isClusterSocket(n) ? 1.3 : 1)
}

// ---- Deathloom fork (Gerhard, 16 Nov 2026): "Switching from" another PoB build ----
// Its passives this build doesn't have are to refund (red), the ones in both are
// kept (green), the rest of this build is to take (orange). Read-only: the other
// build file is read by main (pob-compare), nothing is changed.
const FROM_KEY = 'deathloom.pob-tree-from.v1'
const fromSaved = (() => { try { return JSON.parse(localStorage.getItem(FROM_KEY) ?? 'null') ?? {} } catch { return {} } })()
const fromPath = ref<string | null>(typeof fromSaved.from === 'string' ? fromSaved.from : null)
let lastActive: string | null = typeof fromSaved.lastActive === 'string' ? fromSaved.lastActive : null
const buildPaths = ref<string[]>([])
const activePath = ref<string | null>(null)
const otherBuilds = computed(() => buildPaths.value.filter(b => b !== activePath.value))
const fromIds = shallowRef<Set<number> | null>(null)
const fromError = ref('')
const refundListOpen = ref(false)
const fromOn = computed(() => fromIds.value != null && fromPath.value != null && fromPath.value !== activePath.value && alloc.value != null)
function saveFrom () {
  try { localStorage.setItem(FROM_KEY, JSON.stringify({ from: fromPath.value, lastActive })) } catch {}
}
function setFrom (p: string | null) {
  fromPath.value = p
  fromIds.value = null
  fromError.value = ''
  saveFrom()
  loadFrom()
}
let buildsReq = 0
let fromReq = 0
const lsBuilds = Host.onEvent('MAIN->CLIENT::pob-builds', (e) => {
  if (e.requestId !== buildsReq || !e.ok || !e.list) return
  buildPaths.value = e.list.builds
  const active = e.list.active
  // switched the active build: what you had is what you switch from
  if (active && lastActive && active !== lastActive && e.list.builds.includes(lastActive)) {
    fromPath.value = lastActive
    fromIds.value = null
  }
  if (active) lastActive = active
  activePath.value = active
  if (fromPath.value && !e.list.builds.includes(fromPath.value)) fromPath.value = null
  saveFrom()
  loadFrom()
})
const lsFrom = Host.onEvent('MAIN->CLIENT::pob-compare', (e) => {
  if (e.requestId !== fromReq) return
  if (!e.ok || !e.a) { fromError.value = e.error ?? 'Could not read that build'; fromIds.value = null; return }
  fromError.value = ''
  fromIds.value = new Set(e.a.tree.nodes)
})
function requestBuilds () {
  buildsReq = ((Date.now() & 0x3ffffff) * 4 + 1) | 0
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-builds', payload: { requestId: buildsReq } })
}
function loadFrom () {
  if (!fromPath.value || fromPath.value === activePath.value || fromIds.value) return
  fromReq = ((Date.now() & 0x3ffffff) * 4 + 3) | 0
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-compare', payload: { requestId: fromReq, a: fromPath.value, b: fromPath.value } })
}
if (!props.compact) requestBuilds()
onUnmounted(() => { lsBuilds.abort(); lsFrom.abort() })
// levelling view: "build" = the levelling tree, "have" = the passives you've
// stepped past. Deathloom fork (Gerhard 17 / 27 Nov 2026): no automatic following
// at all; the back / forward buttons move along the plan's order (1 or 5
// passives), shared with Next steps and Build progress (plan-store).
const levelPlan = computed(() => {
  const p = plan.value; const st = planStep.value
  if (!levellingOn.value || !p || !st || fromOn.value) return null
  const kept = Array.isArray(p.keptIds) ? p.keptIds : []
  const order = p.order.map(n => n.id)
  return {
    target: new Set([...kept, ...order]),
    have: new Set([...kept, ...order.slice(0, st.pos)]),
    next: order.slice(st.pos, st.pos + 5)
  }
})
function jumpToLevel () {
  jumpPlanToLevel()
  nextTick(() => focusNext()).catch(() => {})
}
function stepPlan (delta: number) {
  stepPlanStore(delta)
  nextTick(() => focusNext()).catch(() => {})
}
const hasLive = computed(() => fromOn.value || levelPlan.value != null || live.value != null)

const refundSet = computed(() => {
  const out = new Set<number>()
  const from = fromIds.value
  if (!fromOn.value || !from) return out
  for (const id of from) {
    const n = byId.value.get(id)
    if (!n || n[3] === 5 || n[3] === 6 || buildSet.value.has(id) || !visibleNode(n)) continue
    out.add(id)
  }
  return out
})
// outermost first: a passive can only be refunded when nothing hangs off it
const refundIds = computed(() => {
  const lay = layout.value; const from = fromIds.value
  if (!lay || !from || !refundSet.value.size) return []
  const adj = new Map<number, number[]>()
  const add = (a: number, b: number) => { const l = adj.get(a); if (l) l.push(b); else adj.set(a, [b]) }
  for (const [a, b] of lay.links) { add(a, b); add(b, a) }
  const starts = lay.nodes.filter(n => n[3] === 5 || n[3] === 6).map(n => n[0])
  const depth = new Map(starts.map(id => [id, 0]))
  const q = [...starts]
  for (let i = 0; i < q.length; i++) {
    for (const nb of adj.get(q[i]) ?? []) {
      if (depth.has(nb) || !from.has(nb)) continue
      depth.set(nb, depth.get(q[i])! + 1); q.push(nb)
    }
  }
  return [...refundSet.value].sort((a, b) => (depth.get(b) ?? 999) - (depth.get(a) ?? 999))
})
// Deathloom fork: mastery effect picked by the build (levelling plan first, else the build's tree), shown on hover
const masteryText = computed(() => {
  const out = new Map<number, string>()
  const lay = layout.value
  if (!lay) return out
  const fromPlan = new Map<number, string>()
  for (const n of plan.value?.order ?? []) if (n.effect) fromPlan.set(n.id, n.effect)
  for (const n of lay.nodes) {
    if (n[3] !== 3 || !buildSet.value.has(n[0])) continue
    const text = fromPlan.get(n[0]) ?? alloc.value?.masteries[String(n[0])]
    if (text) out.set(n[0], text)
  }
  return out
})
const buildSet = computed(() => fromOn.value ? new Set(alloc.value?.ids ?? []) : levelPlan.value?.target ?? new Set(alloc.value?.ids ?? []))
const liveSet = computed(() => {
  const from = fromIds.value
  if (fromOn.value && from) return new Set([...buildSet.value].filter(id => from.has(id)))
  return levelPlan.value?.have ?? new Set(live.value?.ids ?? [])
})
const nextIndex = computed(() => new Map((levelPlan.value?.next ?? []).map((id, i) => [id, i + 1])))

// Only the build's (and the character's) ascendancy is drawn
function visibleNode (n: PobTreeMapNode) {
  const asc = n[7]
  if (!asc) return true
  return asc === alloc.value?.ascendancy || asc === live.value?.ascendancy
}

type State = 'both' | 'build' | 'live' | 'none' | 'refund'
function stateOf (id: number): State {
  if (refundSet.value.has(id)) return 'refund'
  const b = buildSet.value.has(id)
  if (!hasLive.value) return b ? 'build' : 'none'
  const l = liveSet.value.has(id)
  return b && l ? 'both' : b ? 'build' : l ? 'live' : 'none'
}
const counts = computed(() => {
  const c = { both: 0, build: 0, live: 0 }
  for (const n of layout.value?.nodes ?? []) {
    if (n[3] === 5 || n[3] === 6) continue // class / ascendancy starts are free
    const s = stateOf(n[0])
    if (s !== 'none' && s !== 'refund') c[s]++
  }
  return c
})
const COLORS: Record<State, string> = {
  both: '#22c55e',
  build: '#fb923c',
  live: '#c084fc',
  none: '#5b6b84',
  refund: '#ef4444'
}
function color (s: State) {
  return !hasLive.value && s === 'build' ? '#facc15' : COLORS[s]
}

const searchHits = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (q.length < 2) return null
  const hits = new Set<number>()
  for (const n of layout.value?.nodes ?? []) {
    if (n[6].toLowerCase().includes(q) || n[8].some(l => l.toLowerCase().includes(q))) hits.add(n[0])
  }
  return hits
})

// ---- view transform ----
const boxRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
let scale = 0.05
let offX = 0
let offY = 0
let fitted = false

function bounds () {
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity
  for (const n of layout.value?.nodes ?? []) {
    if (!visibleNode(n)) continue
    minX = Math.min(minX, n[1]); maxX = Math.max(maxX, n[1])
    minY = Math.min(minY, n[2]); maxY = Math.max(maxY, n[2])
  }
  return { minX, minY, maxX, maxY }
}
function fit () {
  const box = boxRef.value
  if (!box || !layout.value) return
  const b = bounds()
  if (!isFinite(b.minX)) return
  const w = box.clientWidth; const h = box.clientHeight
  scale = Math.min(w / (b.maxX - b.minX + 400), h / (b.maxY - b.minY + 400))
  offX = w / 2 - (b.minX + b.maxX) / 2 * scale
  offY = h / 2 - (b.minY + b.maxY) / 2 * scale
  fitted = true
  draw()
}

// Deathloom fork (Gerhard 17 Nov): target button and the first view always zoom
// in: the levelling plan's next passives; else the build's passives you haven't
// taken yet (live character); else the whole build; else the whole tree
function focusTarget () {
  if (levellingOn.value && levelPlan.value) { focusNext(); return }
  const build = [...buildSet.value]
  const todo = live.value ? build.filter(id => !liveSet.value.has(id)) : []
  if (todo.length) zoomTo(todo)
  else if (build.length) zoomTo(build)
  else fit()
}
// zoom to the next passives of the levelling plan (with what's around them)
function focusNext () {
  const lp = levelPlan.value
  if (!lp) return
  zoomTo(lp.next.length ? lp.next : [...lp.have].slice(-5))
}
function zoomTo (ids: number[]) {
  const box = boxRef.value
  if (!box || !layout.value) return
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity
  for (const id of ids) {
    const n = byId.value.get(id)
    if (!n) continue
    minX = Math.min(minX, n[1]); maxX = Math.max(maxX, n[1])
    minY = Math.min(minY, n[2]); maxY = Math.max(maxY, n[2])
  }
  if (!isFinite(minX)) { fit(); return }
  const w = box.clientWidth; const h = box.clientHeight
  const pad = 1600
  scale = Math.min(0.3, w / (maxX - minX + pad), h / (maxY - minY + pad))
  offX = w / 2 - (minX + maxX) / 2 * scale
  offY = h / 2 - (minY + maxY) / 2 * scale
  fitted = true
  draw()
}

function onWheel (e: WheelEvent) {
  const rect = boxRef.value!.getBoundingClientRect()
  const mx = e.clientX - rect.left; const my = e.clientY - rect.top
  const f = Math.exp(-e.deltaY * 0.0015)
  const next = Math.min(2, Math.max(0.01, scale * f))
  offX = mx - (mx - offX) * (next / scale)
  offY = my - (my - offY) * (next / scale)
  scale = next
  draw()
}
const dragging = ref(false)
let dragFrom: { x: number, y: number, offX: number, offY: number } | null = null
// ---- edit mode (Orbhoarder window): click a passive to take / refund it ----
const editMode = ref(false)
const editBusy = ref(false)
const editError = ref('')
let editReq = 0
const editListener = Host.onEvent('MAIN->CLIENT::pob-edit', (e) => {
  if (e.requestId !== editReq) return
  editBusy.value = false
  editError.value = e.ok ? '' : (e.error ?? 'Unknown error').replace(/^.*ImpactServer\.lua:\d+: /, '')
  if (e.ok) request()
})
onUnmounted(() => { editListener.abort() })
function clickNode (id: number) {
  if (editBusy.value) return
  editBusy.value = true
  editReq = 90_000 + Math.floor(Math.random() * 10_000)
  Host.sendEvent({ name: 'CLIENT->MAIN::pob-edit', payload: { requestId: editReq, ops: [{ op: 'node', id, alloc: !(alloc.value?.ids ?? []).includes(id) }] } })
}
let downAt: { x: number, y: number } | null = null

function onDown (e: MouseEvent) {
  if (e.button !== 0) return
  downAt = { x: e.clientX, y: e.clientY }
  dragFrom = { x: e.clientX, y: e.clientY, offX, offY }
  dragging.value = true
  window.addEventListener('mousemove', onDragMove)
  window.addEventListener('mouseup', onUp, { once: true })
}
function onDragMove (e: MouseEvent) {
  if (!dragFrom) return
  offX = dragFrom.offX + e.clientX - dragFrom.x
  offY = dragFrom.offY + e.clientY - dragFrom.y
  draw()
}
function onUp (e: MouseEvent) {
  // a click (not a drag) on a passive in edit mode
  if (editMode.value && downAt && Math.abs(e.clientX - downAt.x) + Math.abs(e.clientY - downAt.y) < 5 && hover.value?.id != null) {
    clickNode(hover.value.id)
  }
  downAt = null
  dragFrom = null
  dragging.value = false
  window.removeEventListener('mousemove', onDragMove)
}

// ---- hover ----
const hover = shallowRef<null | { id?: number, name: string, stats: string[], status: string, statusClass: string, buildEffect?: string, liveEffect?: string, jewel?: PobTreeJewel, socket?: string, weaponSet?: WeaponSet, x: number, y: number }>(null)
const tipStyle = computed(() => {
  const h = hover.value; const box = boxRef.value
  if (!h || !box) return {}
  const left = h.x + 16 + 320 > box.clientWidth ? Math.max(0, h.x - 336) : h.x + 16
  return { left: `${left}px`, top: `${Math.min(h.y + 12, box.clientHeight - 120)}px` }
})
const STATUS_TEXT: Record<State, [string, string]> = {
  both: ['You have it', 'text-green-400'],
  build: ['To take', 'text-orange-400'],
  live: ['Not in the build', 'text-purple-400'],
  none: ['', ''],
  refund: ['Refund: only in the build you switch from', 'text-red-400']
}
function onMove (e: MouseEvent) {
  if (dragFrom || !layout.value) return
  const rect = boxRef.value!.getBoundingClientRect()
  const mx = e.clientX - rect.left; const my = e.clientY - rect.top
  const wx = (mx - offX) / scale; const wy = (my - offY) / scale
  let best: PobTreeMapNode | null = null
  let bestD = Infinity
  for (const n of layout.value.nodes) {
    if (!visibleNode(n) || n[3] === 5) continue
    const r = n[3] === 4 ? socketRadius(n) : Math.max(kindR(n[3]), 6 / scale)
    const d = (n[1] - wx) ** 2 + (n[2] - wy) ** 2
    if (d < r * r && d < bestD) { best = n; bestD = d }
  }
  if (!best) { hover.value = null; return }
  const s = stateOf(best[0])
  const key = String(best[0])
  const status = fromOn.value
    ? (s === 'refund' ? STATUS_TEXT.refund : s === 'both' ? ['In both builds: keep', 'text-green-400'] : s === 'build' ? ['To take', 'text-orange-400'] : ['', ''])
    : levelPlan.value && nextIndex.value.has(best[0])
      ? [`Next: ${nextIndex.value.get(best[0])} of ${levelPlan.value.next.length}`, 'text-cyan-300']
      : levelPlan.value
        ? (s === 'both' ? ['Taken by now', 'text-green-400'] : s === 'build' ? ['Later in this tree', 'text-orange-400'] : ['', ''])
        : !live.value
            ? (s === 'build' ? ['In the build', 'text-yellow-400'] : ['', ''])
            : STATUS_TEXT[s]
  hover.value = {
    id: best[0],
    name: best[6],
    stats: best[8],
    status: status[0],
    statusClass: status[1],
    buildEffect: masteryText.value.get(best[0]) ?? alloc.value?.masteries[key],
    liveEffect: live.value?.masteries[key],
    jewel: jewelAt.value.get(best[0])?.j,
    socket: best[3] === 4 ? (isClusterSocket(best) ? 'Empty: takes a cluster jewel or a normal jewel' : 'Empty jewel socket') : undefined,
    weaponSet: wsSplit.value?.of.get(best[0]),
    x: mx,
    y: my
  }
}

// ---- drawing ----
let raf = 0
function draw () {
  if (raf) return
  raf = requestAnimationFrame(() => { raf = 0; paint() })
}
// jewel socket: hollow when empty, filled in the jewel's colour; rim = tree state
function paintSocket (ctx: CanvasRenderingContext2D, n: PobTreeMapNode, st: State, isNext: boolean) {
  const at = jewelAt.value.get(n[0])
  const cl = isClusterSocket(n)
  const R = socketRadius(n)
  ctx.beginPath()
  if (cl) {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + i * Math.PI / 3
      const x = n[1] + R * Math.cos(a); const y = n[2] + R * Math.sin(a)
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.closePath()
  } else {
    ctx.arc(n[1], n[2], R, 0, Math.PI * 2)
  }
  ctx.fillStyle = at ? jewelColor(at.j) : 'rgba(10, 14, 22, 0.92)'
  ctx.fill()
  ctx.lineWidth = Math.max(5, 2 / scale)
  ctx.strokeStyle = isNext ? '#67e8f9' : st === 'none' ? (cl ? '#a78bfa' : '#94a3b8') : color(st)
  ctx.stroke()
  if (!at) {
    // inner ring: reads as a socket, not a passive
    ctx.beginPath(); ctx.arc(n[1], n[2], R * 0.45, 0, Math.PI * 2)
    ctx.lineWidth = Math.max(3, 1 / scale); ctx.strokeStyle = cl ? 'rgba(167, 139, 250, 0.6)' : 'rgba(148, 163, 184, 0.5)'
    ctx.stroke()
  }
  if (hoverJewel.value === n[0]) {
    ctx.beginPath(); ctx.arc(n[1], n[2], R + 10 / scale, 0, Math.PI * 2)
    ctx.lineWidth = 3 / scale; ctx.strokeStyle = '#ffffff'; ctx.stroke()
  }
}

// ---- jewel inset: the whole tree, the view box and numbered jewels ----
const MINI = 150
const miniRef = ref<HTMLCanvasElement | null>(null)
let mini = { s: 1, ox: 0, oy: 0 }
function paintMini () {
  const c = miniRef.value; const lay = layout.value; const box = boxRef.value
  if (!c || !lay || !box) return
  const dpr = window.devicePixelRatio || 1
  if (c.width !== Math.round(MINI * dpr)) { c.width = Math.round(MINI * dpr); c.height = Math.round(MINI * dpr) }
  const ctx = c.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = 'rgba(10, 14, 22, 0.92)'
  ctx.fillRect(0, 0, MINI, MINI)
  const b = bounds()
  if (!isFinite(b.minX)) return
  const s = (MINI - 16) / Math.max(b.maxX - b.minX, b.maxY - b.minY, 1)
  mini = { s, ox: MINI / 2 - (b.minX + b.maxX) / 2 * s, oy: MINI / 2 - (b.minY + b.maxY) / 2 * s }
  const px = (x: number) => x * s + mini.ox; const py = (y: number) => y * s + mini.oy
  for (const n of lay.nodes) {
    if (!visibleNode(n) || n[3] === 3 || n[3] === 5) continue
    const st = stateOf(n[0])
    if (st === 'none') { ctx.fillStyle = n[3] === 4 ? '#8b9bb4' : '#38445a'; ctx.fillRect(px(n[1]) - 0.5, py(n[2]) - 0.5, n[3] === 4 ? 2 : 1, n[3] === 4 ? 2 : 1) }
  }
  for (const n of lay.nodes) {
    if (!visibleNode(n) || n[3] === 3 || n[3] === 5) continue
    const st = stateOf(n[0])
    if (st !== 'none') { ctx.fillStyle = color(st); ctx.fillRect(px(n[1]) - 1, py(n[2]) - 1, 2, 2) }
  }
  // what the big view shows
  const w = box.clientWidth; const h = box.clientHeight
  const vx = px(-offX / scale); const vy = py(-offY / scale)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = 1
  ctx.strokeRect(vx, vy, Math.max(w / scale * s, 3), Math.max(h / scale * s, 3))
  ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (const [id, { j, no }] of jewelAt.value) {
    const n = byId.value.get(id)
    if (!n) continue
    const x = px(n[1]); const y = py(n[2])
    ctx.beginPath(); ctx.arc(x, y, hoverJewel.value === id ? 7 : 5.5, 0, Math.PI * 2)
    ctx.fillStyle = jewelColor(j); ctx.fill()
    ctx.lineWidth = 1; ctx.strokeStyle = hoverJewel.value === id ? '#ffffff' : '#0b0f17'; ctx.stroke()
    ctx.fillStyle = '#111827'; ctx.fillText(String(no), x, y + 0.5)
  }
  ctx.textBaseline = 'alphabetic'
}
function miniClick (e: MouseEvent) {
  const box = boxRef.value
  if (!box) return
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const wx = (e.clientX - rect.left - mini.ox) / mini.s
  const wy = (e.clientY - rect.top - mini.oy) / mini.s
  offX = box.clientWidth / 2 - wx * scale
  offY = box.clientHeight / 2 - wy * scale
  fitted = true
  draw()
}

function linkState (a: number, b: number): State {
  const sa = stateOf(a); const sb = stateOf(b)
  if (sa === 'refund' || sb === 'refund') {
    const from = fromIds.value
    const inFrom = (id: number, st: State) => st === 'refund' || from?.has(id) === true || byId.value.get(id)?.[3] === 5
    return inFrom(a, sa) && inFrom(b, sb) ? 'refund' : 'none'
  }
  if (sa === sb) return sa
  // a link is "taken" by whoever has both ends
  const inBuild = buildSet.value.has(a) && buildSet.value.has(b)
  const inLive = liveSet.value.has(a) && liveSet.value.has(b)
  if (!hasLive.value) return inBuild ? 'build' : 'none'
  return inBuild && inLive ? 'both' : inBuild ? 'build' : inLive ? 'live' : 'none'
}
function paint () {
  const canvas = canvasRef.value; const box = boxRef.value; const lay = layout.value
  if (!canvas || !box) return
  const dpr = window.devicePixelRatio || 1
  const w = box.clientWidth; const h = box.clientHeight
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  if (!lay) return
  paintBackdrop(ctx, w, h)
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY)
  const nodes = byId.value
  if (!paintArt(ctx, -offX / scale, -offY / scale, (w - offX) / scale, (h - offY) / scale) && lay.game !== 'poe2') {
    paintGroupDiscs(ctx, groupDiscs(lay.nodes, lay.groups, n => !!n[7]), scale)
  }

  // links: inactive first, allocated on top
  const order: State[] = ['none', 'live', 'refund', 'build', 'both']
  for (const st of order) {
    ctx.beginPath()
    ctx.strokeStyle = color(st)
    ctx.lineWidth = (st === 'none' ? 3 : 7) / Math.max(scale * 8, 1) * 4
    for (const [a, b] of lay.links) {
      const na = nodes.get(a); const nb = nodes.get(b)
      if (!na || !nb || !visibleNode(na) || !visibleNode(nb)) continue
      if (linkState(a, b) !== st) continue
      const g = lay.groups[String(na[4])]
      const r = lay.orbitRadii[na[5]]
      const c = arcAt.value.get(a < b ? `${a},${b}` : `${b},${a}`)
      if (c) {
        // the shorter way round the arc's own centre, as in the game
        const a1 = Math.atan2(na[2] - c[1], na[1] - c[0])
        const a2 = Math.atan2(nb[2] - c[1], nb[1] - c[0])
        let d = a2 - a1
        while (d > Math.PI) d -= 2 * Math.PI
        while (d < -Math.PI) d += 2 * Math.PI
        ctx.moveTo(na[1], na[2])
        ctx.arc(c[0], c[1], Math.hypot(na[1] - c[0], na[2] - c[1]), a1, a1 + d, d < 0)
      } else if (na[4] === nb[4] && na[5] === nb[5] && na[5] > 0 && g && r) {
        const a1 = Math.atan2(na[2] - g[1], na[1] - g[0])
        const a2 = Math.atan2(nb[2] - g[1], nb[1] - g[0])
        let d = a2 - a1
        while (d > Math.PI) d -= 2 * Math.PI
        while (d < -Math.PI) d += 2 * Math.PI
        ctx.moveTo(na[1], na[2])
        ctx.arc(g[0], g[1], r, a1, a1 + d, d < 0)
      } else {
        ctx.moveTo(na[1], na[2])
        ctx.lineTo(nb[1], nb[2])
      }
    }
    ctx.stroke()
  }

  // nodes
  const hits = searchHits.value
  for (const n of lay.nodes) {
    if (!visibleNode(n)) continue
    const kind = n[3]
    const st = stateOf(n[0])
    const r = kindR(kind)
    if (kind === 5) {
      ctx.beginPath(); ctx.arc(n[1], n[2], r * 3, 0, Math.PI * 2)
      ctx.strokeStyle = '#7b8aa3'; ctx.lineWidth = 4; ctx.stroke()
      continue
    }
    if (kind === 3 && st === 'none') continue // unallocated masteries are just art
    const isNext = nextIndex.value.has(n[0])
    if (kind === 4) {
      paintSocket(ctx, n, st, isNext)
    } else {
      ctx.beginPath()
      ctx.arc(n[1], n[2], r, 0, Math.PI * 2)
      ctx.fillStyle = isNext ? '#67e8f9' : st === 'none' ? (kind === 0 ? '#4b5a73' : '#5d6c87') : color(st)
      ctx.fill()
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6, 9, 15, 0.85)'; ctx.stroke()
    }
    if (kind === 1 || kind === 2) {
      ctx.lineWidth = kind === 2 ? 5 : 3
      ctx.strokeStyle = st === 'none' ? '#a3b1c6' : '#f9fafb'
      ctx.stroke()
    }
    if (isNext) {
      ctx.beginPath(); ctx.arc(n[1], n[2], r + 12, 0, Math.PI * 2)
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 6; ctx.stroke()
    }
    const ws = wsRings.value?.get(n[0])
    if (ws) {
      ctx.beginPath(); ctx.arc(n[1], n[2], (kind === 4 ? socketRadius(n) : r) + 7, 0, Math.PI * 2)
      ctx.strokeStyle = WEAPON_SET_COLOR[ws]; ctx.lineWidth = 5; ctx.stroke()
    }
    if (hits?.has(n[0])) {
      ctx.beginPath(); ctx.arc(n[1], n[2], r + 14, 0, Math.PI * 2)
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 6; ctx.stroke()
    }
  }

  // names of keystones and notables when zoomed in
  if (scale > 0.12) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = '11px sans-serif'
    ctx.textAlign = 'center'
    for (const n of lay.nodes) {
      if (!visibleNode(n) || (n[3] !== 1 && n[3] !== 2)) continue
      const x = n[1] * scale + offX; const y = n[2] * scale + offY
      if (x < -50 || y < -20 || x > w + 50 || y > h + 20) continue
      ctx.fillStyle = stateOf(n[0]) === 'none' ? '#a3b1c6' : '#f3f4f6'
      ctx.fillText(n[6], x, y + kindR(n[3]) * scale + 12)
    }
  }
  // jewel numbers (and names when zoomed in), same numbers as the inset and list
  if (jewelAt.value.size) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = 'bold 11px sans-serif'
    ctx.textBaseline = 'middle'
    for (const [id, { j, no }] of jewelAt.value) {
      const n = nodes.get(id)
      if (!n || !visibleNode(n)) continue
      const rr = socketRadius(n) * scale
      const x = n[1] * scale + offX + rr * 0.75 + 4; const y = n[2] * scale + offY - rr * 0.75 - 4
      if (x < -200 || y < -20 || x > w + 20 || y > h + 20) continue
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2)
      ctx.fillStyle = jewelColor(j); ctx.fill()
      ctx.lineWidth = 2; ctx.strokeStyle = '#0b0f17'; ctx.stroke()
      ctx.fillStyle = '#111827'; ctx.textAlign = 'center'
      ctx.fillText(String(no), x, y + 0.5)
      if (scale > 0.07 || hoverJewel.value === id) {
        ctx.textAlign = 'left'
        const tw = ctx.measureText(j.name).width
        ctx.fillStyle = 'rgba(11, 15, 23, 0.85)'
        ctx.fillRect(x + 10, y - 8, tw + 8, 16)
        ctx.fillStyle = jewelColor(j)
        ctx.fillText(j.name, x + 14, y + 0.5)
      }
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
  }
  // numbers on the next passives
  if (nextIndex.value.size) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = 'bold 12px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const [id, i] of nextIndex.value) {
      const n = nodes.get(id)
      if (!n) continue
      const x = n[1] * scale + offX; const y = n[2] * scale + offY - kindR(n[3]) * scale - 12
      ctx.fillStyle = '#0e7490'
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ecfeff'
      ctx.fillText(String(i), x, y + 0.5)
    }
    ctx.textBaseline = 'alphabetic'
  }
  if (showJewels.value) paintMini()
}

// rings only on the build's own view (not while comparing, levelling or switching)
const wsRings = computed(() => wsOn.value && !fromOn.value && !levelPlan.value ? wsSplit.value?.of ?? null : null)
watch([searchHits, buildSet, liveSet, nextIndex, refundSet, jewelAt, wsRings], () => draw())
watch(showJewels, (v) => { if (v) nextTick(() => draw()).catch(() => {}) })
let ro: ResizeObserver | null = null
onMounted(() => {
  ro = new ResizeObserver(() => { if (fitted) draw(); else fit() })
  if (boxRef.value) ro.observe(boxRef.value)
})
onUnmounted(() => {
  listener.abort(); characterListener.abort()
  ro?.disconnect()
  window.removeEventListener('mousemove', onDragMove)
  if (raf) cancelAnimationFrame(raf)
})
</script>
