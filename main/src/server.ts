import { WebSocketServer, type WebSocket } from 'ws'
import { type AddressInfo } from 'net'
import { createServer } from 'http'
import { EventEmitter } from 'events'
import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { IpcEvent, IpcEventPayload, HostState } from '../../ipc/types'
import { ConfigStore } from './host-files/ConfigStore'
import { addFileUploadRoutes } from './host-files/file-uploads'
import type { AppUpdater } from './AppUpdater'
import type { Logger } from './RemoteLogger'
import { isAllowedRequest, safeJoin, requestKey, REMOTE_KEY_COOKIE, isLoopbackAddress, allowedFromOtherDevice, isClientEvent } from './request-guard'
import { remoteKey } from './remote-key'
import { remoteAccessOn } from './remote-access'

// Deathloom fork: where the server listens (Settings → Tools)
let listening: { host: string, port: number } | undefined
export function listenInfo () { return listening }

export const server = createServer()

// Deathloom fork: refuse requests and WebSocket upgrades from other web pages
// (see request-guard.ts). Checked before any route or the WebSocket server sees them.
// set in startServer: --listen, or "Phone or other devices" (remote-access.ts)
let listenHost: string | undefined = process.argv.find(arg => arg.startsWith('--listen='))?.split('=')[1]?.split(':')[0] || undefined
let rejectedCount = 0
const serverEmit = server.emit.bind(server)
server.emit = ((event: string, ...args: any[]) => {
  if (event === 'request' || event === 'upgrade') {
    const req = args[0]
    const key = listenHost ? requestKey(req.url, req.headers.cookie) : undefined
    if (!isAllowedRequest({ host: req.headers.host, origin: req.headers.origin, secFetchSite: typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : undefined, key, remoteAddress: req.socket?.remoteAddress ?? '' }, { listenHost, remoteKey: listenHost ? remoteKey() : undefined })) {
      if (rejectedCount++ < 20) {
        console.warn(`[server] refused ${event} ${String(req.url).slice(0, 80)} from origin=${String(req.headers.origin)} host=${String(req.headers.host)}`)
      }
      if (event === 'request') {
        const res = args[1]
        res.statusCode = 403
        res.end()
      } else {
        args[1].destroy()
      }
      return true
    }
    // Deathloom fork: a device that opened ?key=… keeps the key as a cookie, so the
    // page's own scripts and WebSocket get in without it in every URL
    if (event === 'request' && key && /[?&]key=/.test(String(req.url))) {
      args[1].setHeader('set-cookie', `${REMOTE_KEY_COOKIE}=${key}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`)
    }
  }
  return serverEmit(event, ...args)
}) as typeof server.emit
// Deathloom fork: see startServer
const STABLE_PORT = 47284
// Deathloom fork: Content-Security-Policy of the app pages (see the static file handler)
export const APP_CSP = "script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
const websocketServer = new WebSocketServer({ noServer: true })
let lastActiveClient: WebSocket | undefined
// Deathloom fork: the HUD window ("show while playing") connects as a second
// client. It only listens; replies meant for the overlay never go to it.
const hudClients = new WeakSet<WebSocket>()
// Deathloom fork: phones / other devices (not this PC): limited events, see allowedFromOtherDevice
const otherDeviceClients = new WeakSet<WebSocket>()
let refusedFromDevice = 0
// the client whose message is being handled right now (see replyTo)
let dispatchingSocket: WebSocket | undefined

addFileUploadRoutes(server)

if (!process.env.VITE_DEV_SERVER_URL) {
  server.addListener('request', (req, res) => {
    if (req.url?.startsWith('/config') || req.url?.startsWith('/uploads') || req.url?.startsWith('/proxy') || req.url?.startsWith('/live-data/') || req.url?.startsWith('/wiki-data/') || req.url?.startsWith('/cq-data/') || req.url?.startsWith('/learn-data/')) return

    // Deathloom fork: ignore the query string (the HUD window loads index.html?hud)
    const urlPath = req.url!.split('?')[0]
    const filePath = (urlPath === '/') ? '/index.html' : urlPath
    switch (path.extname(filePath)) {
      case '.html':
        res.setHeader('content-type', 'text/html')
        // Deathloom fork (F1 review, baseline 1.8): scripts only from the app itself
        // (no inline or injected scripts, no plugins), no <base> tricks, the page
        // can't be framed by other sites and forms only post back to the app
        res.setHeader('content-security-policy', APP_CSP)
        // the phone link's key must not leak in a Referer to anything the page loads
        res.setHeader('referrer-policy', 'no-referrer')
        break;
      case '.js': res.setHeader('content-type', 'text/javascript'); break;
      case '.json': res.setHeader('content-type', 'application/json'); break;
      case '.svg': res.setHeader('content-type', 'image/svg+xml'); break;
    }

    // Deathloom fork: never serve files outside the app folder; missing file = 404 (not an unhandled stream error)
    const full = safeJoin(__dirname, filePath)
    if (!full) {
      res.statusCode = 404
      res.end()
      return
    }
    fs.createReadStream(full)
      .on('error', () => {
        if (!res.headersSent) res.statusCode = 404
        res.end()
      })
      .pipe(res)
  })
}

const evBus = new EventEmitter()

export function onEventAnyClient<Name extends IpcEvent['name']> (
  name: Name,
  cb: (payload: IpcEventPayload<Name>) => void
) {
  evBus.on(name, cb)
}

export function sendEventTo (
  target: 'last-active' | 'any' | 'broadcast',
  event: IpcEvent
) {
  const msg = JSON.stringify(event)
  if (target === 'broadcast') {
    for (const client of websocketServer.clients) {
      client.send(msg)
    }
  } else {
    lastActiveClient?.send(msg)
  }
}

// Deathloom fork (Q6 review): the server pings every socket; one that didn't answer
// the previous ping (a locked phone, one that left the Wi-Fi) is dropped, so it
// doesn't count as connected for long.
export const HEARTBEAT_MS = 30 * 1000
const notAnswered = new WeakSet<WebSocket>()
setInterval(() => {
  for (const client of websocketServer.clients) {
    if (notAnswered.has(client)) {
      client.terminate()
      continue
    }
    notAnswered.add(client)
    try { client.ping() } catch {}
  }
}, HEARTBEAT_MS).unref()

// Deathloom fork (Q6 review): run for each window / phone that (re)connects, with a
// function that sends to just that socket (a phone dropped by the heartbeat reconnects
// on unlock and must get the current price alerts without asking)
const connectListeners: Array<(send: (event: IpcEvent) => void) => void> = []
export function onClientConnected (cb: (send: (event: IpcEvent) => void) => void) {
  connectListeners.push(cb)
}

// Deathloom fork (Q6 review): inside an onEventAnyClient handler: the event came from a phone / other device
export function fromOtherDevice (): boolean {
  return dispatchingSocket !== undefined && otherDeviceClients.has(dispatchingSocket)
}

// Deathloom fork (Q6): phones / other devices connected right now (price alerts
// fall back to a Windows notification when there are none)
export function otherDevicesConnected (): number {
  let n = 0
  for (const client of websocketServer.clients) {
    if (otherDeviceClients.has(client) && client.readyState === client.OPEN) n++
  }
  return n
}

// Deathloom fork: call this synchronously inside an onEventAnyClient handler to
// get a function that answers the client that sent the event (the overlay or
// the HUD window), even after async work. Falls back to the last-active client.
export function replyTo (): (event: IpcEvent) => void {
  const socket = dispatchingSocket ?? lastActiveClient
  return (event) => {
    if (socket && socket.readyState === socket.OPEN) socket.send(JSON.stringify(event))
  }
}

export interface ServerEvents {
  onEventAnyClient: typeof onEventAnyClient
  sendEventTo: typeof sendEventTo
  replyTo: typeof replyTo
}
export const eventPipe = {
  onEventAnyClient,
  sendEventTo,
  replyTo
}

server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/events' && req.url !== '/events?client=hud') {
    return req.destroy()
  }
  websocketServer.handleUpgrade(req, socket, head, (ws) => {
    if (req.url === '/events?client=hud') hudClients.add(ws)
    if (!isLoopbackAddress(req.socket?.remoteAddress)) otherDeviceClients.add(ws)
    websocketServer.emit('connection', ws, req)
  })
})

export async function startServer (
  appUpdater: AppUpdater,
  logger: Logger
): Promise<number> {
  const configStore = new ConfigStore(eventPipe)

  websocketServer.on('connection', (socket) => {
    const isHud = hudClients.has(socket)
    // Deathloom fork (Q6 review): a phone never becomes the "last active" window.
    // That one gets the price check's item text (clipboard) and OCR results: with a
    // phone connected last, the next price check went to the phone instead of the overlay.
    const isOtherDevice = otherDeviceClients.has(socket)
    if (!isHud && !isOtherDevice) lastActiveClient = socket
    socket.on('pong', () => { notAnswered.delete(socket) })
    // Deathloom fork: a window that (re)connects gets the updater state now. It only
    // read it once at load, so a broadcast missed while its socket was reconnecting
    // left "Checking for updates" on screen for good.
    socket.send(JSON.stringify({ name: 'MAIN->CLIENT::updater-state', payload: appUpdater.info }))
    for (const cb of connectListeners) {
      try {
        cb((event) => { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(event)) })
      } catch {}
    }
    socket.on('message', (bytes) => {
      // Deathloom fork (F1 review): a malformed message is dropped, not thrown in the
      // main process (it used to end up as an error report)
      let event: IpcEvent
      try {
        event = JSON.parse(bytes.toString('utf-8')) as IpcEvent
      } catch { return }
      if (!isClientEvent(event?.name)) return
      if (otherDeviceClients.has(socket) && !allowedFromOtherDevice(event.name, event.payload)) {
        if (refusedFromDevice++ < 20) console.warn(`[server] not from another device: ${event.name}`)
        return
      }
      if (event.name === 'CLIENT->MAIN::used-recently') {
        if (isHud || isOtherDevice) return
        lastActiveClient = socket
      }
      dispatchingSocket = socket
      try {
        evBus.emit(event.name, event.payload)
      } finally {
        dispatchingSocket = undefined
      }
    })
    socket.on('close', () => {
      const clients = [...websocketServer.clients].filter(c => !hudClients.has(c) && !otherDeviceClients.has(c))
      if (clients.length === 1) {
        lastActiveClient = clients[0]
        evBus.emit('CLIENT->MAIN::used-recently', { isOverlay: true })
      }
    })
    // the debug log goes to the window that just connected (not again to the
    // overlay when a phone connects, and never to a phone)
    if (!isHud && !isOtherDevice) {
      socket.send(JSON.stringify({ name: 'MAIN->CLIENT::log-entry', payload: { message: logger.history } }))
    }
  })

  server.addListener('request', async (req, res) => {
    if (req.url === '/config') {
      res.setHeader('content-type', 'application/json')
      const resBody: HostState = {
        version: app.getVersion(),
        updater: appUpdater.info,
        contents: await configStore.load()
      }
      res.end(JSON.stringify(resBody))
    }
  })

  // Deathloom fork: a fixed port in the installed app too. Browser storage is
  // per origin (incl. the port), so with upstream's random port the trade
  // ledger, guide progress, market watchlist etc. were lost on every restart.
  // If the port is taken, fall back to a random one (storage for that run only).
  let port = (process.env.VITE_DEV_SERVER_URL) ? 8584 : STABLE_PORT
  let host = '127.0.0.1'
  // --listen=[host][:port]
  const listenOpt = process.argv.find(arg => arg.startsWith('--listen'))
  if (listenOpt) {
    const [hostArg, portArg] = (listenOpt.split('=')[1] ?? '').split(':')
    if (hostArg) host = hostArg
    if (portArg) port = parseInt(portArg, 10)
  } else if (!process.env.VITE_DEV_SERVER_URL && remoteAccessOn()) {
    // Deathloom fork: Settings → Tools → Phone or other devices
    host = '0.0.0.0'
    listenHost = host
  }
  listening = { host, port }

  const listen = (p: number) => new Promise<number>((resolve, reject) => {
    server.listen({ port: p, host })
      .once('error', reject)
      .once('listening', () => {
        listening = { host, port: (server.address() as AddressInfo).port }
        resolve(listening.port)
      })
  })
  try {
    return await listen(port)
  } catch (err) {
    if (port !== STABLE_PORT || (err as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw err
    logger.write(`warn [server] port ${STABLE_PORT} is in use; using a random port (panel data saved in the app won't carry over this time)`)
    server.removeAllListeners('error')
    return await listen(0)
  }
}
