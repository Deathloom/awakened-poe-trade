import type { Server } from 'http'
import { app, net, session } from 'electron'
import { existsSync, mkdirSync, readFileSync, promises as fsp } from 'fs'
import { join } from 'path'
import type { Logger } from './RemoteLogger'
import type { NinjaResult } from './problems'
import {
  isCacheableProxyRequest, isSharedGameDataRequest, ResponseCache, LastGoodStore, staleResponse,
  GAME_DATA_CACHE_TTL_MS, GAME_DATA_CACHE_MAX_ENTRIES,
  type CachedResponse, type LastGood, type LastGoodBackend
} from './proxy-cache'
import { forwardedRequestHeaders, sharedListRequestHeaders } from './proxy-headers'

// Deathloom fork: identify the tool on every request it forwards (GGG asks third-party
// tools to say who they are). Keeps Electron's browser string so nothing breaks.
export function lootGoblinUserAgent () {
  return `${app.userAgentFallback} Orbhoarder/${app.getVersion()} (+https://github.com/Deathloom/awakened-poe-trade)`
}

const PROXY_HOSTS = [
  { host: 'www.pathofexile.com', official: true },
  { host: 'ru.pathofexile.com', official: true },
  { host: 'pathofexile.tw', official: true },
  { host: 'poe.kakaogames.com', official: true },
  { host: 'poe.ninja', official: false },
  { host: 'www.poeprices.info', official: false },
]

const ninjaCache = new ResponseCache()
// Deathloom fork (review item 9): GGG's PoE2 trade item / stat lists, 2 h, all windows
const gameDataCache = new ResponseCache(GAME_DATA_CACHE_TTL_MS, GAME_DATA_CACHE_MAX_ENTRIES)

// Deathloom fork (N17): last good poe.ninja lists on disk (userData/ninja-last), so
// prices still work after a restart while poe.ninja is down. Prices only, no cookies.
function diskBackend (): LastGoodBackend | undefined {
  let dir: string
  try { dir = join(app.getPath('userData'), 'ninja-last') } catch { return undefined }
  return {
    read (name) {
      const meta = join(dir, name + '.json')
      if (!existsSync(meta)) return undefined
      const m = JSON.parse(readFileSync(meta, 'utf8')) as { at: number, statusCode: number, statusMessage: string, headers: Record<string, string | string[]> }
      if (typeof m.at !== 'number' || m.statusCode !== 200) return undefined
      return { at: m.at, value: { statusCode: 200, statusMessage: m.statusMessage ?? 'OK', headers: m.headers ?? {}, body: readFileSync(join(dir, name + '.bin')) } }
    },
    write (name, entry: LastGood) {
      const { body, ...rest } = entry.value
      void (async () => {
        mkdirSync(dir, { recursive: true })
        // body first: a meta file always has its body
        await fsp.writeFile(join(dir, name + '.bin'), body)
        await fsp.writeFile(join(dir, name + '.json'), JSON.stringify({ at: entry.at, ...rest }))
      })().catch(() => {})
    }
  }
}
const lastGood = new LastGoodStore(diskBackend())
const DOWNLOAD_TIMEOUT_MS = 60 * 1000

function downloadToMemory (options: Electron.ClientRequestConstructorOptions, label = 'poe.ninja'): Promise<CachedResponse> {
  return new Promise((resolve, reject) => {
    const proxyReq = net.request(options)
    // a stalled download must not keep the shared in-flight entry forever
    let settled = false
    const timer = setTimeout(() => {
      fail(new Error(`${label} download timed out`))
      proxyReq.abort()
    }, DOWNLOAD_TIMEOUT_MS)
    function fail (err: Error) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(err)
    }
    function done (value: CachedResponse) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    proxyReq.addListener('abort', () => { fail(new Error(`${label} download aborted`)) })
    proxyReq.addListener('response', (proxyRes) => {
      const headers = { ...proxyRes.headers }
      // `net.request` returns an already decoded body; the length is set when sent
      delete headers['content-encoding']
      delete headers['content-length']
      delete headers['transfer-encoding']
      // a kept copy is handed to other windows later: no cookies in it
      // (the session's own cookie jar still gets them through `net.request`)
      delete headers['set-cookie']
      const chunks: Buffer[] = []
      proxyRes.on('data', (chunk) => { chunks.push(chunk) })
      proxyRes.on('end', () => {
        done({
          statusCode: proxyRes.statusCode,
          statusMessage: proxyRes.statusMessage,
          headers,
          body: Buffer.concat(chunks)
        })
      })
      proxyRes.on('aborted', () => { fail(new Error(`${label} download aborted`)) })
      proxyRes.on('error', fail)
    })
    proxyReq.addListener('error', fail)
    proxyReq.end()
  })
}

export class HttpProxy {
  constructor (
    server: Server,
    logger: Logger,
    // Deathloom fork (Q6): told about each fresh poe.ninja price list (price alerts)
    onNinjaDownload?: (target: string, res: CachedResponse) => void,
    // Deathloom fork (problem dot): how each poe.ninja price list request ended
    onNinjaResult?: (target: string, res: NinjaResult) => void
  ) {
    const told = (target: string, res: NinjaResult) => {
      try { onNinjaResult?.(target, res) } catch {}
    }
    server.addListener('request', (req, res) => {
      if (!req.url?.startsWith('/proxy/')) return
      const host = req.url.split('/', 3)[2]

      const official = PROXY_HOSTS.find(entry => entry.host === host)?.official
      if (official === undefined) return req.destroy()

      for (const key in req.headers) {
        if (key.startsWith('sec-') || key === 'host' || key === 'origin' || key === 'content-length') {
          delete req.headers[key]
        }
      }

      const target = req.url.slice('/proxy/'.length)
      // shared poe.ninja lists: always asked for in full, never a bodiless 304
      const shared = isCacheableProxyRequest(req.method, target)
      // Deathloom fork (review item 9): GGG's PoE2 trade data, also kept for all windows
      // (in full too: a joined window must never get another window's bodiless 304)
      const gameData = !shared && isSharedGameDataRequest(req.method, target)
      const requestOptions: Electron.ClientRequestConstructorOptions = {
        url: 'https://' + target,
        method: req.method,
        headers: {
          // allow-list: never the remote-access key's cookie, referer or authorization
          ...((shared || gameData) ? sharedListRequestHeaders(req.headers) : forwardedRequestHeaders(req.headers)),
          // Deathloom fork (17 Nov 2026): GGG's sites get exactly the same browser
          // string as the "Browser" window. Cloudflare ties its check (cf_clearance)
          // to that string: a different one meant passing the check in the Browser
          // window never helped, and leagues / price checks kept failing.
          'user-agent': official ? app.userAgentFallback : lootGoblinUserAgent()
        },
        useSessionCookies: true,
        referrerPolicy: 'no-referrer-when-downgrade'
      }

      // Deathloom fork (F4a): poe.ninja's full price list is shared by all windows
      // for a few minutes instead of each one downloading it (see proxy-cache.ts)
      if (shared) {
        req.resume()
        ninjaCache.fetch(target, () => downloadToMemory(requestOptions).then((fresh) => {
          // only real downloads (not cache hits): the alerts follow the same refresh, no extra requests
          // PoE1 and (parity P2) PoE2 lists: PriceAlerts tells them apart
          if (onNinjaDownload) {
            try { onNinjaDownload(target, fresh) } catch (err) { logger.write(`error [price-alerts] ${(err as Error).message}`) }
          }
          lastGood.remember(target, fresh)
          return fresh
        }))
          // Deathloom fork (N17): poe.ninja down or erroring: the last good copy, marked as old
          .then((res) => {
            if (res.statusCode === 200) { told(target, { ok: true }); return res }
            const old = lastGood.stale(target)
            if (old) logger.write(`warn [cors-proxy] poe.ninja answered ${res.statusCode}: last good prices used (${host})`)
            told(target, { ok: false, staleAt: old?.at, error: `poe.ninja answered ${res.statusCode}` })
            return old ? staleResponse(old) : res
          }, (err: Error) => {
            const old = lastGood.stale(target)
            told(target, { ok: false, staleAt: old?.at, error: err.message })
            if (!old) throw err
            logger.write(`warn [cors-proxy] ${err.message}: last good prices used (${host})`)
            return staleResponse(old)
          })
          .then((cached) => {
            if (res.destroyed) return
            res.writeHead(cached.statusCode, cached.statusMessage, {
              ...cached.headers,
              'content-length': String(cached.body.byteLength)
            })
            res.end(cached.body)
          }, (err: Error) => {
            logger.write(`error [cors-proxy] ${err.message} (${host})`)
            res.destroy(err)
          })
        return
      }

      // Deathloom fork (review item 9): GGG's PoE2 trade item / stat lists. Same
      // request as before (official user-agent, session cookies for Cloudflare), one
      // download shared by every window for 2 hours; only 200s are kept and the kept
      // copy has no Set-Cookie. No poe.ninja status, price alerts or last good copy.
      if (gameData) {
        req.resume()
        gameDataCache.fetch(target, () => downloadToMemory(requestOptions, 'PoE2 trade data').then((fresh) => {
          logger.write(`info [cors-proxy] PoE2 trade data downloaded: ${target.slice(target.lastIndexOf('/') + 1)} answered ${fresh.statusCode}, ${fresh.body.byteLength} bytes${fresh.statusCode === 200 ? ' (shared by all windows for 2 h)' : ''}`)
          return fresh
        }))
          .then((cached) => {
            if (res.destroyed) return
            res.writeHead(cached.statusCode, cached.statusMessage, {
              ...cached.headers,
              'content-length': String(cached.body.byteLength)
            })
            res.end(cached.body)
          }, (err: Error) => {
            logger.write(`error [cors-proxy] ${err.message} (${host})`)
            res.destroy(err)
          })
        return
      }

      const proxyReq = net.request(requestOptions)
      proxyReq.addListener('response', (proxyRes) => {
        const resHeaders = { ...proxyRes.headers }
        // `net.request` returns an already decoded body
        delete resHeaders['content-encoding']
        res.writeHead(proxyRes.statusCode, proxyRes.statusMessage, resHeaders)
        ;(proxyRes as unknown as NodeJS.ReadableStream).pipe(res)
      })
      proxyReq.addListener('error', (err) => {
        logger.write(`error [cors-proxy] ${err.message} (${host})`)
        res.destroy(err)
      })
      req.pipe(proxyReq as unknown as NodeJS.WritableStream)
    })

    session.defaultSession.webRequest.onHeadersReceived((details, next) => {
      // Cloudflare sets cookies with Partitioned attribute, however `net.request` API
      // doesn't provide a way to specify partition key, so we simply remove it.
      const cookies = details.responseHeaders?.['set-cookie']
      if (cookies) {
        details.responseHeaders!['set-cookie'] = cookies.map(cookie => {
          return cookie.split(';')
            .filter(part => part.trim().toLowerCase() !== 'partitioned')
            .join(';')
        })
      }
      next({ responseHeaders: details.responseHeaders })
    })
  }
}
