// Registers the Orbhoarder Discord bot's slash commands (worker/src/discord/commands.js) in
// Gerhard's server. Run by the Login worker workflow after each deploy:
//   DISCORD_BOT_TOKEN=… node tools/discord-commands.mjs          (register)
//   node tools/discord-commands.mjs --print                      (show what would be sent)
// The application and server ids come from worker/wrangler.toml. Guild commands show up at once.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { COMMANDS } from '../worker/src/discord/commands.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export function idsFromToml (toml) {
  const get = k => new RegExp(`^${k}\\s*=\\s*"(\\d{15,22})"`, 'm').exec(toml)?.[1]
  return { app: get('DISCORD_CLIENT_ID'), guild: get('DISCORD_GUILD_ID') }
}

async function main () {
  const { app, guild } = idsFromToml(readFileSync(join(root, 'worker/wrangler.toml'), 'utf8'))
  if (!app || !guild) throw new Error('DISCORD_CLIENT_ID or DISCORD_GUILD_ID missing in worker/wrangler.toml')
  const url = `https://discord.com/api/v10/applications/${app}/guilds/${guild}/commands`
  if (process.argv.includes('--print')) {
    console.log('PUT', url)
    console.log(JSON.stringify(COMMANDS, null, 2))
    return
  }
  const token = process.env.DISCORD_BOT_TOKEN
  if (!token) {
    console.log('::notice::Actions secret DISCORD_BOT_TOKEN not set yet, Discord commands not registered')
    return
  }
  const res = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(COMMANDS)
  })
  if (!res.ok) {
    // Discord's error text only; never the token
    throw new Error(`Discord answered ${res.status}: ${(await res.text()).slice(0, 300)}`)
  }
  const list = await res.json()
  console.log(`Registered ${list.length} commands: ${list.map(c => '/' + c.name).join(' ')}`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(String(e.message || e)); process.exit(1) })
}
