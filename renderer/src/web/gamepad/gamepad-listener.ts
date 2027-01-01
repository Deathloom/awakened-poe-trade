// Deathloom fork (1 Jan 2027, H9): reads Xbox and PlayStation pads in the overlay window with the
// browser's Gamepad API and asks main for the action a controller key is set to. It polls only
// while controller keys are on and a pad is connected, about 20 times a second.
import { AppConfig } from '@/web/Config'
import { Host } from '@/web/background/IPC'
import { cleanController, firedActions } from '@ipc/gamepad'

const POLL_MS = 50
let timer: ReturnType<typeof setInterval> | undefined
const prev = new Map<number, boolean[]>()

function poll () {
  const cfg = cleanController(AppConfig().controller)
  if (!cfg.enabled) { stop(); return }
  const pads = navigator.getGamepads?.() ?? []
  let any = false
  for (const p of pads) {
    if (!p || !p.connected) continue
    any = true
    const now = p.buttons.map(b => b.pressed)
    for (const action of firedActions(prev.get(p.index) ?? [], now, cfg.bindings)) {
      Host.sendEvent({ name: 'CLIENT->MAIN::gamepad-action', payload: { action } })
    }
    prev.set(p.index, now)
  }
  if (!any) stop()
}

function start () {
  if (timer || !cleanController(AppConfig().controller).enabled) return
  timer = setInterval(poll, POLL_MS)
}
function stop () {
  if (timer) clearInterval(timer)
  timer = undefined
  prev.clear()
}

// call once from the overlay window
export function initGamepad () {
  window.addEventListener('gamepadconnected', start)
  window.addEventListener('gamepaddisconnected', () => { if (!(navigator.getGamepads?.() ?? []).some(p => p?.connected)) stop() })
  // a pad already connected before the overlay loaded, or the switch turned on later
  setInterval(() => { if (!timer && cleanController(AppConfig().controller).enabled && (navigator.getGamepads?.() ?? []).some(p => p?.connected)) start() }, 10_000)
}
