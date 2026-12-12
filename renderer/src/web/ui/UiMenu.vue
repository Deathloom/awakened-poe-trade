<template>
  <!-- Deathloom fork (19 Nov 2026, calmer UI): a "⋯" button that opens a list of
       labelled actions. Rare actions live here instead of as loose icons.
       10 Dec 2026: the list is drawn on <body> at a fixed place next to the
       button (flips above it near the bottom, stays inside the window), so a
       panel or scroll box around the button no longer cuts it off. It closes
       when its button can't be seen any more (scrolled away, tab hidden). -->
  <div ref="root" class="relative inline-block">
    <button ref="btn" type="button" class="ui-btn" :class="[buttonClass, { 'ui-btn-on': open }]" :title="title" :aria-expanded="open"
      aria-haspopup="menu" @click.stop="toggle" @keydown.down.prevent="openFromKey">
      <slot name="button"><i class="fas fa-ellipsis-h" /></slot>
    </button>
    <teleport to="body">
      <div v-if="open" ref="menu" role="menu"
        class="fixed z-[1000] min-w-[12rem] overflow-y-auto rounded bg-gray-800 border border-gray-600 shadow-lg py-1 text-sm"
        :style="menuStyle" @keydown="onMenuKey">
        <template v-for="(it, i) of items" :key="i">
          <div v-if="it.divider" class="my-1 border-t border-gray-700" role="separator" />
          <button v-else type="button" role="menuitem" class="w-full flex items-center gap-x-2 px-3 py-1 text-left text-gray-200 hover:bg-gray-700 focus:bg-gray-700 focus:outline-none disabled:opacity-40"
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
import { nextTick, onUnmounted, ref, watch } from 'vue'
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
const HIDDEN = { visibility: 'hidden', top: '0px', left: '0px' }
const menuStyle = ref<Record<string, string>>({ ...HIDDEN })

function place () {
  if (!open.value || !btn.value || !menu.value) return
  const b = btn.value.getBoundingClientRect()
  // button hidden (tab switched, panel closed): nothing to stay next to
  if (!b.width && !b.height) { close(); return }
  const m = menu.value
  const p = placeMenu(
    { top: b.top, bottom: b.bottom, left: b.left, right: b.right },
    // full height of the list, border included (scrollHeight leaves it out)
    { width: m.offsetWidth, height: m.scrollHeight + (m.offsetHeight - m.clientHeight) },
    { width: window.innerWidth, height: window.innerHeight },
    props.alignRight === true
  )
  menuStyle.value = { top: `${p.top}px`, left: `${p.left}px`, maxHeight: `${p.maxHeight}px`, maxWidth: `${p.maxWidth}px` }
}

let raf = 0
function placeSoon () {
  if (!open.value || raf) return
  raf = requestAnimationFrame(() => { raf = 0; place() })
}

function close (focusButton = false) {
  open.value = false
  if (focusButton) btn.value?.focus()
}

async function toggle () {
  if (open.value) { close(); return }
  menuStyle.value = { ...HIDDEN }
  open.value = true
  await nextTick()
  place()
}
async function openFromKey () {
  if (!open.value) await toggle()
  focusItem(0)
}
function pick (it: UiMenuItem) {
  close(true)
  it.action?.()
}

// keyboard: arrows move through the items, Tab or Escape close and go back to ⋯
function itemEls (): HTMLButtonElement[] {
  return Array.from(menu.value?.querySelectorAll<HTMLButtonElement>('button[role=menuitem]:not(:disabled)') ?? [])
}
function focusItem (i: number) {
  const els = itemEls()
  if (els.length) els[(i + els.length) % els.length].focus()
}
function onMenuKey (e: KeyboardEvent) {
  const els = itemEls()
  const at = els.indexOf(document.activeElement as HTMLButtonElement)
  if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(at + 1) } else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(at < 0 ? -1 : at - 1) } else if (e.key === 'Home') { e.preventDefault(); focusItem(0) } else if (e.key === 'End') { e.preventDefault(); focusItem(-1) } else if (e.key === 'Tab') { e.preventDefault(); close(true) }
}

function onDoc (e: MouseEvent) {
  const t = e.target as Node
  if (root.value?.contains(t) || menu.value?.contains(t)) return
  close()
}
function onKey (e: KeyboardEvent) { if (e.key === 'Escape') close(menu.value?.contains(document.activeElement) === true) }
function onScroll (e: Event) {
  // scrolling inside the list itself (very long lists) keeps it where it is
  if (menu.value && e.target instanceof Node && menu.value.contains(e.target)) return
  placeSoon()
}

// listeners only while open (lists have a ⋯ on every row)
let seen: IntersectionObserver | null = null
function listen (on: boolean) {
  if (on) {
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', placeSoon)
    // capture: scroll events of any scroll box around the button
    window.addEventListener('scroll', onScroll, true)
  } else {
    document.removeEventListener('mousedown', onDoc)
    document.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', placeSoon)
    window.removeEventListener('scroll', onScroll, true)
  }
  seen?.disconnect()
  seen = null
  if (on && btn.value && typeof IntersectionObserver !== 'undefined') {
    // closes when the button is scrolled out of its panel or its tab is hidden
    seen = new IntersectionObserver((entries) => { if (entries.some(en => !en.isIntersecting)) close() })
    seen.observe(btn.value)
  }
  if (!on && raf) { cancelAnimationFrame(raf); raf = 0 }
}
watch(open, (on) => { listen(on) })
onUnmounted(() => { listen(false) })
</script>
<!-- the shared .ui-btn / .ui-tab look is in src/web/ui-shared.css (always loaded) -->
