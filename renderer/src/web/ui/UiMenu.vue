<template>
  <!-- Deathloom fork (19 Nov 2026, calmer UI): a "⋯" button that opens a list of
       labelled actions. Rare actions live here instead of as loose icons.
       10 Dec 2026: the list is drawn on <body> at a fixed place next to the
       button (flips above it near the bottom, stays inside the window), so a
       panel or scroll box around the button no longer cuts it off. -->
  <div ref="root" class="relative inline-block">
    <button ref="btn" type="button" class="ui-btn" :class="[buttonClass, { 'ui-btn-on': open }]" :title="title" :aria-expanded="open"
      aria-haspopup="menu" @click.stop="toggle">
      <slot name="button"><i class="fas fa-ellipsis-h" /></slot>
    </button>
    <teleport to="body">
      <div v-if="open" ref="menu" role="menu"
        class="fixed z-[1000] min-w-[12rem] overflow-y-auto rounded bg-gray-800 border border-gray-600 shadow-lg py-1 text-sm"
        :style="menuStyle" @mousedown.stop>
        <template v-for="(it, i) of items" :key="i">
          <div v-if="it.divider" class="my-1 border-t border-gray-700" />
          <button v-else type="button" role="menuitem" class="w-full flex items-center gap-x-2 px-3 py-1 text-left text-gray-200 hover:bg-gray-700 disabled:opacity-40"
            :disabled="it.disabled" :title="it.hint" @click.stop="pick(it)">
            <i v-if="it.icon" class="w-4 text-center text-gray-400" :class="it.icon" />
            <span class="flex-1">{{ it.label }}</span>
            <i v-if="it.checked" class="fas fa-check text-xs text-gray-400" />
          </button>
        </template>
      </div>
    </teleport>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { placeMenu } from './menu-place'

export interface UiMenuItem {
  label?: string
  icon?: string
  hint?: string
  disabled?: boolean
  checked?: boolean
  divider?: boolean
  action?: () => void
}

const props = defineProps<{ items: UiMenuItem[], title?: string, buttonClass?: string, alignRight?: boolean }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const btn = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
// hidden until measured, so it never flashes in the wrong place
const menuStyle = ref<Record<string, string>>({ visibility: 'hidden', top: '0px', left: '0px' })

function place () {
  if (!open.value || !btn.value || !menu.value) return
  const b = btn.value.getBoundingClientRect()
  // button scrolled out of sight: close rather than float over something else
  if (b.bottom < 0 || b.top > window.innerHeight) { open.value = false; return }
  const p = placeMenu(
    { top: b.top, bottom: b.bottom, left: b.left, right: b.right },
    { width: menu.value.offsetWidth, height: menu.value.scrollHeight },
    { width: window.innerWidth, height: window.innerHeight },
    props.alignRight === true
  )
  menuStyle.value = { top: `${p.top}px`, left: `${p.left}px`, maxHeight: `${p.maxHeight}px` }
}

let raf = 0
function placeSoon () {
  if (!open.value || raf) return
  raf = requestAnimationFrame(() => { raf = 0; place() })
}

async function toggle () {
  open.value = !open.value
  if (!open.value) return
  menuStyle.value = { visibility: 'hidden', top: '0px', left: '0px' }
  await nextTick()
  place()
}
function pick (it: UiMenuItem) {
  open.value = false
  it.action?.()
}
function onDoc (e: MouseEvent) {
  if (!open.value) return
  const t = e.target as Node
  if (root.value?.contains(t) || menu.value?.contains(t)) return
  open.value = false
}
function onKey (e: KeyboardEvent) { if (e.key === 'Escape') open.value = false }
function onScroll (e: Event) {
  // scrolling inside the list itself (very long lists) keeps it where it is
  if (menu.value && e.target instanceof Node && menu.value.contains(e.target)) return
  placeSoon()
}
onMounted(() => {
  document.addEventListener('mousedown', onDoc)
  document.addEventListener('keydown', onKey)
  window.addEventListener('resize', placeSoon)
  // capture: scroll events of any scroll box around the button
  window.addEventListener('scroll', onScroll, true)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onDoc)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', placeSoon)
  window.removeEventListener('scroll', onScroll, true)
  if (raf) cancelAnimationFrame(raf)
})
</script>
<!-- the shared .ui-btn / .ui-tab look is in src/web/ui-shared.css (always loaded) -->
