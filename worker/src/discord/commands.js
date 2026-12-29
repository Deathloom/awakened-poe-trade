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
      { type: 3, name: 'item', description: 'Item name, or part of it, e.g. Divine Orb or Mageblood', required: true, min_length: 2, max_length: 80 },
      GAME_OPTION
    ]
  },
  {
    name: 'download',
    description: 'Where to get Orbhoarder, and the newest version',
    type: 1
  },
  {
    name: 'help',
    description: 'What the Orbhoarder bot can do',
    type: 1
  }
]
