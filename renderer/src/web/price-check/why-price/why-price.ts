// Deathloom fork (1 Jan 2027, idea C5): "why this price". Which mods the trade search used and
// which it left out, from the filters the price check already built. Pure, PoE1 and PoE2.
// Tested in tests/why-price.test.mjs.

// the parts of a stat filter both games share
export interface WhyStat {
  text: string
  tag?: string
  hidden?: string
  disabled: boolean
  roll?: { min?: number | '' | null, max?: number | '' | null }
}
export interface WhyGroup { group: string, meta: WhyStat, stats: WhyStat[] }

export interface WhyLine { text: string, range?: string, why?: string }
export interface WhyPrice { kept: WhyLine[], dropped: WhyLine[] }

function range (s: WhyStat): string | undefined {
  const min = typeof s.roll?.min === 'number' ? s.roll.min : undefined
  const max = typeof s.roll?.max === 'number' ? s.roll.max : undefined
  if (min == null && max == null) return undefined
  if (min != null && max != null) return min === max ? `${min}` : `${min} to ${max}`
  return min != null ? `${min} or more` : `up to ${max!}`
}

// "#% increased Life" with its roll's #s: the text as the filter shows it
function label (s: WhyStat): string { return String(s.text ?? '').replace(/\s+/g, ' ').trim() }

export function whyPrice (stats: ReadonlyArray<WhyStat | WhyGroup>): WhyPrice {
  const kept: WhyLine[] = []
  const dropped: WhyLine[] = []
  const flat: WhyStat[] = []
  for (const s of stats) {
    if ('group' in s && typeof s.group === 'string' && Array.isArray((s as WhyGroup).stats)) flat.push(...(s as WhyGroup).stats)
    else flat.push(s as WhyStat)
  }
  for (const s of flat) {
    const text = label(s)
    if (!text) continue
    if (s.disabled || s.hidden) {
      dropped.push({ text, why: s.hidden ? s.hidden : 'left out (unticked, or not worth searching for)' })
    } else {
      kept.push({ text, range: range(s) })
    }
  }
  return { kept, dropped }
}

// the one line under the price: "Searched with 4 of 6 mods"
export function whyLine (w: WhyPrice): string {
  const all = w.kept.length + w.dropped.length
  if (!all) return 'Searched by name and base only'
  return `Searched with ${w.kept.length} of ${all} mods`
}
