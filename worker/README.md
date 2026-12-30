# Orbhoarder login service

A small Cloudflare Worker (free plan) that lets friends use Orbhoarder's build sharing and
trade board by signing in with Discord. Access: `ACCESS_GATE` (open to any Discord account since 13 Dec 2026).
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
| `BUILDS_GITHUB_TOKEN` | No longer used (13 Dec 2026). Only the old GitHub-backed sharing (`LEGACY_GITHUB = "on"`) needed it: a fine-grained token, owner POE-Builds, repo poe-builds only, Contents + Issues read and write. The workflow no longer uploads it. |
| `ORB_SESSION_SECRET` | 64 random characters (signs the sign-in tokens; changing it signs everyone out) |

Discord application → OAuth2 → Redirects: `https://orbhoarder-login.<subdomain>.workers.dev/callback`.
Sign-in needs no bot: it asks for the scopes `identify` and `guilds.members.read`. The Discord bot (slash commands) is separate, see "Discord bot" below.

`wrangler.toml` holds the public settings: Discord application, server and role IDs, the repo,
and `FOLDER_MAP` (Discord user id → folder name, for friends whose folder isn't their Discord
username).

## Private sharing (v2, D1)

With private sharing, the Worker stores players' builds in a Cloudflare D1 database instead of
GitHub, and it can't read them:

- **Encrypted on the player's PC.** Orbhoarder runs a small gateway on `127.0.0.1` with a random
  secret path; Path of Building's sync talks to it (PoB forks allow plain HTTP only to
  `127.0.0.1`). The gateway encrypts every file (AES-256-GCM, gzip first) and its path, and talks
  `/v2/…` to the Worker. File names on the server are keyed hashes.
- **Access by request.** A player gives a friend their share code; the friend asks with a name and
  message they choose (sealed to the owner's X25519 key). Only after the owner approves does the
  owner's PC seal its vault key to the friend. Remove deletes the grant and changes the key: the
  owner's PC encrypts the files again.
- **No Discord IDs or names stored.** The Worker checks the Discord sign-in, then keeps only
  `a_` + HMAC-SHA256(`ORB_ACCOUNT_SECRET`, Discord ID). Friends see only names players type.
  Request logging (`[observability]`) is off.
- **Recovery code.** Shown once on the player's PC; the key backup on the server is encrypted with a
  key derived from it (scrypt), so a new PC can restore.

Settings in `wrangler.toml`:

| Setting | What |
| --- | --- |
| `ACCESS_GATE` | `role` = Orbhoarder role in the Discord server (members' names stay visible in Discord itself); `open` = any Discord account at least `MIN_DISCORD_ACCOUNT_DAYS` old, with only the `identify` scope |
| `BLOCKED_ACCOUNTS` | Comma-separated account codes (`a_…`, shown under Private sharing → Account) that can't sign in |
| `LEGACY_GITHUB` | `on` keeps the old GitHub-backed sync for older Orbhoarder versions; `off` answers 410 |
| `MAX_ACCOUNTS`, `MAX_NEW_ACCOUNTS_PER_DAY` | Caps on accounts in total and new accounts per UTC day (defaults 300 and 25), so throwaway Discord accounts can't fill the free D1 plan. Existing accounts are never refused |
| `MAX_*` | Optional limits (bytes per account, files, chunk size, requests per minute) |

Setup, once (free plan, no card):

1. `wrangler d1 create orbhoarder-private`, then put its `database_id` into the commented-out
   `[[d1_databases]]` block in `wrangler.toml` and uncomment it. The deploy workflow then applies
   `migrations/` before deploying.
2. Give the `CLOUDFLARE_API_TOKEN` the **D1 Edit** permission.
3. Add the Actions secret `ORB_ACCOUNT_SECRET`: 64 random characters. Keep a copy in your password
   manager: changing it gives every player a new account and loses their uploads and approvals.

Free plan sizing: D1 keeps each file in rows of up to 900 kB (2 MB row limit), 500 MB per
database. A player with about 40 builds uses about 0.6 MB, so one database holds about 800 players.
The 100,000 Worker requests a day fit about 3,000 players syncing in a day.

To block an account: add its code to `BLOCKED_ACCOUNTS` and deploy. To delete its data:
`wrangler d1 execute orbhoarder-private --remote --command "DELETE FROM accounts WHERE id='a_…'"`
plus the same for `objects` and `chunks` (`account`), `requests` (`owner`, `requester`), `grants`
(`owner`, `grantee`) and `board` (`author`). Or the player deletes it themselves: Private sharing →
Account → Delete my sharing account.

## Deploy

Pushing a change under `worker/` to dev deploys it; Actions → "Login worker" → Run workflow
deploys by hand. The workflow uploads the Worker secrets on every run and, when `[[d1_databases]]`
is set, applies the D1 migrations first.

## Undo

Workers & Pages → orbhoarder-login → Settings → Delete. Orbhoarder falls back to
"Sign in with GitHub" (Build sharing → Use GitHub instead).

Private sharing only: comment out `[[d1_databases]]` again and deploy; Orbhoarder goes back to
the GitHub-backed sync (`LEGACY_GITHUB` must be `on`). The D1 database stays until you delete it
(Storage & Databases → D1 → orbhoarder-private → Delete), which deletes everyone's uploads.

## Problem reports (22 Dec 2026)

Automatic problem reports from players who turned them on come in at `POST /v2/report` (signed in
only) and land in the D1 tables `reports`, `report_seen` and `report_limits` (migration 0002). One
row per problem, kept 30 days; at most 20 reports per account a day and 500 problems at once. Read
them in the Cloudflare dashboard → D1 → orbhoarder-private → Console:

```sql
SELECT key, count, players, version, datetime(last, 'unixepoch') AS last, title FROM reports ORDER BY last DESC;
SELECT body FROM reports WHERE key = '<key>';
```

## Discord bot (29 Dec 2026)

Slash commands for the Orbhoarder Discord server (`DISCORD_GUILD_ID`): `/price` (poe.ninja, PoE1
or PoE2, current league from poe.ninja's index-state), `/download` and `/help`. Discord sends each
command to `POST /discord/interactions`; the Worker checks Discord's Ed25519 signature with
`DISCORD_PUBLIC_KEY` (public, in `wrangler.toml`), answers within 3 seconds and edits the answer in
through the interaction's own webhook. The Worker holds **no bot token** and the bot reads no
messages (no gateway connection, no privileged intents). Code: `src/discord/`, tests in
`tests/discord-bot.test.mjs`, commands in `src/discord/commands.js`.

Setup (Gerhard, once):

1. Discord portal, the Orbhoarder application → Bot: Reset Token, save it in Vaultwarden. Public
   Bot off, all Privileged Gateway Intents off.
2. Actions secret `DISCORD_BOT_TOKEN` = that token. The Login worker workflow uses it to register
   the commands after each deploy (`tools/discord-commands.mjs`); the Release workflow uses it to
   post stable releases in `#announcements`. It never goes into the Worker.
3. Invite with scopes `bot applications.commands` and permissions `52224` (View Channels, Send
   Messages, Embed Links, Attach Files).
4. Put the application's Public Key in `DISCORD_PUBLIC_KEY` (`wrangler.toml`) and deploy.
5. Discord portal → General Information → Interactions Endpoint URL:
   `https://orbhoarder-login.orbhoarder.workers.dev/discord/interactions` (Discord checks it on Save).

`/price` searches the poe.ninja lists as text and parses only the best matches, because the free
plan allows about 10 ms of CPU per request (parsing every list in full took about 16 ms and the
answer never arrived). Each `/price` run writes one row to the D1 table `bot_log` (outcome,
list count, Discord's status code, time; no ids, names or search text; kept 7 days):
`SELECT * FROM bot_log ORDER BY at DESC LIMIT 20;`

Undo: clear the Interactions Endpoint URL (commands stop answering), kick the bot or reset its
token, and set `DISCORD_PUBLIC_KEY = ""`. Remove the commands with
`PUT /applications/<app>/guilds/<guild>/commands` and an empty list.


## Rotating a secret (30 Dec 2026, idea K4)

If a secret may have leaked, change it in its own service first, then paste the new value into
GitHub (repo → Settings → Secrets and variables → Actions, or the `release` environment for the
signing key) and run the workflow named below. Never paste a secret into an issue, PR, chat or
commit; keep the current values in Vaultwarden.

| Secret | Where to make a new one | After pasting it | Effect on players |
| --- | --- | --- | --- |
| `DISCORD_BOT_TOKEN` | Discord Developer Portal → the app → Bot → Reset Token | Run "Login worker" (registers commands) | None. Discord setup, Discord posts and the test-build post use it on their next run. |
| `DISCORD_CLIENT_SECRET` | Developer Portal → OAuth2 → Reset Secret | Run "Login worker" (uploads Worker secrets) | Sign-ins fail between the reset and the run. |
| `ORB_SESSION_SECRET` | 64 random characters (a password manager can make them) | Run "Login worker" | Everyone has to sign in with Discord again. Nothing is lost. |
| `ORB_ACCOUNT_SECRET` | **Don't rotate** unless you accept losing every private-sharing account. | – | Account ids are made from it, so a new value orphans all uploads, approvals and milestones. A leak only lets someone work out which Discord id has which account id; it gives no access to builds, which are encrypted on players' PCs. |
| `CLOUDFLARE_API_TOKEN` | Cloudflare → My Profile → API Tokens → the token → Roll | None (used on the next deploy, D1 read or Discord posts run) | None. |
| `UPDATE_SIGNING_KEY` | Needs a code change first: the app checks updates against one built-in public key (`UPDATE_PUBLIC_KEY` in main/src/update-signature.ts), and the Release workflow refuses a key that doesn't match it (`tools/check-update-key.mjs`). | Ask for a PR that moves to the new key safely | Installed apps that only know the old key refuse updates signed with a new one. |

Discord interactions also use `DISCORD_PUBLIC_KEY` from `wrangler.toml`. It is public and only
changes if the Discord application is replaced.
