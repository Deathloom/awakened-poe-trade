// Deathloom fork (Q6): price alerts. The rules live in main (apt-data/price-alerts.json)
// and are checked whenever the shared poe.ninja price list is downloaded (proxy.ts
// calls onNinjaDownload). Fired alerts go to every connected window, which includes a
// phone paired with the QR link; nothing is sent anywhere else. A Windows notification
// is the fallback when no phone is connected (or always, if the player asks for it).

import * as fs from 'fs'
import * as path from 'path'
import { randomBytes } from 'crypto'
import { app, Notification } from 'electron'
import type { ServerEvents } from './server'
import type { Logger } from './RemoteLogger'
import {
  checkAlerts, checkAlerts2, ninjaLeague, ninja2List, readAlertState, validateAlertInput, alertText, isDuplicateAlert,
  shouldNotifyPc, cleanAckIds, snoozeRule, PHONE_ACK_WAIT_MS, PRICE_ALERT_LAST_SAVE_MS,
  type PriceAlertState, type PriceAlertFired
} from '../../ipc/price-alerts'

function file (): string {
  return path.join(app.getPath('userData'), 'apt-data', 'price-alerts.json')
}

export class PriceAlerts {
  private state: PriceAlertState
  // fired alert ids still waiting for a phone's ack (only these are accepted, so a
  // late or made-up ack can't grow `acked`), and the ones a phone said it got
  private awaiting = new Set<string>()
  private acked = new Set<string>()
  private lastSavedAt = 0

  constructor (
    private server: ServerEvents,
    private logger: Logger,
    private phonesConnected: () => number,
    private fromOtherDevice: () => boolean
  ) {
    this.state = this.load()

    this.server.onEventAnyClient('CLIENT->MAIN::price-alerts', (req) => {
      const reply = this.server.replyTo()
      switch (req.op) {
        case 'list':
          reply({ name: 'MAIN->CLIENT::price-alerts', payload: this.state })
          return
        case 'ack':
          // only a phone's word counts (the PC's own windows always get it)
          if (!this.fromOtherDevice()) return
          for (const id of cleanAckIds(req.ids)) {
            if (this.awaiting.has(id)) this.acked.add(id)
          }
          return
        case 'add': {
          const input = validateAlertInput(req.rule, this.state.rules.length)
          if (typeof input === 'string' || isDuplicateAlert(this.state.rules, input)) {
            reply({ name: 'MAIN->CLIENT::price-alerts', payload: { ...this.state, error: typeof input === 'string' ? input : 'You already have this alert.' } })
            return
          }
          this.state = {
            ...this.state,
            rules: [...this.state.rules, { ...input, id: randomBytes(8).toString('hex'), createdAt: Date.now() }]
          }
          break
        }
        case 'remove':
          if (typeof req.id !== 'string') return
          this.state = { ...this.state, rules: this.state.rules.filter(r => r.id !== req.id) }
          break
        // 100 ideas #4: snooze one alert for an hour or a day (minutes 0 = wake it)
        case 'snooze':
          if (typeof req.id !== 'string' || this.fromOtherDevice()) return
          this.state = { ...this.state, rules: this.state.rules.map(r => r.id === req.id ? snoozeRule(r, req.minutes, Date.now()) : r) }
          break
        case 'clear-fired':
          this.state = { ...this.state, fired: [] }
          break
        case 'settings':
          this.state = { ...this.state, pcAlways: req.pcAlways === true }
          break
        default:
          return
      }
      this.save()
      this.broadcast()
    })
  }

  // a fresh (not cached) poe.ninja price list arrived; `target` is the path after /proxy/
  onNinjaDownload (target: string, statusCode: number, body: Uint8Array) {
    if (statusCode !== 200 || !this.state.rules.length) return
    // PoE1: the one dense list per league; PoE2 (parity P2): one list per type
    const league = ninjaLeague(target)
    const list2 = league ? null : ninja2List(target)
    if (league && !this.state.rules.some(r => r.league === league && !r.game)) return
    if (list2 && !this.state.rules.some(r => r.game === 'poe2' && r.league === list2.league && r.type === list2.type)) return
    if (!league && !list2) return
    try {
      const blob = Buffer.from(body.buffer, body.byteOffset, body.byteLength).toString('utf8')
      const now = Date.now()
      const res = league ? checkAlerts(this.state, blob, league, now) : checkAlerts2(this.state, JSON.parse(blob), list2!, now)
      this.state = res.state
      // only the "now" prices moved: keep them in memory (a 'list' or a new
      // connection gets them), save + show them at most once an hour
      if (!res.changed && !(res.lastChanged && now - this.lastSavedAt >= PRICE_ALERT_LAST_SAVE_MS)) return
      this.save()
      this.broadcast()
      if (res.fired.length) this.announce(res.fired)
    } catch (err) {
      this.logger.write(`error [price-alerts] ${(err as Error).message}`)
    }
  }

  private announce (fired: PriceAlertFired[]) {
    for (const f of fired) this.awaiting.add(f.id)
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::price-alert-fired', payload: { fired } })
    const phones = this.phonesConnected()
    this.logger.write(`info [price-alerts] ${fired.length} alert(s) fired; ${phones} phone(s) connected`)
    // a socket can look connected while the phone is locked: notify on the PC
    // unless a phone confirms it got the alert within a few seconds
    const decide = () => {
      const phoneAcked = fired.some(f => this.acked.has(f.id))
      for (const f of fired) { this.acked.delete(f.id); this.awaiting.delete(f.id) }
      if (shouldNotifyPc({ pcAlways: this.state.pcAlways, phoneAcked })) this.notifyPc(fired)
    }
    if (phones > 0 && !this.state.pcAlways) setTimeout(decide, PHONE_ACK_WAIT_MS)
    else decide()
  }

  private notifyPc (fired: PriceAlertFired[]) {
    if (!Notification.isSupported()) return
    const body = fired.map(alertText).join('\n')
    new Notification({ title: 'Orbhoarder price alert', body }).show()
  }

  // a window / phone that (re)connected
  sendStateTo (send: (event: { name: 'MAIN->CLIENT::price-alerts', payload: PriceAlertState }) => void) {
    send({ name: 'MAIN->CLIENT::price-alerts', payload: this.state })
  }

  private broadcast () {
    this.server.sendEventTo('broadcast', { name: 'MAIN->CLIENT::price-alerts', payload: this.state })
  }

  private load (): PriceAlertState {
    try {
      return readAlertState(JSON.parse(fs.readFileSync(file(), 'utf8')))
    } catch {
      return readAlertState(null)
    }
  }

  private save () {
    try {
      fs.mkdirSync(path.dirname(file()), { recursive: true })
      fs.writeFileSync(file(), JSON.stringify(this.state), 'utf8')
      this.lastSavedAt = Date.now()
    } catch (err) {
      this.logger.write(`error [price-alerts] could not save: ${(err as Error).message}`)
    }
  }
}
