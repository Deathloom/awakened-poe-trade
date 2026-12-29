# How this works

There are 2 main parts of the app:

1. renderer: this is the HTML/Javascript-based UI rendered within the Electron container. This runs Vue.js, a React-like Javascript framework for rendering front-end.
2. main: includes the main app (written in Electron). Handles keyboard shortcuts, brings up the UI and overlays.

Note that these 2 both depend on each other, and one cannot run without the other.

# How to develop

The most up-to-date instructions can always be derived from CI:

[.github/workflows/main.yml](./.github/workflows/main.yml)

Here's what that looks like as of 2026-08-01.

```shell
cd renderer
npm ci
npm run dev

# In a second shell
cd main
npm ci
npm run dev
```

# How to build

```shell
cd renderer
npm ci
npm run build

cd ../main
npm ci
npm run build
# We want to sign with a distribution certificate to ensure other users can
# install without errors
CSC_NAME="Certificate name in Keychain" npm run package
```

# Adding a league theme (every league, both games)

Every league gets its own theme, for each game on its own: a PoE1 league theme
and a PoE2 league theme are separate entries, and "Match the current league"
(Settings → Appearance, the default) only ever picks a theme made for the game
being played. Older league themes stay, so anyone who picked one keeps it.

All of it is in `renderer/src/web/themes/leagues.ts`:

1. Add the theme's id to `LeagueThemeId`, for example `'ironbound'` for a
   made-up league called Ironbound.
2. Add its record to `LEAGUE_THEME_RECORDS`. Copy the newest record of the same
   game and change `name`, `gray` (9 shades, light to dark), `accent`,
   `windowBg`, `tokens` (`line` frames and headings, `alt` second accent,
   `glint` highlights) and `decor`. Keep `group: 'league'`, set `game` to
   `'poe1'` or `'poe2'`, and keep the style `'clean relic g1'` (PoE1) or
   `'clean relic g2'` (PoE2). A league's own CSS class can be added to the style
   (for example `'clean relic g2 conquerors'`), but is optional.
3. Add one line to `LEAGUE_THEMES`, newest last for its game:
   ```ts
   { game: 'poe1', league: 'Ironbound', version: '3.31', match: /\bironbound\b/i, theme: 'ironbound' }
   ```
   `match` is tested against the league id from the trade site, so one word of
   the league name covers "Hardcore", "SSF" and "HC SSF" too.
4. Optional: draw its window background in `renderer/src/web/theme-decor.ts`
   under the same key as `decor` (our own CSS gradients and inline SVG only, no
   game art). `drift` moves one layer slowly; `ambient` adds a glow that breathes
   or banners that sway. Without a `decor` entry the theme has a plain ground.
5. Run `node tests/run.mjs`. `tests/appearance-themes.test.mjs` checks that the
   theme has every field, is listed in `LEAGUE_THEMES` for the right game, and
   that its text, muted text, headings, buttons and focus ring meet the contrast
   minimums (4.5:1 for text, 3:1 for muted text and button edges). Add the new
   league id to the league resolution test there.

The game sets (PoE1 and PoE2 themes that are not tied to a league) live in
`renderer/src/web/themes/game-sets.ts` and follow the same rules.

# Patch day (PoE1 or PoE2 patch)

Run `node tools/patch-day.mjs` (or `node tools/patch-day.mjs poe2` for one game) on any PC with Node and git. It reads only public GitHub (no token, writes nothing) and says, per game, which bundled data is behind its source: the PoE2 campaign route (Exile UI), the bundled mod tiers (RePoE), the PoB pins against the fork masters, and whether Exiled Exchange 2 has PoE2 items or stats our copy lacks. Each row that is behind says how to fix it. Then it prints the steps no script can do: reading the PC patch notes, the trade lists (PoE1 `tools/gen-trade-data.py`, PoE2 `tools/poe2-additions` from the PoE2 trade site's lists in Chrome), merging Path of Building upstream into the forks, league themes, Strategy advisor and Learn text, and a smoke test in a test build.

The weekly Data refresh job (Wednesdays) regenerates the atlas tree, the PoE1 route and quest gems, the PoE2 route, wiki drops and mod tiers, and opens a PR to dev; on patch day run it by hand (Actions → Data refresh → Run workflow on dev) instead of waiting. Its PR and the Conquerors data PR reach players only once merged.

# TODO notes in the code (swept 17 Dec 2026)

There are about 40 `TODO`, `FIXME` and `HACK` notes in `main/src` and `renderer/src`.
None of them is Orbhoarder's own: they come from Awakened PoE Trade and the PoE2
port it took code from. Each was read once and sorted into one of two groups.

**Waiting on an outside service.** Leave them until that service changes, then
look again:
- `renderer/src/poe2/parser/Parser.ts` (near line 765) and
  `renderer/src/poe2/web/price-check/filters/create-item-filters.ts` (near line 176):
  wait on GGG fixes reported on the official forum.
- `getDetailsId.ts` in `renderer/src/web/price-check/trends/` and
  `renderer/src/poe2/web/price-check/trends/`: wait on poe.ninja listing an item kind.
- `poeprices.ts` in both price-prediction folders: wait on poeprices.info
  (advanced item text, PoE2 support).

**Upstream design notes.** Everything else ("refactor this", "limit level by item
type", "currently ignoring variants" and the like). They are kept word for word so
that merging a new Awakened PoE Trade release stays clean
(`.github/workflows/upstream-sync.yml`). Fix one only when the change it describes
is needed for an Orbhoarder feature, and then remove the note in the same PR.

New code in this fork doesn't add TODO notes: put the idea in the Orbhoarder
backlog in Notion instead.

## Release notes and link previews

The Release workflow writes each release's notes from CHANGELOG.md (`node tools/release-notes.mjs github <version> <testing|stable>`): the `## [x.y.z]` section for a stable, `## [Unreleased]` for a test build. Write CHANGELOG lines as `Area, PoE1 and PoE2: what changed`, because the part before the colon becomes the bold label. Lines starting with `Tools:` stay out of the Discord post. The same tool builds the Discord card (`discord`), which a stable release posts in #announcements.

The repository's link preview image is `.github/social-preview.png` (1280×640). GitHub only takes it by hand: repository Settings → General → Social preview → Edit → Upload an image.

