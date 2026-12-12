# Orbhoarder login service

A small Cloudflare Worker (free plan) that lets friends use Orbhoarder's build sharing and
trade board by signing in with Discord. Access is a role in the group's Discord server.
The Worker keeps the only GitHub key for the private builds repo, so no friend's PC holds one.

Orbhoarder runs Path of Building's `SyncServer.lua` with `--test-base <Worker URL>`, so all
sign-in and GitHub calls of the sync come here. The Worker answers the few GitHub API calls
the sync uses and checks every write: a player uploads only into their own folder
(`poe1/<folder>/…`, `poe2/<folder>/…`) and closes only their own listings.

## Setup (once)

Actions secrets in Deathloom/awakened-poe-trade (Settings → Secrets and variables → Actions):

| Secret | What |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token from the "Edit Cloudflare Workers" template |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `DISCORD_CLIENT_SECRET` | Discord application → OAuth2 → Client Secret |
| `BUILDS_GITHUB_TOKEN` | Fine-grained token, owner POE-Builds, repo poe-builds only, Contents + Issues read and write |
| `ORB_SESSION_SECRET` | 64 random characters (signs the sign-in tokens; changing it signs everyone out) |

Discord application → OAuth2 → Redirects: `https://orbhoarder-login.<subdomain>.workers.dev/callback`.
No bot is needed: the sign-in asks for the scopes `identify` and `guilds.members.read`.

`wrangler.toml` holds the public settings: Discord application, server and role IDs, the repo,
and `FOLDER_MAP` (Discord user id → folder name, for friends whose folder isn't their Discord
username).

## Deploy

Pushing a change under `worker/` to dev deploys it; Actions → "Login worker" → Run workflow
deploys by hand. The workflow uploads the three Worker secrets on every run.

## Undo

Workers & Pages → orbhoarder-login → Settings → Delete. Orbhoarder falls back to
"Sign in with GitHub" (Build sharing → Use GitHub instead).
