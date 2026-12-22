// Deathloom fork (screen tests, 22 Dec 2026): a stand-in for the Electron main process,
// so the built renderer (renderer/dist) runs in a plain browser for the Playwright
// screen tests. It serves the files, answers /config, and keeps the /events socket open.
// It records what the page sends over the socket: saved settings (so a test can switch
// the game and reload) and the app's own error reports (a test fails on any).
//   node tests/screens/mock-host.mjs [port]
// Test-only endpoints: GET /__test/errors, POST /__test/reset
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, normalize, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const DIST = join(HERE, '..', '..', 'renderer', 'dist')
const PORT = Number(process.argv[2] || process.env.SCREENS_PORT || 4173)
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
}

export const state = { contents: null, errors: [], saves: 0 }

export function resetState () {
  state.contents = null
  state.errors = []
  state.saves = 0
}

// one IPC event from the page (already JSON-parsed)
export function onClientEvent (ev) {
  if (!ev || typeof ev.name !== 'string') return
  if (ev.name === 'CLIENT->MAIN::save-config' && typeof ev.payload?.contents === 'string') {
    state.contents = ev.payload.contents
    state.saves++
  } else if (ev.name === 'CLIENT->MAIN::report-error') {
    state.errors.push({ message: String(ev.payload?.message ?? ''), where: String(ev.payload?.where ?? ''), stack: String(ev.payload?.stack ?? '').slice(0, 2000) })
  }
}

// a file under dist for a request path; null when it would leave dist
export function distPath (urlPath) {
  let p
  try { p = decodeURIComponent(urlPath.split('?')[0]) } catch { return null }
  if (p.endsWith('/')) p += 'index.html'
  const full = normalize(join(DIST, p))
  return full.startsWith(DIST) ? full : null
}

// WebSocket frames from a browser (masked, text, possibly several per chunk)
export function decodeFrames (buf) {
  const out = []
  let i = 0
  while (i + 2 <= buf.length) {
    const op = buf[i] & 0x0f
    const masked = (buf[i + 1] & 0x80) !== 0
    let len = buf[i + 1] & 0x7f
    let at = i + 2
    if (len === 126) { if (at + 2 > buf.length) break; len = buf.readUInt16BE(at); at += 2 } else if (len === 127) { if (at + 8 > buf.length) break; len = Number(buf.readBigUInt64BE(at)); at += 8 }
    const maskAt = at
    if (masked) at += 4
    if (at + len > buf.length) break
    const data = Buffer.from(buf.subarray(at, at + len))
    if (masked) for (let k = 0; k < len; k++) data[k] ^= buf[maskAt + (k % 4)]
    out.push({ op, data })
    i = at + len
  }
  return { frames: out, rest: buf.subarray(i) }
}

function json (res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

export function startServer (port = PORT) {
  const server = createServer(async (req, res) => {
    const url = req.url || '/'
    if (url === '/config') return json(res, 200, { version: '0.0.0-screens', updater: { state: 'initial' }, contents: state.contents })
    if (url === '/__test/errors') return json(res, 200, state.errors)
    if (url === '/__test/reset' && req.method === 'POST') { resetState(); return json(res, 200, { ok: true }) }
    // no network for the app in tests: proxied sites and the main process's own endpoints answer "unavailable"
    if (url.startsWith('/proxy/') || url.startsWith('/uploads/')) return json(res, 503, { error: 'not available in screen tests' })
    const file = distPath(url)
    if (!file) return json(res, 400, { error: 'bad path' })
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' })
      res.end(body)
    } catch {
      if (!extname(url.split('?')[0])) {
        // an app route: the page itself
        const body = await readFile(join(DIST, 'index.html'))
        res.writeHead(200, { 'Content-Type': TYPES['.html'] })
        res.end(body)
      } else json(res, 404, { error: 'not found' })
    }
  })
  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key']
    if (!(req.url || '').startsWith('/events') || !key) { socket.destroy(); return }
    const accept = createHash('sha1').update(key + WS_GUID).digest('base64')
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`)
    let pending = Buffer.alloc(0)
    socket.on('data', (chunk) => {
      const { frames, rest } = decodeFrames(Buffer.concat([pending, chunk]))
      pending = Buffer.from(rest)
      for (const f of frames) {
        if (f.op === 8) { socket.end(); return }
        if (f.op !== 1) continue
        try { onClientEvent(JSON.parse(f.data.toString('utf8'))) } catch {}
      }
    })
    socket.on('error', () => {})
  })
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  startServer().then(() => console.log(`screen-test host on http://127.0.0.1:${PORT}`))
}
