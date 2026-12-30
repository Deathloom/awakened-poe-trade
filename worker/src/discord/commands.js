// Orbhoarder Discord bot: the slash commands. The Login worker workflow registers these in
// Gerhard's server (tools/discord-commands.mjs) after each deploy. Change them here only.

const GAME_OPTION = {
  type: 3, // string
  name: 'game',
  description: 'PoE1 or PoE2 (PoE1 if left out)',
  required: false,
  choices: [{ name: 'PoE1', value: 'poe1' }, { name: 'PoE2', value: 'poe2' }]
}

export const COMMANDS = [
  {
    name: 'price',
    description: 'Price of an item from poe.ninja (PoE1 or PoE2)',
    type: 1,
    options: [
      { type: 3, name: 'item', description: 'Item name, or part of it, e.g. Divine Orb or Mageblood', required: true, min_length: 2, max_length: 80, autocomplete: true },
      GAME_OPTION
    ]
  },
  {
    name: 'download',
    description: 'Where to get Orbhoarder, and the newest version',
    type: 1
  },
  {
    name: 'claim',
    description: 'Get a milestone role with the code from Orbhoarder (Settings → Milestones and Discord)',
    type: 1,
    options: [{ type: 3, name: 'code', description: 'The code Orbhoarder showed you, e.g. ABCD-2345', required: true, min_length: 8, max_length: 12 }]
  },
  {
    name: 'help',
    description: 'What the Orbhoarder bot can do',
    type: 1
  },
  // 30 Dec 2026 (ideas B3, B4, B5, B9)
  {
    name: 'ratio',
    description: 'What a Divine Orb is worth right now (PoE1 chaos, PoE2 exalted)',
    type: 1
  },
  {
    name: 'league',
    description: 'The current PoE1 and PoE2 leagues, and the next ones once announced',
    type: 1
  },
  {
    name: 'changelog',
    description: 'What changed in the newest Orbhoarder',
    type: 1
  },
  {
    name: 'status',
    description: 'Moderators: how the bot did in the last 24 hours',
    type: 1,
    default_member_permissions: String(1 << 5)
  }
]
