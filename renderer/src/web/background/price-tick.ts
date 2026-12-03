// Deathloom fork (audit 3 Dec): one background clock for the price stores
// (PoE1 + PoE2 prices, PoE2 trade data) instead of a setInterval each. Every
// job still runs at its own pace; their load() calls throttle themselves and
// do nothing while no panel or price check wants prices.
const TICK_MS = 60 * 1000

interface Job { everyMs: number, last: number, run: () => unknown }

const jobs: Job[] = []
let timer: ReturnType<typeof setInterval> | undefined

export function onPriceTick (everyMs: number, run: () => unknown): void {
  jobs.push({ everyMs, last: Date.now(), run })
  if (timer === undefined) timer = setInterval(tick, TICK_MS)
}

function tick (): void {
  const now = Date.now()
  for (const job of jobs) {
    if (now - job.last < job.everyMs - TICK_MS / 2) continue
    job.last = now
    job.run()
  }
}
