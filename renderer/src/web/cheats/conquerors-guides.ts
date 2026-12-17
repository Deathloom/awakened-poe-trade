// Deathloom fork (17 Dec 2026): Conquerors of Wraeclast guide notes, on Gerhard's "Beta is
// fine but its lacking actual guides". Written by us in our own words from the public
// guides and patch-note summaries below (read by hand, never scraped or copied); each point
// links where it came from. `sure` says how far to trust a point:
//   game   = also matches the game's own tables in conquerors.json (patch 1.0.0.3.3)
//   two    = two or more guides or patch-note summaries say the same
//   one    = one guide only
//   unsure = early reports, untested, or guides disagree
// Re-check after each patch: the league is a week old and guides still change daily.
// Undo: git revert the PR that added this file (the Guides view goes with it).

export type GuideSure = 'game' | 'two' | 'one' | 'unsure'
export interface GuidePoint { text: string, sure: GuideSure, sources: string[] }
export interface GuideSection { id: string, title: string, points: GuidePoint[] }

export const GUIDES_UPDATED = '2026-12-17'
export const GUIDES_PATCH = '1.0.0c'

export const SURE_LABEL: Record<GuideSure, { label: string, help: string }> = {
  game: { label: 'game data', help: 'Also matches the game\'s own Conquerors tables' },
  two: { label: '2+ sources', help: 'Two or more guides or patch-note summaries agree' },
  one: { label: '1 source', help: 'One guide says so; not checked elsewhere' },
  unsure: { label: 'not sure', help: 'Early reports, untested, or the guides disagree' }
}

const PGG = 'https://pathofexile.gg/conquerors-of-wraeclast-league-guide/'
const PGG_C = 'https://pathofexile.gg/1-0-0c-patch-notes/'
const META = 'https://metaroad.gg/poe2/walkthroughs/poe2-conquerors-of-wraeclast-league-guide'
const CC_FACTION = 'https://conquestcapped.com/guides/path-of-exile-2/best-faction/'
const CC_TIERS = 'https://conquestcapped.com/guides/path-of-exile-2/farming-tier-list/'
const EGW = 'https://egamersworld.com/blog/poe-2-best-faction-in-conquerors-of-wraeclast-ezom-5mPawG3vVF'
// 17 Dec link review (Gerhard: "review all the links"): dropped Mobalytics' pre-launch
// preview (4 Dec) and expcarry's pre-launch commander page (13 Nov); added the 1.0 army and
// faction pages below (12-16 Dec, read by hand)
const PGG_ARMY = 'https://pathofexile.gg/conquerors-of-wraeclast-army-troops-guide/'
const PGG_FACTIONS = 'https://pathofexile.gg/conquerors-of-wraeclast-stronghold-factions-guide/'
const VAULT = 'https://www.poe-vault.com/poe2/guides/conquerors-of-wraeclast'
const DVING = 'https://dving.net/guides/poe-2-best-faction-guide'
const DESTRUCTOID = 'https://www.destructoid.com/best-faction-to-pick-in-path-of-exile-2-conquerors-of-wraeclast-league/'
const OL_FIXES = 'https://outputlag.com/guides/path-of-exile-2-1-0-patch-notes-changes/'
const OL_C = 'https://outputlag.com/news/path-of-exile-2-1-0-0c-patch-troop-gold-halved-veteran-elite-troops/'
const AOEAH_ATLAS = 'https://www.aoeah.com/news/4955--poe-2-10-atlas-tree--map-farming-strategies-conquerors-of-wraeclast'

export const GUIDES: GuideSection[] = [
  {
    id: 'patch',
    title: 'What changed in 1.0.0c (16 Dec)',
    points: [
      { text: 'Recruiting and upgrading troops in endgame maps costs half the gold it did. The patch 1.0.0c game data halves castle recruit gold too, and Compare troops shows the new costs.', sure: 'two', sources: [OL_C, PGG_C] },
      { text: 'Every endgame Conquerors mission now ends with a gold cache for the player who opened the map (not the rest of the party), to pay for troops lost in battle.', sure: 'two', sources: [OL_C, PGG_C] },
      { text: 'Recruitment Outposts on the Atlas now offer Veteran troops (50% more Army Power) and Elite troops (100% more). The game data lists all three ranks at the same power, so add the bonus yourself.', sure: 'two', sources: [OL_C, PGG_C] },
      { text: 'Crimson Copper, Crimson Leather and Crimson Silver are now Sanguar Resin, Sanguar Thread and Sanguar Oil. Update your loot filter if it names the old ones.', sure: 'two', sources: [OL_C, PGG_C] },
      { text: 'Missions that need a siege weapon now say so before you start, and commanders can bring back Verisium Alloys when you give them Expedition tablets.', sure: 'one', sources: [PGG_C] },
      { text: 'Sevira kills now count for The Reaper challenge. If you killed her before the patch, talk to Doryani or type /recheck_achievements.', sure: 'two', sources: [PGG_C, META] }
    ]
  },
  {
    id: 'start',
    title: 'Getting started',
    points: [
      { text: 'The war starts in Act 1: free the prisoners near Clearfell, then Varric runs the battles from your camp. Clearing war caches and overrun camps gives Supplies, which pay for buildings.', sure: 'two', sources: [PGG, META] },
      { text: 'Gold is the real limit this league. Hold on to it instead of spending it at early vendors.', sure: 'one', sources: [META] },
      { text: 'If a battle is going badly, respawn at a checkpoint or log out before your army is wiped and you keep the troops. Since 1.0.0b you can also retry an endgame battle by respawning.', sure: 'two', sources: [META, OL_FIXES] }
    ]
  },
  {
    id: 'faction',
    title: 'Picking a faction',
    points: [
      { text: 'Ezomyte is the usual league-start pick: the cheapest full castle (233,175 Supplies for all 23 buildings), the most troop types, and knights that deal double damage to Undead, which the Sanguar story is full of.', sure: 'game', sources: [CC_FACTION, DVING, EGW] },
      { text: 'Maraketh suits commander farming: five Trading Posts add 70% troop production between them. Its army leans on dazing, so it struggles against troops that cannot be dazed.', sure: 'two', sources: [CC_FACTION, DVING, PGG_FACTIONS] },
      { text: 'Karui has the toughest front line and a spirit line that cannot be dazed, which makes it the Hardcore pick. It is the dearest castle (258,000 Supplies) and its elite upgrades need Jade, so build the Jade Quarry early.', sure: 'game', sources: [CC_FACTION, DVING, PGG_FACTIONS] },
      { text: 'The guides do not all agree. Destructoid suggests Maraketh for new players, and poe-vault and metaroad say the gap is small because GGG has not published the faction bonuses. Treat any ranking as a starting point.', sure: 'unsure', sources: [DESTRUCTOID, VAULT, META] },
      { text: 'If you play with friends, join their faction: castle bonuses are shared.', sure: 'two', sources: [CC_FACTION, META] },
      { text: 'Most guides say a smaller faction gets more out of each castle it holds; poe-vault says bigger factions get the stronger item rarity bonus. Nobody has measured it yet.', sure: 'unsure', sources: [CC_FACTION, VAULT] },
      { text: 'The choice covers every character in the league. You can switch after the endgame story; players report a cooldown of about 8 hours.', sure: 'unsure', sources: [META, CC_FACTION] }
    ]
  },
  {
    id: 'castle',
    title: 'Building your castle',
    points: [
      { text: 'Build the free first building, then whatever your army is missing. Production upgrades pay back over the whole league, so take them early.', sure: 'one', sources: [CC_FACTION] },
      { text: 'Keep a stock of base troops before you pay for elite upgrades: losing a battle with no reserve stalls everything.', sure: 'one', sources: [CC_FACTION] },
      { text: 'Karui: Jade Carver cuts the Jade that upgrades need by 40%. Maraketh: Trading Posts I to V are the production upgrades.', sure: 'two', sources: [CC_FACTION, PGG_FACTIONS] },
      { text: 'The Castle planner tab adds up the Supplies for the buildings you pick, in the order the game requires.', sure: 'game', sources: [CC_FACTION] }
    ]
  },
  {
    id: 'battles',
    title: 'Winning battles',
    points: [
      { text: 'Adjacent means the squares in front, behind and to each side; Aligned means any straight line from the troop. Put Inspiring and Invigorating troops in line with your hardest hitters.', sure: 'game', sources: [META] },
      { text: 'Fire, cold and lightning deal double damage to troops vulnerable to them and half to troops resistant to them. Beasts are weak to lightning. The Counter advisor applies these rules for you.', sure: 'game', sources: [META, PGG_ARMY] },
      { text: 'Shield troops take 75% less damage from ranged attacks: put them in front against archer-heavy armies.', sure: 'game', sources: [PGG_ARMY, CC_FACTION] },
      { text: 'Against Undead armies, Ezomyte Royal Knights deal double damage and take nothing from Unholy Magic.', sure: 'game', sources: [CC_FACTION, EGW] },
      { text: 'Once the fight starts, push into the back line, kill their strongest troops, then the enemy commander. Use the commander\'s key on the treasury before you leave.', sure: 'one', sources: [META] },
      { text: 'Sieges need a siege weapon to break the walls, and you have to protect it while it works.', sure: 'one', sources: [PGG_C] },
      { text: 'Vampiric troops grow stronger with each other Vampiric troop, but since 1.0.0b only counting your own army.', sure: 'two', sources: [OL_FIXES, META] }
    ]
  },
  {
    id: 'commanders',
    title: 'Commanders',
    points: [
      { text: 'You can have up to three. Give one reserve troops, Waystones and a direction and it clears maps in real time, also while you are offline. Further and harder maps take longer.', sure: 'two', sources: [META, VAULT] },
      { text: 'Every run uses troops, so keep the castle producing. Tablets in the loadout steer the loot, and commanders can take Towers for Atlas vision.', sure: 'one', sources: [META] },
      { text: 'Their loot comes back without the gold, so start with cheap Waystones and compare what each run brings back with what it cost before you queue good maps. The Commanders tab keeps that log.', sure: 'two', sources: [META, VAULT] }
    ]
  },
  {
    id: 'crafting',
    title: 'Forgemarks and Bloodmarks',
    points: [
      { text: 'Put all your marks on an item first, then reforge once: each mark becomes a fractured modifier that nothing else can change. An item that already has a fractured modifier cannot be marked.', sure: 'two', sources: [META, PGG] },
      { text: 'Greater Forgemarks give a modifier of level 35 or higher, Perfect ones level 50 or higher.', sure: 'one', sources: [META] },
      { text: 'Upgrading Forgemarks raise a modifier by one tier but only work on Act 1 and 2 items up to item level 35.', sure: 'one', sources: [META] },
      { text: 'Bloodmarks add one exclusive Bloodforged modifier per item. Bloodvials, dropped by Sanguar bosses, put it in place of a suffix you choose.', sure: 'two', sources: [META, PGG] }
    ]
  },
  {
    id: 'atlas',
    title: 'Atlas farming with the league',
    points: [
      { text: 'Every castle your faction holds raises item rarity for the whole faction, more for the holder, and opens its Hunting Grounds maps. Held castles are also launch points on the Atlas.', sure: 'two', sources: [CC_FACTION, VAULT, META] },
      { text: 'When your faction loses a castle and takes it back, its Hunting Grounds reset and can be run again.', sure: 'two', sources: [META, CC_FACTION] },
      { text: 'Before attacking an enemy castle, use a Mark of Silas on it: the Bloodmoon drains its garrison over time.', sure: 'one', sources: [META] },
      { text: 'With 1.0.0c\'s cheaper troops and the gold cache after each mission, running endgame missions no longer drains gold the way it did in the first week.', sure: 'unsure', sources: [OL_C] },
      { text: 'Since 1.0.0b, the Arbiter of Ash and Arbiter of Divinity give Atlas passive points on every kill, not only the first.', sure: 'one', sources: [OL_FIXES] },
      { text: 'Nobody has measured castle farming profit yet: one creator rates held castles, treasuries and commanders as A tier, others leave it unrated. The Strategy advisor has a placeholder row until your own runs replace it.', sure: 'unsure', sources: [CC_TIERS] },
      { text: 'For plain currency the early favourites are Grand Expedition chest runs on tier 15 maps and Abyss; see the Strategy advisor for the current figures.', sure: 'two', sources: [CC_TIERS, AOEAH_ATLAS] }
    ]
  },
  {
    id: 'sevira',
    title: 'Sevira (league boss)',
    points: [
      { text: 'Take the three castles of the endgame story (Rathmire, Lazarin and Morukoa) and beat their warlords for three Sevira Signets.', sure: 'one', sources: [META] },
      { text: 'Then beat her army at the Frozen Lake, hand the Signets to the guardians in the Sanguar Sanctuary and fight her. She gives a tier 5 Waystone, three Perfect crafting materials and her treasury.', sure: 'one', sources: [META] }
    ]
  }
]

// the guide sites by name, for the link text
export function guideHost (url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}
