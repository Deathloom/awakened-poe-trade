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
No bot is needed: the sign-in asks for the scopes `identify` and `guilds.members.read`.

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
