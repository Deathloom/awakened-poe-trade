// temporary (30 Dec 2026): prints the shape of the watcher sources, posts nothing
const UA = 'Orbhoarder-Discord-bot (+https://github.com/Deathloom/awakened-poe-trade)'
async function get (url, accept = 'application/json') {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept } })
  const t = await r.text()
  console.log(`\n### ${url} -> ${r.status} ${r.headers.get('content-type')} ${t.length} bytes`)
  return t
}
for (const u of ['https://www.pathofexile.com/news/rss', 'https://www.pathofexile.com/forum/view-forum/patch-notes/rss']) {
  try { const t = await get(u, 'application/rss+xml'); console.log(t.slice(0, 600).replace(/\s+/g, ' ')) } catch (e) { console.log('ERR', e.message) }
}
for (const id of [238960, 2694490]) {
  try {
    const t = await get(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${id}&count=12&maxlength=200&format=json`)
    const j = JSON.parse(t)
    for (const n of j.appnews?.newsitems ?? []) console.log([n.gid, new Date(n.date * 1000).toISOString().slice(0, 10), n.feedlabel, n.feedname, n.author, n.title, n.url].join(' | '))
  } catch (e) { console.log('ERR', e.message) }
}
