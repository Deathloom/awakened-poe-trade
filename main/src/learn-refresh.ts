// Deathloom fork (new-player mode, 22 Dec 2026): pure helpers for LearnData (Learn's
// glossary and lessons, refreshed without a new release). No Electron here, so tests can
// load it.

const RAW = 'https://raw.githubusercontent.com/Deathloom/awakened-poe-trade/'
export const LEARN_GAMES = ['poe1', 'poe2'] as const
export type LearnGame = typeof LEARN_GAMES[number]

export const learnFile = (game: LearnGame) => `learn-${game}.json`

// Stable builds read the copy on master; test builds x.y.z-beta.N read dev, like the
// Conquerors data, so testers see new text first.
export function learnDataUrl (appVersion: string, game: LearnGame): string {
  return RAW + (/-beta\.\d+$/.test(appVersion) ? 'dev/' : 'master/') + 'renderer/public/data/learn/' + learnFile(game)
}

// The shape checks main makes before keeping a copy (the renderer checks every entry
// again, learn-data.ts isLearnData).
export function looksLikeLearn (x: unknown, game: LearnGame): x is { v: 1, rev: number } {
  const d = x as Record<string, unknown> | null
  return d != null && typeof d === 'object' && d.v === 1 && d.game === game &&
    typeof d.rev === 'number' && Number.isFinite(d.rev) && typeof d.checked === 'string' &&
    Array.isArray(d.glossary) && d.glossary.length >= 20 && Array.isArray(d.lessons)
}

// keep the downloaded copy only when it's the bundled revision or newer
export function keepLearn (remoteRev: number, bundledRev: number | undefined): boolean {
  return bundledRev == null || remoteRev >= bundledRev
}
