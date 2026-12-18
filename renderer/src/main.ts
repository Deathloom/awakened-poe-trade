import { createApp, watch } from 'vue'
import App from './web/App.vue'
import * as I18n from './web/i18n'
import * as Data from './assets/data'
import { wantsPoe1Data } from './assets/data/poe1-data-policy'
import { IS_HUD, IS_HUD_SHARED, HUD_PANEL } from './web/hud/is-hud'
import { initConfig, AppConfig } from './web/Config'
import { Host } from './web/background/IPC'
import { startLevelRecorder } from './web/companion/char-level'
import { startPatchNotesWatch } from './web/patch-notes/patch-notes-store'
import { startBoardPing } from './web/trade-board/board'
import { startGroupSharePublisher } from './web/trade-board/group-share-store'
import { urlWithoutKey } from './web/strip-key'
import { iconUrl, currencyIcon, installIconFallback } from './web/ui/icons'
import { recordStartup } from './web/startup/startup-timing'

;(async function () {
  // the phone link's ?key=… was turned into a cookie by the server: drop it from the address
  const keyless = urlWithoutKey(location.href)
  if (keyless !== undefined) history.replaceState(null, '', keyless)
  await initConfig()
  const i18nPlugin = await I18n.init(AppConfig().language)
  // review item 8: the PoE1 item/stat data only where it's needed (poe1-data-policy.ts)
  const dataWindow = { hudPanel: IS_HUD ? (IS_HUD_SHARED ? 'all' : HUD_PANEL) : null }
  await Data.init(AppConfig().language, { items: wantsPoe1Data(dataWindow, AppConfig().game) })
  await Host.init()

  // a switch to PoE1 (Auto follows the focused game) loads it in the background
  watch(() => AppConfig().game, (game) => {
    if (wantsPoe1Data(dataWindow, game)) Data.ensurePoe1Data().catch(console.error)
  })

  watch(() => AppConfig().language, async () => {
    await Data.loadForLang(AppConfig().language)
    await I18n.loadLang(AppConfig().language)
  })

  // Deathloom fork: errors in the overlay pages go into the automatic problem report
  const qs = new URLSearchParams(location.search)
  const where = qs.get('hud') ? `hud=${qs.get('hud')}` : qs.has('desktop') ? 'desktop' : 'overlay'
  const report = (err: unknown, extra?: string) => {
    const e = err instanceof Error ? err : new Error(String(err))
    // a cancelled request (newer one started, window closed) isn't a bug
    if (e.name === 'AbortError') return
    Host.sendEvent({ name: 'CLIENT->MAIN::report-error', payload: { message: e.message, stack: e.stack, where: extra ? `${where}, ${extra}` : where } })
  }
  window.addEventListener('error', (ev) => { report(ev.error ?? ev.message) })
  window.addEventListener('unhandledrejection', (ev) => { report(ev.reason) })

  // Deathloom fork: the overlay window runs as long as Orbhoarder does; it
  // records character levels from Client.txt for the levelling planner
  if (where === 'overlay') {
    // idea 42: time from the window opening to ready for a price check
    recordStartup(performance.now())
    startLevelRecorder()
    // and checks GGG's forum for new patch notes (one window only)
    startPatchNotesWatch()
    // Deathloom fork (Q23): tells you once about friends' board matches
    startBoardPing()
    // Deathloom fork (N12, N14): race card / Shopping list shared with your group (when on)
    startGroupSharePublisher()
  }

  // Deathloom fork: GGG CDN icons that can't load show our own glyph
  installIconFallback()

  const app = createApp(App)
  // Deathloom fork: icon registry in every template ($icon('delirium'), $cur('divine', 2))
  app.config.globalProperties.$icon = iconUrl
  app.config.globalProperties.$cur = currencyIcon
  app.config.errorHandler = (err, instance, info) => {
    console.error(err)
    report(err, `${instance?.$options.name ?? instance?.$options.__name ?? 'component'} ${info}`)
  }
  app
    .use(i18nPlugin)
    .mount('#app')
})()
