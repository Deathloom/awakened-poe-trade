// Deathloom fork (Gerhard 4 Dec 2026): GGG's newest Atlas tree export, fetched by
// the app (main/src/pob/GggTrees.ts, at most once a day, cached on this PC), so a
// new league's atlas tree shows up without a new Orbhoarder release. The bundled
// atlas-tree.json stays as the fallback (offline, first start, bad download).
// Call before the atlas views / tree generator run; never waits more than a few
// seconds.

import { Host } from '@/web/background/IPC'
import { isAtlasLayout, useAtlasLayout } from './atlas-tree'

let done: Promise<void> | null = null
let lastRequestId = 0

export function loadLatestAtlas (waitMs = 4000): Promise<void> {
  if (done) return done
  done = new Promise<void>((resolve) => {
    const requestId = ++lastRequestId
    const finish = () => { clearTimeout(timer); listener.abort(); resolve() }
    const timer = setTimeout(finish, waitMs)
    const listener = Host.onEvent('MAIN->CLIENT::ggg-tree', (e) => {
      if (e.requestId !== requestId) return
      if (e.ok && isAtlasLayout(e.layout)) useAtlasLayout(e.layout)
      finish()
    })
    Host.sendEvent({ name: 'CLIENT->MAIN::ggg-tree', payload: { requestId, kind: 'atlas' } })
  })
  return done
}
