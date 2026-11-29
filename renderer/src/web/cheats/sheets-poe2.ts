// Deathloom fork (PoE2 parity P3): PoE2 cheat sheets. Our own short text, written
// for this fork from how the mechanics work in PoE2 0.5 (Forbidden Rites); no
// third-party text or images. Same shape as the PoE1 sheets (sheets.ts). Only the
// basics that rarely change; each sheet says where to check in game.

import type { Sheet } from './sheets'

export const POE2_SHEETS: Sheet[] = [
  {
    id: 'p2-ascend',
    label: 'Ascendancy trials',
    intro: 'Ascendancy points come from trials: the Trial of the Sekhemas (act 2) and the Trial of Chaos (act 3). Each completed trial level gives 2 points; you can mix the two trials.',
    sections: [
      {
        title: 'Trial of the Sekhemas',
        lines: [
          'Start it at the shrine in act 2 with a Djinn Barya (the first one comes from the campaign; more drop in maps).',
          'Honour is your second life bar: you lose it when hit and the run ends at 0. Relics you slot before the run add honour and other help.',
          'Pick rooms on the floor map; boons help, afflictions hurt. Keys open reward rooms.',
          'Slow, careful play wins: defensive builds and minions find it easier than glass cannons.'
        ]
      },
      {
        title: 'Trial of Chaos',
        lines: [
          'Start it in act 3 with an Inscribed Ultimatum (the first one comes from the campaign).',
          'Each round you pick one of three modifiers; they stack for the rest of the trial. Avoid the ones your build can\'t handle (for example no regen, or a damage type you lack resistances for).',
          'Round goals change: kill, survive, defend an altar, collect stones.',
          'Builds with lots of damage and movement find it easier than the Sekhemas.'
        ]
      },
      {
        title: 'Order',
        lines: [
          'First 2 points: either trial at the level the campaign gives you. Later points: the higher-level trial versions from maps.',
          'Stuck on one trial? Do the other: both count the same.'
        ]
      }
    ],
    check: 'Trial rules and point counts: the trial NPCs in game and GGG\'s patch notes.'
  },
  {
    id: 'p2-ritual',
    label: 'Ritual',
    intro: 'Ritual altars in maps: start one, kill what it summons, and the ritual gives tribute to spend on its rewards.',
    sections: [
      {
        title: 'Tribute and rewards',
        lines: [
          'Finish every altar in the map before you open the reward window: tribute adds up across the map.',
          'Defer an item you can\'t afford yet: it comes back in a later ritual window, at a higher price.',
          'Omens (Ritual\'s currency) change what the next crafting orb does. Check their price before using them: many sell well.'
        ]
      },
      {
        title: 'Safety',
        lines: [
          'Altar modifiers can be deadly with bad map mods. Leave a ritual alone if it shows a mod your build can\'t take.',
          'Rituals bring back monsters you killed in the map: fight near the altar\'s edge so you can step out.'
        ]
      }
    ],
    check: 'Omen effects: hover the omen in game. Prices: Market tab (poe.ninja).'
  },
  {
    id: 'p2-breach',
    label: 'Breach',
    intro: 'A Breach opens into another world: the circle grows while you kill its monsters and closes when the timer runs out.',
    sections: [
      {
        title: 'Running it',
        lines: [
          'Keep killing to keep the circle growing: more kills, more monsters and more loot.',
          'Breach splinters stack into a Breachstone, which opens the Breach boss fight.',
          'Catalysts from Breach add quality to rings and amulets for one kind of mod (check which before using).'
        ]
      },
      {
        title: 'Tips',
        lines: [
          'Area damage and fast clear do best; single-target builds fall behind the timer.',
          'Atlas passives for Breach make each one bigger: worth it when you farm it.'
        ]
      }
    ],
    check: 'Splinter and Breachstone counts: the item tooltips in game.'
  },
  {
    id: 'p2-delirium',
    label: 'Delirium',
    intro: 'Touch the Delirium mirror and fog spreads from it: monsters are tougher and more numerous inside, with extra rewards, until the fog runs out.',
    sections: [
      {
        title: 'Running it',
        lines: [
          'Keep moving forward: the fog runs out faster while you stand still or walk back.',
          'Simulacrum splinters make a Simulacrum: a wave fight in its own area.',
          'Liquid emotions (Delirium\'s currency) add a notable passive to an amulet. Check the combination before using them: some are worth far more than others.'
        ]
      },
      {
        title: 'Safety',
        lines: [
          'Fog monsters hit harder the deeper you go: a squishy build should stop early and finish the map.',
          'Delirium plus hard map mods adds up fast: skip the mirror on a dangerous waystone.'
        ]
      }
    ],
    check: 'Emotion combinations: the Instil window in game. Prices: Market tab.'
  },
  {
    id: 'p2-expedition',
    label: 'Expedition',
    intro: 'Place explosives along a line, then detonate them to dig up chests and remnants (monster packs with their own mods).',
    sections: [
      {
        title: 'Placing explosives',
        lines: [
          'Read each remnant\'s mods before you include it: skip ones your build can\'t handle (for example monster reflect or no regen).',
          'Good mods (more artifacts, more chest rarity) are worth bending the line for.',
          'Use every explosive: unused ones are wasted.'
        ]
      },
      {
        title: 'Rewards',
        lines: [
          'Artifacts (the Expedition currencies) are spent at the Expedition traders for gambling, haggling and crafting.',
          'Logbooks drop from Expedition: each opens a big Expedition area with its own boss.'
        ]
      }
    ],
    check: 'Which trader takes which artifact: the traders in game.'
  },
  {
    id: 'p2-abyss',
    label: 'Abyss',
    intro: 'Abyss cracks open in maps: follow them and kill the Abyssal monsters that climb out until the pit closes.',
    sections: [
      {
        title: 'Desecration',
        lines: [
          'Abyssal bones (Gnawed, Preserved and Ancient Jawbones, Ribs and Collarbones) add a hidden desecrated mod to an item.',
          'Reveal it to pick one of three mods. Omens change which mods you can be offered.',
          'Bone kind decides the item: jawbones for weapons and quivers, ribs for armour, collarbones for jewellery (check the tooltip).'
        ]
      },
      {
        title: 'Tips',
        lines: [
          'Abyssal Depths: a crack can lead to a side area with a boss and chests. Worth it on a safe map.',
          'Bone prices change a lot over a league: check the Market tab before selling them in bulk.'
        ]
      }
    ],
    check: 'Which bone works on which item: the bone\'s tooltip in game.'
  },
  {
    id: 'p2-atlas',
    label: 'Waystones and atlas',
    intro: 'Endgame maps are opened with Waystones on the atlas. Each map you finish opens the maps next to it.',
    sections: [
      {
        title: 'Waystones',
        lines: [
          'Higher-tier waystones give stronger monsters and better loot. Raise their rarity and add mods for more quantity, but read the mods first.',
          'Deaths cost you the map\'s portals: don\'t run waystones your build can\'t handle yet.',
          'Keep a stock of your current tier: running out slows you down more than any mod.'
        ]
      },
      {
        title: 'Atlas',
        lines: [
          'Tablets go into towers on the atlas and add a mechanic (Ritual, Breach, Delirium, Expedition, Abyss and more) to the maps around them.',
          'Atlas passive points come from completing maps and bosses; spend them on the mechanics you farm.',
          'Pinnacle bosses need their own fragments; check your resistances and the fight\'s mods first.'
        ]
      }
    ],
    check: 'Atlas rules change between PoE2 patches: GGG\'s patch notes (link above).'
  }
]
