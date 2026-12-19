// Deathloom fork (Gerhard 19 Dec 2026): the build gear Trade and Upgrade buttons
// search instant buyouts and leave the trade site's Miscellaneous yes/no filters at
// Any. The price check fills those from the item it reads (a build item that is not
// corrupted gets Corrupted: No, Mirrored: No and, in PoE2, Sanctified: No), which hid
// corrupted copies that would do the job. Numbers (gem level, item level, quality)
// stay. Used by gear-actions.ts (PoE1) and poe2-gear-trade.ts (PoE2).

type FilterGroups = Record<string, { filters?: Record<string, unknown> } | undefined>

/** Removes the Miscellaneous group's yes/no choices from a trade query, in place. */
export function clearMiscChoices<T extends { query: { filters?: object } }> (body: T): T {
  const filters = body.query.filters as FilterGroups | undefined
  const group = filters?.misc_filters
  if (!filters || !group?.filters) return body
  const kept = Object.entries(group.filters).filter(([, value]) =>
    !(value != null && typeof value === 'object' && 'option' in value))
  if (kept.length) {
    group.filters = Object.fromEntries(kept)
  } else {
    delete filters.misc_filters
  }
  return body
}
