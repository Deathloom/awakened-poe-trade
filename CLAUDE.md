# Orbhoarder

Friends' PoE toolkit: awakened-poe-trade/ (overlay fork) + PathOfBuilding/ (PoB fork) + pathofbuilding-poe2/ (PoB PoE2 fork). GitHub owner: Deathloom.

## Start of every session
Read ONLY the Notion page "Orbhoarder handoff — start here (living page)" (https://app.notion.com/p/41e66b08ab7381c2951ac6f1ab5a8e0b, instructions_version 0.0.6). Read other pages only when the task needs them. At the end, update that page in place (State, Waiting for Gerhard, Build queue, one dated Log line). Never create new handoff pages.

## Efficiency
- Do only what was asked. No extra scheduled tasks or queue items.
- Targeted reads, no whole-repo sweeps. Run only the checks for touched code.
- Short replies, no recaps.

## Git rules
- PRs to dev only (dev and master are protected). Merge own PRs to dev when Security + Tests are green.
- Stable/master only on Gerhard's "go". Stable ships are cut from the tested beta commit, not dev head.
- Never push or PR to upstream projects.
- Parallel branches race on CHANGELOG.md: rebase before merging.

## Product rules
- Every add/change must apply to BOTH PoE1 and PoE2 sides.
- Security fixes: apply when found, one PR each. Non-security changes friends would notice need Gerhard's OK.
- GGG rules: no character/stash endpoints, no automation, no memory reading. poe.ninja for prices only.
- Art: GGG art only loaded at runtime, never bundled/committed (icons from web.poecdn.com, tree art from the local PoB copy). Everything else uses Orbhoarder's own original dark-fantasy SVG art.
- Data sources refresh themselves (runtime fetch + cache + bundled fallback).
- Allowed data: GGG tree exports (JSON only), RePoE (MIT), NeverSink tiers (MIT), PoE Wiki via Cargo API only (CC BY-NC-SA), and the PoE2 Conquerors* game tables read offline with pathofexile-dat (Gerhard approved 13 Dec 2026; CI only, never from the app). NOT Prohibited Library, poedb or poe2db (reading poe2db by hand to check numbers is fine; never scrape or copy it).
- New sources go on the in-app Credits page and in CREDITS.md.
- Moving POB2_PIN: also check the PoB fork smoke-poe2 ref and the POB2_HELPER hashes/files.

## Safety
- Ask before anything destructive. No secrets anywhere (they live in Vaultwarden).

## Tools (plugins)
- Every PR: review with code-review and Claude Security before merging.
- Before adding an npm dependency: run dependency-evaluator.
- UI or look work: use frontend-design. Attach Playwright screenshots of changed renderer screens to the PR.
- Use typescript-lsp / lua-lsp to trace definitions and callers instead of whole-repo greps. On the codebox (CT 102) those plugins are off: use Serena there.

## This repo (awakened-poe-trade, the Orbhoarder app)
- Branch from origin/dev, PR base = dev, fill in .github/pull_request_template.md. CHANGELOG.md line at the END of [Unreleased] with (#PR); skip for docs-only PRs.
- Local checks (only for touched code): `node tests/run.mjs` (after npm ci in main), main `npx tsc --noEmit -p .`, renderer `npx eslint <files>`, `npx vue-tsc --noEmit -p .`, `npx vite build`. New pure logic gets a tests/*.test.mjs.
- Setup, dev notes and security rules: DEVELOPING.md and SECURITY-BASELINE.md. Release flow (test builds, stable): Notion "Orbhoarder session setup & how to work".
- When tightening the socket guard, check every `*->MAIN::` prefix in ipc/types.ts (CLIENT and OVERLAY).
- PoB pins: POB_PIN for PathOfBuilding, POB2_PIN + POB2_HELPER files/hashes in main/src/pob/pob2-pin.ts for PathOfBuilding-PoE2. Move the master pin only with a stable release.

## Repo map (read this before searching)
- `main/` Electron main process (Node, TypeScript). `main/src/main.ts` starts everything; `windowing/` overlay, HUD and game window tracking; `shortcuts/` hotkeys and clipboard; `pob/` Path of Building install, pins (`pob-pin.ts`, `pob2-pin.ts`), import, sync, private sharing; `vision/` screen reading helpers; `server.ts` + `proxy*.ts` + `request-guard.ts` the local socket/HTTP bridge and its guard; `AppUpdater.ts` + `update-signature.ts` self-update.
- `renderer/` Vue 3 + Vite UI. `renderer/src/parser/` PoE1 item parser; `renderer/src/web/` PoE1 panels (one folder per feature, `*.test.mjs` beside them); `renderer/src/poe2/{parser,web,assets}` the PoE2 side; `renderer/src/assets/` bundled data (trade data, tiers, routes).
- `ipc/` message types shared by main and renderer (`types.ts`: every `*->MAIN::` prefix).
- `tests/run.mjs` bundles with esbuild and runs every `tests/*.test.mjs` with node:test; fixtures in `tests/fixtures/`.
- `tools/` data generators (`gen-*.mjs|py`), checks (`check-*.mjs`, run by CI) and `release.mjs` (release steps; plan only without --yes).
- `.github/workflows/`: tests.yml (PR checks), security.yml, release.yml (installer + GitHub release), pob-pin.yml, data refresh jobs.
- Quick checks: `./check.sh` on the codebox (quiet, prints failures only); otherwise the list under "This repo".
