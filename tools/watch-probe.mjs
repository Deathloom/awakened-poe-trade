// temporary (30 Dec 2026): prints the shape of the watcher sources, posts nothing
const UA = 'Orbhoarder-Discord-bot (+https://github.com/Deathloom/awakened-poe-trade)'
async function get (url, accept = 'application/json') {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept } })
  const t = await r.text()
  console.log(`\n### ${url} -> ${r.status} ${r.headers.get('content-type')} ${t.length} bytes`)
  return t
}
function shape (v, d = 0) {
  if (d > 3) return typeof v
  if (Array.isArray(v)) return v.length ? [`len ${v.length}`, shape(v[0], d + 1)] : []
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).slice(0, 25).map(([k, x]) => [k, shape(x, d + 1)]))
  return typeof v === 'string' ? `s:${v.slice(0, 40)}` : v
}
for (const g of ['poe1', 'poe2']) {
  try {
    const t = await get(`https://poe.ninja/${g}/api/data/build-index-state`)
    const j = JSON.parse(t)
    console.log(JSON.stringify(shape(j)).slice(0, 4000))
    const lb = j.leagueBuilds?.[0]
    if (lb) console.log('FIRST', JSON.stringify(lb).slice(0, 3000))
  } catch (e) { console.log('ERR', e.message) }
}
for (const u of ['https://www.pathofexile.com/forum/view-forum/patch-notes', 'https://www.pathofexile.com/forum/view-forum/2212', 'https://www.pathofexile.com/forum/view-forum/2213']) {
  try {
    const t = await get(u, 'text/html')
    const title = /<title>([^<]*)<\/title>/.exec(t)?.[1]
    console.log('TITLE', title)
    const links = [...t.matchAll(/href="(\/forum\/view-thread\/\d+)"[^>]*>([^<]{3,120})</g)].slice(0, 12).map(m => `${m[1]} | ${m[2].trim()}`)
    console.log(links.join('\n'))
    const dates = [...t.matchAll(/class="post_date"[^>]*>([^<]+)</g)].slice(0, 5).map(m => m[1])
    console.log('DATES', dates.join(' ; '))
    const i = t.indexOf('view-thread'); console.log('SNIP', t.slice(Math.max(0, i - 600), i + 400).replace(/\s+/g, ' '))
  } catch (e) { console.log('ERR', e.message) }
}
