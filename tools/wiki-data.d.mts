// Types for tools/wiki-data.mjs (imported by main/src/WikiData.ts).
export type WikiGame = 'poe1' | 'poe2'
export const GAMES: Record<WikiGame, { host: string, monsters: boolean, harvest: boolean }>
export const LICENCE: string
export const UA: string
export function plainText (s: unknown): string
export function buildWikiDrops (game: WikiGame, get: (url: string) => Promise<unknown>): Promise<object>
export function buildWikiContent (game: WikiGame, get: (url: string) => Promise<unknown>): Promise<object>
