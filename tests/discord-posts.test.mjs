// Deathloom fork (30 Dec 2026): scheduled Discord posts (tools/discord-posts.mjs), pure parts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poe1Movers, poe2Movers, moversText, isoWeek, allTips, tipText, healthText, statsText, testersPost, bugsToFile, issueFor, leagueGate, metaLeague, metaBuildsText, showcasePicksText, snowflakeMs } from '../tools/discord-posts.mjs'

const BLOB = '{"x":[{"name":"Divine Orb","chaos":250,"graph":[1,2,10]},{"name":"Mageblood","variant":"Heavy Belt","chaos":40000,"graph":[-5,-20]},{"name":"Cheap","chaos":2,"graph":[90]},{"name":"Flat","chaos":50,"graph":[]}]}'

test('movers: PoE1 from graph, cheap and graph-less items left out', () => {
  const rows = poe1Movers(BLOB)
  assert.deepEqual(rows.map(r => r.name), ['Divine Orb', 'Mageblood (Heavy Belt)'])
  const t = moversText('PoE1', 'Covens', rows, 'chaos')
  assert.match(t, /^\*\*PoE1 price movers in Covens\*\* \(poe.ninja, change over 7 days\)/)
  assert.match(t, /\*\*Up\*\*\n- Divine Orb: \+10% · 250 chaos/)
  assert.match(t, /\*\*Down\*\*\n- Mageblood \(Heavy Belt\): -20% · 40,000 chaos/)
  assert.equal(moversText('PoE1', 'X', [], 'chaos'), '')
})

test('movers: PoE2 exchange and unique lists, corrupted left out', () => {
  const rows = poe2Movers([
    { items: [{ id: 'a', name: 'Exalted Orb' }], lines: [{ id: 'a', primaryValue: 0.06, sparkline: { totalChange: 12 } }] },
    { lines: [{ name: 'Headhunter', baseType: 'Heavy Belt', primaryValue: 3, sparkLine: { totalChange: -8 } }, { name: 'Bad', primaryValue: 9, corrupted: true, sparkLine: { totalChange: 50 } }] }
  ])
  assert.deepEqual(rows.map(r => [r.name, r.change]), [['Exalted Orb', 12], ['Headhunter (Heavy Belt)', -8]])
})

test('tip of the week alternates games and steps through the tips', () => {
  const l1 = { guides: [{ title: 'G1', parts: [{ tips: ['one', 'two'] }] }] }
  const l2 = { guides: [{ title: 'G2', parts: [{ tips: ['zwei'] }] }] }
  assert.equal(allTips(l1).length, 2)
  assert.equal(isoWeek(new Date('2026-12-28T06:00:00Z')), 53)
  assert.equal(isoWeek(new Date('2027-01-04T06:00:00Z')), 1)
  assert.match(tipText(l1, l2, new Date('2027-01-04T06:00:00Z')), /Tip of the week \(PoE1\)\*\*: one/)
  assert.match(tipText(l1, l2, new Date('2027-01-11T06:00:00Z')), /Tip of the week \(PoE2\)\*\*: zwei/)
})

test('health: quiet below 3 failures, one line above', () => {
  assert.equal(healthText([{ cmd: 'price', outcome: 'ok', n: 50 }, { cmd: 'price', outcome: 'ninja-failed', n: 2 }]), '')
  assert.match(healthText([{ cmd: 'price', outcome: 'ninja-failed', n: 3 }]), /3 failed commands/)
  assert.match(statsText({ approximate_member_count: 12, approximate_presence_count: 3 }, [{ cmd: 'price', n: 40 }], '2027-01'), /Members: 12 \(online now: 3\)[\s\S]*40 \(price 40\)/)
})

test('test build post pings only the Testers role and fits Discord', () => {
  const p = testersPost('1.0.115-beta.2', '### What to test\n- [ ] **Price check:** a thing', '555')
  assert.match(p.content, /^<@&555> \*\*Test build 1\.0\.115-beta\.2 is out\.\*\*/)
  assert.match(p.content, /\*\*What to test\*\*\n- \[ \] \*\*Price check:\*\* a thing/)
  assert.deepEqual(p.allowed_mentions, { parse: [], roles: ['555'] })
  assert.deepEqual(testersPost('1.0.1', '', undefined).allowed_mentions, { parse: [] })
  assert.ok(testersPost('1.0.1', 'x\n'.repeat(3000), '1').content.length <= 1900)
})

test('#bugs: only posts tagged Send to GitHub and not yet On GitHub', () => {
  const forum = { id: 'f', available_tags: [{ id: 's', name: 'Send to GitHub', moderated: true }, { id: 'd', name: 'On GitHub', moderated: true }] }
  const threads = [
    { id: '1', parent_id: 'f', name: 'Crash on start', guild_id: 'g', applied_tags: ['s'] },
    { id: '2', parent_id: 'f', name: 'Done', applied_tags: ['s', 'd'] },
    { id: '3', parent_id: 'f', name: 'Untagged', applied_tags: [] },
    { id: '4', parent_id: 'other', name: 'Elsewhere', applied_tags: ['s'] }
  ]
  const r = bugsToFile(threads, forum)
  assert.deepEqual(r.threads.map(t => t.id), ['1'])
  assert.deepEqual(bugsToFile(threads, { id: 'f', available_tags: [] }).threads, [])
  // code review 30 Dec: a tag anyone may apply never files an issue
  assert.deepEqual(bugsToFile(threads, { id: 'f', available_tags: [{ id: 's', name: 'Send to GitHub' }] }).threads, [])
  const issue = issueFor(r.threads[0])
  // 1 Jan 2027: no member's words in the public issue
  assert.match(issue.title, /^\[Discord bug\] #bugs post \d+$/)
  assert.ok(!issue.title.includes('Crash on start') && !issue.body.includes('Crash on start'))
  assert.match(issue.body, /discord\.com\/channels\/g\/1/)
})

test('milestones: digests keep whole lines under 2,000 characters and name nobody by default', async () => {
  const { milestoneDigests, removalPlan, sqlId } = await import('../tools/discord-posts.mjs')
  const rows = [...Array(60)].map((_, i) => ({ id: i + 1, mkey: 'level-90', game: i % 2 ? 'poe2' : 'poe1', league: 'Keepers of the Flame', cls: null, name: null }))
  rows.push({ id: 99, mkey: 'not-a-milestone', game: 'poe1', league: 'x', cls: null, name: null })
  const dg = milestoneDigests(rows)
  assert.ok(dg.length >= 2)
  for (const d of dg) assert.ok(d.text.length <= 1900)
  assert.equal(dg.flatMap(d => d.ids).length, 60)
  assert.ok(dg[0].text.includes('- A player reached level 90 · PoE1, Keepers of the Flame'))
  const plan = removalPlan([{ id: 1, msg_id: '111' }, { id: 5, msg_id: '222' }], [{ id: 2, mkey: 'maps-100', game: 'poe1', league: 'K', msg_id: '111' }])
  assert.deepEqual(plan.map(p => [p.msg, p.edit === null]), [['111', false], ['222', true]])
  assert.ok(plan[0].edit.includes('ran 100 maps'))
  assert.equal(sqlId('a_x-1'), "'a_x-1'")
  assert.throws(() => sqlId("1'; DROP TABLE milestones; --"))
})

test('drops (A4): only names poe.ninja lists are posted, whole lines under 2,000 characters', async () => {
  const { ninjaKnows, dropDigests } = await import('../tools/discord-posts.mjs')
  const ninja = '{"lines":[{"name":"Mageblood","chaos":1}],"x":{"name":"Hinekora\'s Lock"}}'
  assert.equal(ninjaKnows(ninja, 'Mageblood'), true)
  assert.equal(ninjaKnows(ninja, "Hinekora's Lock"), true)
  assert.equal(ninjaKnows(ninja, 'Mage'), false)
  const rows = [
    { id: 1, item: 'Mageblood', band: '100+', game: 'poe1', league: 'Covens', name: null },
    { id: 2, item: 'Made up thing', band: '1-5', game: 'poe1', league: 'Covens', name: null }
  ]
  const dg = dropDigests(rows, r => ninjaKnows(ninja, r.item))
  assert.deepEqual(dg, [{ text: '**Drops**\n- A player found **Mageblood** (100+ divine) · PoE1, Covens', ids: [1] }])
})

test('code review 30 Dec: posts only for leagues poe.ninja lists; role codes only for the league on now', () => {
  const leagues = { poe1: { all: new Set(['Covens', 'Standard']), current: 'Covens' } }
  const rows = [
    { id: '1', game: 'poe1', league: 'Covens', claim_hash: 'h' },
    { id: '2', game: 'poe1', league: 'Standard', claim_hash: 'h' },
    { id: '3', game: 'poe1', league: 'buy gold here', claim_hash: null },
    { id: '4', game: 'poe2', league: 'Dawn', claim_hash: null }
  ]
  const g = leagueGate(rows, leagues)
  assert.deepEqual(g.post.map(r => r.id), ['1', '2'])
  assert.deepEqual(g.drop.map(r => r.id), ['3'])
  assert.deepEqual(g.unclaim.map(r => r.id), ['2'], 'no role for a Standard milestone')
  // poe2 leagues unknown (poe.ninja down): row 4 waits
})

// shape from poe.ninja's build-index-state, read 30 Dec 2026
test('30 Dec: Monday most played builds from poe.ninja build index, both games', () => {
  const idx = { leagueBuilds: [
    { leagueName: 'HC Covens', leagueUrl: 'covenshc', total: 9000, hardcore: true, frozen: false, statistics: [{ class: 'Juggernaut', skill: 'Cyclone', percentage: 9, trend: 0 }] },
    { leagueName: 'Covens', leagueUrl: 'covens', total: 124424, hardcore: false, frozen: false, statistics: [
      { class: 'Elementalist', skill: 'Ethereal Knives of the Massacre', percentage: 5.12523806079892, trend: -1 },
      { class: 'Chieftain', skill: 'Righteous Fire', percentage: 4.535409786006444, trend: 1 },
      { class: 'Slayer', skill: 'Cyclone of Tumult', percentage: 3.525308775905435, trend: 0 }] }
  ] }
  const lb = metaLeague(idx, 'Covens')
  assert.equal(lb.leagueUrl, 'covens')
  assert.equal(metaLeague(idx, 'Unknown').leagueUrl, 'covens', 'falls back to the first softcore league with figures')
  assert.equal(metaBuildsText('PoE1', lb, 1, 'https://poe.ninja/poe1/builds/covens'),
    '**PoE1 most played builds in Covens, week 1** (poe.ninja of 124,424 characters)\n' +
    '1. Elementalist · Ethereal Knives of the Massacre: 5.1% ↓\n' +
    '2. Chieftain · Righteous Fire: 4.5% ↑\n' +
    '3. Slayer · Cyclone of Tumult: 3.5%\n' +
    'More on [poe.ninja builds](<https://poe.ninja/poe1/builds/covens>). ↑ and ↓: share going up or down.')
  // PoE2's index gives classes only
  const p2 = { leagueName: 'Conquerors of Wraeclast', leagueUrl: 'conquerorsofwraeclast', total: 248350, statistics: [{ class: 'Master at Arms', percentage: 22.92, trend: 1 }] }
  assert.match(metaBuildsText('PoE2', p2, 1, 'x'), /\n1\. Master at Arms: 22\.9% ↑\n/)
  assert.equal(metaBuildsText('PoE2', { statistics: [] }, 1, 'x'), '')
  assert.ok(!metaBuildsText('PoE1', { leagueName: '@everyone', statistics: [{ class: '<@1>', percentage: 1 }] }, 1, 'x').includes('@'), 'no mentions from the data')
})

test('30 Dec: Thursday showcase picks: the week\'s posts with the most 🔥, none when nobody reacted', () => {
  const now = Date.UTC(2026, 11, 31)
  const since = now - 7 * 86400000
  const id = ms => ((BigInt(ms) - 1420070400000n) << 22n).toString()
  assert.equal(snowflakeMs(id(now - 1000)), now - 1000)
  const threads = [
    { id: id(now - 86400000), name: 'RF Chieftain *budget*', created: now - 86400000, fire: 3 },
    { id: id(now - 2 * 86400000), name: 'Totem @everyone build', created: now - 2 * 86400000, fire: 7 },
    { id: id(now - 3 * 86400000), name: 'No fire', created: now - 3 * 86400000, fire: 0 },
    { id: id(now - 9 * 86400000), name: 'Last week', created: now - 9 * 86400000, fire: 50 }
  ]
  const t = showcasePicksText(threads, 53, since)
  assert.equal(t.split('\n')[0], '**Showcase picks, week 53:** the #build-showcase posts tagged "Pick me" with the most 🔥 this week')
  assert.match(t.split('\n')[1], /^1\. <#\d+> Totem everyone build: 7 🔥$/)
  assert.match(t.split('\n')[2], /^2\. <#\d+> RF Chieftain budget: 3 🔥$/)
  assert.ok(!t.includes('Last week') && !t.includes('No fire'))
  assert.equal(showcasePicksText(threads.slice(2), 53, since), '', 'nothing this week: no post')
})
