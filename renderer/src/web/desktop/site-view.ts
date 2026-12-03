import { computed, onMounted, ref, shallowRef } from 'vue'

// Deathloom fork (audit 3 Dec): the embedded-site panels (poe.ninja, trade site,
// poelab) share this webview state and their back / forward / reload bar
// (SiteNavButtons.vue) instead of each keeping a copy.
export interface WebviewTag extends HTMLElement {
  getURL: () => string
  loadURL: (url: string) => Promise<void>
  canGoBack: () => boolean
  canGoForward: () => boolean
  goBack: () => void
  goForward: () => void
  reload: () => void
}

// bind the returned webviewEl as the <webview ref="webviewEl">; onReady runs once
// after the first dom-ready
export function useSiteView (initial: string, onReady?: () => void) {
  const webviewEl = shallowRef<WebviewTag>()
  const ready = ref(false)
  const view = computed(() => ready.value ? webviewEl.value : undefined)
  const url = ref(initial)
  const loading = ref(false)
  const canBack = ref(false)
  const canForward = ref(false)

  function refresh () {
    const w = webviewEl.value
    if (!w || !ready.value) return
    url.value = w.getURL()
    canBack.value = w.canGoBack()
    canForward.value = w.canGoForward()
  }

  function go (to: string) {
    if (!ready.value) return
    webviewEl.value?.loadURL(to).catch(() => {})
  }

  function openExternal () {
    window.open(url.value)
  }

  onMounted(() => {
    const w = webviewEl.value!
    w.addEventListener('dom-ready', () => { ready.value = true; refresh(); onReady?.() }, { once: true })
    w.addEventListener('did-start-loading', () => { loading.value = true })
    w.addEventListener('did-stop-loading', () => { loading.value = false; refresh() })
    w.addEventListener('did-navigate', refresh)
    w.addEventListener('did-navigate-in-page', refresh)
  })

  return { webviewEl, ready, view, url, loading, canBack, canForward, go, openExternal }
}
