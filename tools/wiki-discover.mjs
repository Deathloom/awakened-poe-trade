// temporary: read-only schema check of the wiki Cargo API (removed before merge)
const UA = 'Orbhoarder-data-builder (github.com/Deathloom/awakened-poe-trade)'
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
async function api (host, params) {
  const url = `${host}/w/api.php?` + new URLSearchParams({ format: 'json', ...params })
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  const t = await res.text()
  await sleep(600)
  try { return JSON.parse(t) } catch { return { status: res.status, text: t.slice(0, 200) } }
}
const show = (label, v, n = 4000) => console.log(`### ${label}\n` + JSON.stringify(v).slice(0, n))
for (const host of ['https://www.poewiki.net', 'https://www.poe2wiki.net']) {
  const tables = await api(host, { action: 'cargotables' })
  show(`${host} tables`, tables, 8000)
  const names = tables.cargotables ?? []
  const want = names.filter(n => /^items$|divination|^monsters$|harvest|syndicate|betrayal|expedition|^areas$|drop|reward|bestiary/i.test(n))
  for (const t of want) show(`${host} fields ${t}`, (await api(host, { action: 'cargofields', table: t })).cargofields, 3000)
  const q = (p) => api(host, { action: 'cargoquery', limit: '15', ...p })
  show(`${host} expedition uniques`, await q({ tables: 'items', fields: 'name,class_id,drop_text,drop_monsters,drop_areas,is_drop_restricted,drop_enabled', where: 'rarity_id="unique" AND (drop_text LIKE "%xpedition%" OR drop_text LIKE "%Olroth%" OR drop_text LIKE "%Medved%")' }), 6000)
  show(`${host} div cards`, await q({ tables: 'items', fields: 'name,class_id,drop_text,drop_monsters,drop_areas,drop_enabled,is_drop_restricted', where: 'class_id="DivinationCard" AND drop_enabled=1' }), 6000)
  show(`${host} syndicate`, await q({ tables: 'items', fields: 'name,class_id,rarity_id,drop_text', where: 'drop_text LIKE "%afehouse%" OR drop_text LIKE "%yndicate%"' }), 4000)
  show(`${host} harvest`, await q({ tables: 'items', fields: 'name,class_id,rarity_id,drop_text', where: 'drop_text LIKE "%Harvest%" OR drop_text LIKE "%Sacred Grove%"' }), 4000)
}
