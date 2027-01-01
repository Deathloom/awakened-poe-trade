# Privacy: what Orbhoarder does with your data

This page describes what the Orbhoarder app, its login service and the Path of Building forks collect, send, store and log. It is written from the code (December 2026, the code after 1.0.109, including private sharing from [#576](https://github.com/Deathloom/awakened-poe-trade/pull/576)) and says where something is still open. It describes what the software does; it is not a legal statement.

How the protections work technically is in [SECURITY.md](./SECURITY.md).

**Who "the operator" is.** Orbhoarder is a hobby project for a group of friends. The operator is whoever runs its online parts: the Cloudflare account with the login service, the Discord application and server, the POE-Builds GitHub organisation and this repository. Right now that is one person, the maintainer (Deathloom).

## In short

- Most of Orbhoarder runs only on your PC. It reads the game's log file and your clipboard, never game memory, and it never reads your pathofexile.com account.
- Without signing in, Orbhoarder sends nothing about you anywhere. Like any website visit, the price and data sites it calls (poe.ninja, GGG's trade site, GitHub and the others below) see your IP address.
- **Private sharing** (Discord sign-in, once it is switched on): your builds are encrypted on your PC before they upload. The login service, and the operator, can't read them. A friend sees them only after you approve their request. The service never stores your Discord ID or name.
- Older build sharing (GitHub sign-in, or Discord sign-in before private sharing is on) keeps builds in GitHub, where the operator can read them. See [Build sharing](#build-sharing-and-the-login-service).
- Problem reports are sent only when you turn them on or press Report a bug.
- **Milestones in Discord** are off until you turn them on. See [Milestones](#milestones-in-discord).

## On your PC

| What | Where | Leaves your PC? |
|---|---|---|
| The game's log file (`Client.txt`) | Read where the game writes it | No. Used for zone changes, levels, trades and deaths. |
| Your clipboard | Read when you press a price check or item hotkey | Only the item's mods, as a trade search (see below). |
| Settings, price alerts, crash and speed records, tab use counts | `%APPDATA%\Loot Goblin` (the folder kept the app's old name) | No. Tab use counts are not in diagnostics, bug reports or backups. |
| Your builds and Path of Building files | `Documents\Loot Goblin\Builds` (your player folder), with `Deleted builds` and `Build backups` next to it | Only with build sharing on. |
| App log | `%APPDATA%\Loot Goblin\logs\orbhoarder.log`, at most 1 MB per file, 3 files | Only inside a bug report or a diagnostics zip you choose to send. Tokens, cookies and your Windows user folder are removed before a line is written. |
| Private-sharing keys | `%APPDATA%\Loot Goblin\apt-data\private-sharing.bin`, encrypted with Windows' own encryption for your Windows user (DPAPI). If Windows can't provide that, the keys are kept in memory only and you enter your recovery code each start. | Only as the encrypted key backup (see [Private sharing](#private-sharing)). |
| Sign-ins (GitHub, Discord) | Windows Credential Manager | Only to GitHub or the login service, to sign in. |
| Diagnostics zip (Settings → Tools) | Only where you save it | Never sent by the app. Names, e-mail addresses, LAN addresses and keys are removed first. |

**Phone or other devices** (off by default): the app's local server then also answers on your home network, only to devices that hold the pairing key. A paired phone can't change settings or folders, sign in, or send input to the game. The link is plain HTTP on your network.

**Copy for Claude** (off by default, Settings → Price check): copies item text and prices to your clipboard. Nothing is sent by the app.

## Sites the app calls

These calls carry no account or personal data, but each site sees your IP address. GGG's sites also see `User-Agent: Orbhoarder/<version>`.

| Site | When | What is sent |
|---|---|---|
| GGG's trade site (pathofexile.com) | You price check or search an item | The item's base and mods as a trade search |
| poe.ninja | Prices, refreshed while the app runs (right after start too, if you used the price check in the last two weeks) | Which league and price lists |
| poeprices.info | Only with the rare-item price prediction turned on (off by default, PoE1) | The item's text |
| GitHub (github.com, raw.githubusercontent.com) | Update checks and downloads; Path of Building files from our forks; game data (RePoE, GGG's tree exports, NeverSink's filter tiers) | Which file |
| poewiki.net, poe2wiki.net | Drop data, at most once a day | Fixed Cargo queries |
| web.poecdn.com | Item and currency icons | Which icon |
| A build site you paste a link from (pobb.in, poe.ninja, maxroll.gg, pastebin.com, rentry.co, pob.codes, poedb.tw) | Only when you import that link | The link |

The Lab page (Levelling → Trials) shows poelab.com's own page in its own session. Orbhoarder never reads it. Trade buttons open GGG's trade site in your browser. The Trade site and poe.ninja tabs inside the window were removed on 22 Dec 2026, and their old sign-ins are cleared from this PC on the next start.

## Build sharing and the login service

Build sharing is optional. Which kind you get depends on how you sign in:

| You sign in with | Your builds are stored | Who can read them |
|---|---|---|
| **Discord, with private sharing on** | Encrypted, in the login service's Cloudflare D1 database | You, and friends you approved. Not the service or the operator. |
| Discord on Orbhoarder 1.0.109 or older (switched off 13 Dec 2026) | Was: the private GitHub repo POE-Builds/poe-builds, in a folder named after your Discord username | The operator and every member of that repo, as plain files with their git history |
| GitHub (Orbhoarder 1.0.109 or older) | Was: private repositories in the POE-Builds GitHub organisation | The organisation's owners, and anyone GitHub gives access to those repositories |

Private sharing is used when you sign in with Discord, the login service has it set up, and your Path of Building fork is new enough. Orbhoarder → Build sharing shows whether it is on. Builds that were uploaded the older way stay in the GitHub repo until the operator removes them; your own copies on your PC are not touched, and your next sync with private sharing uploads them encrypted.

### Private sharing

What happens:

1. On first use your PC makes your keys and shows a **recovery code** once. Save it somewhere safe, such as a password manager. It is the only way to use your builds on a new PC.
2. Every build file and its name are encrypted on your PC before upload. The service stores only ciphertext and a file id that only you can link to a name.
3. You give a friend your **share code**. They send an access request with a name and a short message they choose; that note is encrypted so only you can read it.
4. If you approve, your PC gives that friend your build key, encrypted so only their PC can open it. **Remove** takes their access away and your PC encrypts your builds again with a new key.

**What the login service stores** (and so what the operator can see):

| Stored | Readable by the operator? |
|---|---|
| Your account code: `a_` + a keyed hash (HMAC-SHA256) of your Discord ID | It is not your Discord ID. The operator holds the hash key, so they could work out which code belongs to a Discord ID they already know. Treat it as a pseudonym, not as anonymous. |
| Your share code and public key | Yes |
| Your encrypted builds, file details and key backup | No: ciphertext only |
| Sizes, file counts, key version, day of last use, daily counters | Yes |
| Who asked whom, and who approved whom (as account codes) | Yes, as account codes. The names and messages in requests are encrypted. |
| Friends' trade board listings and comments | **Yes.** They are meant for every signed-in player, so they are not encrypted. Each shows the name you typed and is linked to your account code. |

**What it does not store:** your Discord ID, username, e-mail, IP address or build text. The Worker's Cloudflare request logs and traces are switched off (`[observability] enabled = false` in `worker/wrangler.toml`). It logs only the stack trace of an unexpected error, never the request or who made it.

**Discord sign-in.** The sign-in happens on Discord's own page. The service asks Discord who you are (`identify`). Since 1 Jan 2027, sign-in is for members of the Orbhoarder Discord server whose Discord account is at least 14 days old, so the service also asks Discord whether you are in that server (`guilds.members.read`). It reads only that you are a member, not your roles or other servers, and checks it again when your sign-in renews. (From 13 Dec 2026 it was open to any Discord account at least 14 days old.) It uses your Discord ID once to make your account code and then drops it. Your sign-in on your PC carries your Discord refresh token, encrypted with the service's secret, so the service can check your account again when the sign-in renews (every 8 hours; a sign-in you don't use for 30 days runs out). Your Discord membership and role are visible in Discord itself to the server's members and admins.

### Older sharing (GitHub-backed)

Switched off on 13 Dec 2026 (`LEGACY_GITHUB = "off"`): Orbhoarder 1.0.109 and older can no longer sync builds, post to the trade board or send problem reports through the login service. How it worked, and what is still in the POE-Builds GitHub organisation until the operator removes it:

- The login service keeps the only GitHub key for POE-Builds/poe-builds and passes members' requests to GitHub. Any signed-in member can read every folder.
- Folders are named after Discord usernames. A Discord ID to folder table (`FOLDER_MAP`) is public in `worker/wrangler.toml`, and the service keeps a folder to Discord ID record.
- Trade board posts are GitHub issues in that repo, with a hidden marker holding the poster's Discord ID and folder.
- Commit messages include the folder name.

## Problem reports

| Kind | When | What is sent |
|---|---|---|
| Automatic | Only if you turn on Settings → General → Updates and problem reports → **Send problem reports automatically** (off by default) | The error message and stack trace, app version and Windows version. No log lines. Since 22 Dec 2026 it goes to Orbhoarder's login service with your build sync sign-in and is kept there 30 days (one row per problem: a count of reports and of players, never who). Not sent when you're not signed in. |
| Report a bug / Suggest a feature | When you press Send | Your title and text, app and Windows version, and for a bug the last log lines if **Include the log** stays ticked (it is ticked by default). |

Before sending, Orbhoarder removes your Windows user folder, tokens and secrets, account, share and recovery codes, Discord IDs and e-mail addresses. Log lines can still hold character, build and player folder names; untick **Include the log** to leave them out.

Report a bug / Suggest a feature don't go through the login service. **Open on GitHub** and the tray's **Report a problem** open a new issue on [Deathloom/awakened-poe-trade](https://github.com/Deathloom/awakened-poe-trade/issues) in your browser, filled in for you to check before you post it. That repo is public, so anyone can read an issue once you post it. Until 18 Dec 2026 these links went to POE-Builds/poe-builds, which is now archived.

## Milestones in Discord

Settings → Notifications → **Milestones and Discord** lists milestones Orbhoarder has seen on your PC (levels, campaign done, maps this league, PoE2 Conquerors battles, using a test build). They stay on your PC unless you turn on **Post my milestones** (off by default) while signed in with Discord.

| What leaves your PC | What never does |
|---|---|
| The milestone, the game and the league; your class only if you tick **Show my class**; the name under **Post as** if you leave one there (it starts as your Discord display name from the sign-in; clear it and the post says "A player") | Character and account names, wealth, stash or log lines |

The login service keeps a post's row with your opaque account id (not your Discord ID) while the post is up, so **Remove my posts** can always find it; after 30 days the row keeps only the account id, the milestone and the message id (the name and class you posted with are cleared). It takes at most 5 a day from you, and posts at most once per milestone, game and league. A GitHub workflow posts the queue in the server's #milestones channel about once an hour, without pinging anyone. **Remove my posts** takes every post of yours down within the hour and deletes the rows. **Share to #drops** (its own switch on the same page, off by default) adds a button to price checks worth at least the line you set; each press sends the item's name and a value band such as "5 to 20 divine" (never the exact price), the game, the league and your **Post as** name if you typed one. Only names poe.ninja lists are posted, at most 3 a day. **Post + role** gives you a one-time code; when you type `/claim` with it in Discord, the service keeps your Discord user ID only until the role is given (about an hour), then clears it.

## Settings sync (off by default)

Turned on in Settings → General → Settings sync, or used with its Save now button: your settings go to your own space on Orbhoarder's login service, encrypted on your PC with a key made from your build sharing keys. The login service can't read them, and neither can friends you share builds with. Left out: your game folders, window title and where your panels sit. Remove from my account deletes the copy. Your recovery code brings them back on a new PC.

## The Orbhoarder Discord server

- **#bugs to GitHub:** when a moderator tags a #bugs post "Send to GitHub", the issue on the public GitHub repo says only "#bugs post" with a link that opens for server members. It carries none of the post's words and no member's name (since 1 Jan 2027).
- **#showcase-picks:** only #build-showcase posts whose author added the **Pick me** tag can be shown there, as a link to the post with its 🔥 count.
- **#meta-builds:** poe.ninja's ladder summary (class and skill shares), with no character or account names.

## Your group's files

The friends features (Trade board, League race, League goals, Activity and the group files: race card, Shopping list, goals, this week, status, best drops, Learn progress, watched items) were removed on 22 Dec 2026. On first start after the update, Orbhoarder clears what they kept on your PC and deletes your own old group files from your player folder (never a friend's), so the next sync removes them for your group too. Build sync and its Discord sign-in stay.

## Keeping and deleting data

| Data | Kept | How to delete it |
|---|---|---|
| Private sharing account and builds | Until you delete them | Build sharing → Private sharing → **Delete my sharing account** removes your account, uploaded builds, requests, approvals and board posts from the service. Deleting a build from sharing removes it. The builds on your PC stay. |
| Trade board listing (private sharing) | Until you close it | Closing a listing deletes it and its comments. |
| Builds in the older GitHub sharing | Until removed, and in git history after that | Delete them in the app; ask the operator to remove history. |
| Automatic problem reports | 30 days after the problem was last reported | Ask the operator; they go by themselves after 30 days. |
| A friend's copy of your builds | Removing a friend stops new access, but files they already pulled stay on their PC | — |
| Everything on your PC | Until you uninstall or delete the folders above | Uninstall, then delete `%APPDATA%\Loot Goblin` and `Documents\Loot Goblin`. |

Cloudflare, GitHub and Discord keep their own records under their own policies (for example Cloudflare's database recovery history and GitHub's issue history).

To see or remove what is stored about you, or for any question about this page, ask the operator in the Orbhoarder Discord server.

## Open items

- The service records each account's day of last use so old accounts can be cleaned up, but no automatic clean-up runs yet.
- Fixed in [#578](https://github.com/Deathloom/awakened-poe-trade/pull/578), not yet released: with private sharing on, a problem report could have been posted as a friends' trade board listing. The fix stops the app sending problem reports through private sharing and has the service refuse a report as a listing. Until it is released, leave **Send problem reports automatically** off and use **Open on GitHub** for bug reports. (Found on 13 Dec 2026 by reading the code; not seen in a running app.)
- The old GitHub-backed sharing is off (13 Dec 2026). The builds, trade board issues and history already in POE-Builds/poe-builds stay there until the operator archives or deletes the repo; the service can't move them, because only each player's PC can encrypt their builds.
- **Sign-in is for Orbhoarder Discord server members** with a Discord account at least 14 days old (1 Jan 2027), so every member who signs in can read the friends' trade board. Build files stay encrypted and need the owner's approval.
