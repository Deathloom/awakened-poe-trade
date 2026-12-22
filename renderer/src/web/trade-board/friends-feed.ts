// Deathloom fork (N13): friends' activity feed. One line per thing your group did:
// board posts and replies (friends' trade board) and builds a Pull brought in new or
// changed (build sharing). Built from what Orbhoarder already has; nothing extra is
// asked of GitHub. Pure (tested in tests/friends-feed.test.mjs).

export interface FeedListing {
  number: number
  kind: 'give' | 'sell' | 'wanted'
  name: string
  author: string
  created: number
  mine: boolean
  price?: { amount: number, currency: string }
  comments: Array<{ author: string, created: number, type: 'claim' | 'have' | 'note' | 'reserve' | 'release' }>
}
export interface FeedBuild { player: string, name: string, kind: 'changed' | 'new', time: number }

export interface FeedLine {
  at: number
  who: string
  text: string
  icon: string
  // board listing number (the line opens it), if any
  listing?: number
}

export const FEED_MAX = 40

export function friendsFeed (listings: FeedListing[], builds: FeedBuild[], login = '', max = FEED_MAX): FeedLine[] {
  const me = login.toLowerCase()
  const who = (name: string) => (me && name.toLowerCase() === me) ? 'You' : name
  const out: FeedLine[] = []
  // "You give", "anna gives"
  const s = (name: string) => name === 'You' ? '' : 's'
  for (const l of listings) {
    const author = who(l.author)
    if (l.created > 0) {
      const what = l.kind === 'give'
        ? `give${s(author)} away ${l.name}`
        : l.kind === 'sell'
          ? `sell${s(author)} ${l.name}${l.price ? ` for ${l.price.amount} ${l.price.currency}` : ''}`
          : `want${s(author)} ${l.name}`
      out.push({ at: l.created, who: author, text: what, icon: l.kind === 'wanted' ? 'fa-search' : l.kind === 'sell' ? 'fa-tags' : 'fa-gift', listing: l.number })
    }
    for (const c of l.comments) {
      if (!(c.created > 0)) continue
      const by = who(c.author)
      const verb = c.type === 'claim' ? 'claimed' : c.type === 'have' ? `ha${by === 'You' ? 've' : 's'} one for` : c.type === 'reserve' ? 'set aside' : c.type === 'release' ? 'released' : 'replied on'
      const whose = l.mine ? 'your' : author === by ? (by === 'You' ? 'your' : 'their') : `${author}'s`
      out.push({ at: c.created, who: by, text: `${verb} ${whose} ${l.name}`, icon: 'fa-comment', listing: l.number })
    }
  }
  for (const b of builds) {
    if (!(b.time > 0)) continue
    out.push({ at: b.time, who: b.player, text: `${b.kind === 'new' ? 'shared a new build' : 'updated the build'} ${b.name}`, icon: 'fa-hammer' })
  }
  return out.sort((a, b) => b.at - a.at).slice(0, max)
}

export function agoText (at: number, now: number): string {
  const m = Math.max(0, Math.floor((now - at) / 60_000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} days ago`
}
