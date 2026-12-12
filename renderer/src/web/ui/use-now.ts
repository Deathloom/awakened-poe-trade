import { onUnmounted, ref, type Ref } from 'vue'

// Deathloom fork (audit 3 Dec): one "now" clock for "… ago" texts and timers.
// Ticks every intervalMs while the window is shown and stops on unmount.
export function useNow (intervalMs: number): Ref<number> {
  const now = ref(Date.now())
  const timer = setInterval(() => {
    if (document.visibilityState === 'visible') now.value = Date.now()
  }, intervalMs)
  onUnmounted(() => { clearInterval(timer) })
  return now
}
