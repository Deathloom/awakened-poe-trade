// Deathloom fork (Content value wave 4, 12 Dec 2026): PoE2 lists that come straight
// from poe.ninja's PoE2 lists, so no item names to keep up to date after the 1.0
// launch: socketables (Runes, Soul Cores, Idols), unique Precursor Tablets and unique
// Trial of the Sekhemas relics. Written the day after PoE2 1.0 (11 Dec
// 2026): the text is kept general on purpose; check it again once the league settles.
import type { ContentDef } from './content-value'

const UPDATED = '2026-12-12'

export const SOCKETABLES_CONTENT_POE2: ContentDef = {
  id: 'socketables',
  name: 'Runes, Soul Cores and Idols',
  game: 'poe2',
  summary: 'Socketables go into the sockets of your gear for a fixed bonus. Most are worth little, a few are worth a lot: this list is today\'s poe.ninja prices, most valuable first.',
  farm: [
    'Pick up the ones at the top of this list; the rest are only worth it in bulk.',
    'Sell them on the Currency Exchange, or socket the ones your build wants.',
    'Unsure: written the day after the 1.0 launch; drop places may have changed.'
  ],
  sources: [
    { label: 'Runes (poe2wiki)', url: 'https://www.poe2wiki.net/wiki/Rune' },
    { label: 'Soul Cores (poe2wiki)', url: 'https://www.poe2wiki.net/wiki/Soul_Core' }
  ],
  updated: UPDATED,
  hint: 'Today\'s poe.ninja Runes, Soul Cores and Idols lists. Click a row for what it\'s for.',
  rows: [],
  ninjaRows: [
    { type: 'Runes', top: 20, tier: 'Rune', howTo: 'Socketable: put it in a socket on gear or a weapon for its bonus, or sell it on the Currency Exchange.' },
    { type: 'SoulCores', top: 15, tier: 'Soul Core', howTo: 'Socketable: put it in a socket on gear or a weapon for its bonus, or sell it on the Currency Exchange.' },
    { type: 'Idols', top: 15, tier: 'Idol', howTo: 'Socketable: put it in a socket on gear or a weapon for its bonus, or sell it on the Currency Exchange.' }
  ]
}

export const TABLETS_CONTENT_POE2: ContentDef = {
  id: 'tablets',
  name: 'Precursor Tablets (unique)',
  game: 'poe2',
  summary: 'Precursor Tablets go into a Tower on the atlas and add their modifiers to the maps around it. The unique ones sell for the most: this list is today\'s poe.ninja unique tablet prices.',
  farm: [
    'Unique tablets drop in Waystone maps like other uniques; keep the ones at the top of this list.',
    'Use one in a Tower when your strategy wants its mods, or sell it.',
    'Plain (magic and rare) tablets aren\'t on poe.ninja: check those with the price check.'
  ],
  sources: [{ label: 'Precursor Tablet (poe2wiki)', url: 'https://www.poe2wiki.net/wiki/Precursor_Tablet' }],
  updated: UPDATED,
  hint: 'Today\'s poe.ninja unique tablets list. Click a row for what it\'s for.',
  rows: [],
  ninjaRows: [
    { type: 'UniqueTablets', top: 20, tier: 'Tablet', howTo: 'Unique Precursor Tablet: use it in a Tower on the atlas for its modifiers on the maps around it, or sell it.' }
  ]
}

export const TRIALS_CONTENT_POE2: ContentDef = {
  id: 'sekhemas',
  name: 'Trial of the Sekhemas relics',
  game: 'poe2',
  summary: 'Relics are only used inside the Trial of the Sekhemas, where they give bonuses for the run. The unique ones can sell well: this list is today\'s poe.ninja unique relic prices.',
  farm: [
    'Relics come from the Trial of the Sekhemas itself; run it with a Barya.',
    'Keep the relics at the top of this list or sell them; put the ones you use in your relic altar.',
    'Unsure: written the day after the 1.0 launch.'
  ],
  sources: [{ label: 'Trial of the Sekhemas (poe2wiki)', url: 'https://www.poe2wiki.net/wiki/Trial_of_the_Sekhemas' }],
  updated: UPDATED,
  hint: 'Today\'s poe.ninja unique relics list. Click a row for what it\'s for.',
  rows: [],
  ninjaRows: [
    { type: 'UniqueSanctumRelics', top: 20, tier: 'Relic', howTo: 'Unique relic for the Trial of the Sekhemas: slot it in your relic altar for its bonus in the Trial, or sell it.' }
  ]
}

// Deathloom fork (idea 8, 17 Dec 2026): Conquerors of Wraeclast league items. poe.ninja's
// API docs list a PoE2 "Forgemarks" exchange list (Forgemarks and Bloodmarks); item names
// checked on poe2db the same day. The site itself couldn't be reached from the build box.
export const CONQUERORS_CONTENT_POE2: ContentDef = {
  id: 'conquerors',
  name: 'Conquerors: Forgemarks and Bloodmarks',
  game: 'poe2',
  summary: 'The league\'s own crafting currency: Forgemark irons, hides, golds and Bloodstone, plus Bloodmark vials. This list is today\'s poe.ninja prices, most valuable first.',
  farm: [
    'Castle treasuries and Conquerors battles drop them; held castles add item rarity for your faction.',
    'Keep the ones at the top of this list or sell them on the Currency Exchange; use the rest on your own gear.',
    'More on battles and factions in Reference → League → Conquerors.'
  ],
  sources: [{ label: 'Conquerors of Wraeclast items (poe2db)', url: 'https://poe2db.tw/Conquerors_of_Wraeclast' }],
  updated: '2026-12-17',
  hint: 'Today\'s poe.ninja Forgemarks list. Click a row for what it\'s for.',
  rows: [],
  ninjaRows: [
    { type: 'Forgemarks', top: 25, tier: 'Forgemark', howTo: 'Conquerors league currency: Forgemarks craft on weapons, armour, jewellery or jewels by their kind; Bloodmarks come from the Conquerors battles. Use it or sell it on the Currency Exchange.' }
  ]
}
