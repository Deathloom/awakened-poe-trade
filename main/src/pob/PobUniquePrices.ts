// Deathloom fork (B4, 3 Dec 2026): writes the poe.ninja unique prices the overlay
// made (renderer/src/web/background/pob-unique-prices.ts) next to that game's PoB
// window: <PoB folder>\runtime\orbhoarder-unique-prices.txt. Fixed file name, plain
// text with the expected header, size-capped, at most once every 5 minutes per game.
// The PoB forks read it for prices in the Items tab unique list.

import * as fs from 'node:fs'
import * as path from 'node:path'

export const POB_PRICE_FILE = 'orbhoarder-unique-prices.txt'
const HEADER = '#orbhoarder-unique-prices v1\t'
const MAX_BYTES = 1_000_000
const MIN_GAP_MS = 5 * 60 * 1000

export function validPriceFile (game: unknown, text: unknown): game is 'poe1' | 'poe2' {
  return (game === 'poe1' || game === 'poe2') &&
    typeof text === 'string' &&
    text.length <= MAX_BYTES &&
    text.startsWith(HEADER + game + '\t') &&
    !text.includes('\0')
}

export class PobUniquePrices {
  private lastWrite: Record<string, number> = {}

  constructor (
    private dirOf: (game: 'poe1' | 'poe2') => string | null | undefined,
    private log: (line: string) => void
  ) {}

  write (game: unknown, text: unknown, now = Date.now()) {
    if (!validPriceFile(game, text)) return
    if (now - (this.lastWrite[game] ?? 0) < MIN_GAP_MS) return
    const dir = this.dirOf(game)
    if (!dir) return
    const runtime = path.join(dir, 'runtime')
    if (!fs.existsSync(runtime)) return
    this.lastWrite[game] = now
    const file = path.join(runtime, POB_PRICE_FILE)
    const tmp = file + '.tmp'
    try {
      fs.writeFileSync(tmp, text as string, 'utf8')
      fs.renameSync(tmp, file)
    } catch (e) {
      this.log(`warn [PoB] unique prices not written: ${(e as Error).message}`)
      try { fs.unlinkSync(tmp) } catch {}
    }
  }
}
