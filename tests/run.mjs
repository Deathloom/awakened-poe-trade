// Deathloom fork: unit tests for pure logic (no Electron, no browser).
// Bundles each module with esbuild (from main/node_modules), stubs the few
// renderer imports they don't need, then runs the *.test.mjs files with node:test.
//   node tests/run.mjs
import { build } from '../main/node_modules/esbuild/lib/main.js'
import { readdirSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const out = join(here, '.build')
mkdirSync(out, { recursive: true })

const MODULES = {
  'request-guard': 'main/src/request-guard.ts',
  'health-extra': 'main/src/health-extra.ts',
  'session-share': 'renderer/src/web/companion/session-share.ts',
  'hotkey-sheet': 'renderer/src/web/overlay/hotkey-sheet.ts',
  'snapshots': 'main/src/snapshots.ts',
  'undo-slot': 'renderer/src/web/undo/undo-slot.ts',
  'proxy-cache': 'main/src/proxy-cache.ts',
  'proxy-headers': 'main/src/proxy-headers.ts',
  'strip-key': 'renderer/src/web/strip-key.ts',
  'ninja-poe2': 'renderer/src/poe2/web/background/ninja-poe2.ts',
  'ninja-poe2-lists': 'renderer/src/poe2/web/background/ninja-poe2-lists.ts',
  'trade-cache': 'renderer/src/web/price-check/trade/Cache.ts',
  'listing-quality': 'renderer/src/web/price-check/trade/listing-quality.ts',
  'price-headline': 'renderer/src/web/price-check/trade/price-headline.ts',
  'palette-data': 'renderer/src/web/palette/palette-data.ts',
  'seller-memory': 'renderer/src/web/companion/seller-memory.ts',
  'defence-drift': 'renderer/src/web/pob/defence-drift.ts',
  'milestones-app': 'renderer/src/web/milestones/milestones.ts',
  'weapon-dps': 'renderer/src/web/price-check/open-affixes/weapon-dps.ts',
  'show-me': 'renderer/src/web/learn/show-me.ts',
  'vendor-hint': 'renderer/src/web/price-check/vendor-hint/vendor-hint.ts',
  'why-price': 'renderer/src/web/price-check/why-price/why-price.ts',
  'open-affixes': 'renderer/src/web/price-check/open-affixes/open-affixes.ts',
  'item-patch-notes': 'renderer/src/web/price-check/patch-notes-chips/item-patch-notes.ts',
  'spirit-check': 'renderer/src/web/pob/spirit-check.ts',
  'uncut-gems': 'renderer/src/web/pob/uncut-gems.ts',
  'side-by-side': 'renderer/src/web/desktop/side-by-side.ts',
  'bulk-split': 'renderer/src/web/price-check/trade/bulk-split.ts',
  'snap-grid': 'renderer/src/web/overlay/snap-grid.ts',
  'guide-sites': 'renderer/src/web/learn/guide-sites.ts',
  'learn-data': 'renderer/src/web/learn/learn-data.ts',
  'learn-refresh': 'main/src/learn-refresh.ts',
  'lessons': 'renderer/src/web/learn/lessons.ts',
  'tours': 'renderer/src/web/learn/tours.ts',
  'coach': 'renderer/src/web/learn/coach.ts',
  'window-keys': 'renderer/src/web/desktop/window-keys.ts',
  'data-status': 'main/src/data-status.ts',
  'log-stats': 'main/src/log-stats.ts',
  'data-files': 'renderer/src/web/settings/data-files.ts',
  'next-step': 'renderer/src/web/learn/next-step.ts',
  'start-here': 'renderer/src/web/learn/start-here.ts',
  'learn-guides': 'renderer/src/web/learn/guides.ts',
  'exchange-history': 'renderer/src/web/market-history/exchange-history.ts',
  'card-stack-store': 'renderer/src/web/overlay/card-stack-store.ts',
  'upstream-radar': 'tools/upstream-radar.mjs',
  'map-notes': 'renderer/src/web/companion/map-notes.ts',
  'session-stats': 'renderer/src/web/companion/session-stats.ts',
  'check-bundle': 'tools/check-bundle.mjs',
  'session-reminder': 'renderer/src/web/companion/session-reminder.ts',
  'last-checked': 'renderer/src/web/price-check/trade/last-checked.ts',
  'check-history': 'renderer/src/web/price-check/trade/check-history.ts',
  'csv-export': 'renderer/src/web/settings/csv-export.ts',
  'card-stack': 'renderer/src/web/overlay/card-stack.ts',
  'new-features': 'renderer/src/web/desktop/new-features.ts',
  'claude-link': 'renderer/src/web/price-check/claude-link/claude-link.ts',
  'respec': 'renderer/src/web/pob/respec.ts',
  'best-mods': 'renderer/src/web/pob/best-mods.ts',
  'league-compare': 'renderer/src/web/market-history/league-compare.ts',
  'league-move': 'renderer/src/web/background/league-move.ts',
  'vendor-trash': 'renderer/src/web/market-history/vendor-trash.ts',
  'instant-card': 'renderer/src/web/price-check/instant-card/instant-card.ts',
  'value-bag': 'renderer/src/web/price-check/value-bag/value-bag.ts',
  'build-files': 'main/src/pob/BuildFiles.ts',
  'pob-target': 'main/src/pob/pob-target.ts',
  'report-scrub': 'main/src/report-scrub.ts',
  'log-file': 'main/src/log-file.ts',
  problems: 'main/src/problems.ts',
  diagnostics: 'main/src/diagnostics.ts',
  'remote-key-store': 'main/src/remote-key-store.ts',
  'pob-pin': 'main/src/pob/pob-pin.ts',
  'pob2-lite': 'main/src/pob/pob2-pin.ts',
  'guide-link': 'main/src/pob/guide-link.ts',
  'build-planner': 'main/src/pob/build-planner.ts',
  'poe2-sync': 'main/src/pob/poe2-sync.ts',
  'discord-login': 'main/src/pob/discord-login.ts',
  'vault-crypto': 'main/src/pob/vault-crypto.ts',
  'update-signature': 'main/src/update-signature.ts',
  'private-gateway': 'main/src/pob/private-gateway.ts',
  'poe2-build-wants': 'renderer/src/web/market-history/poe2-build-wants.ts',
  'poe2-waystone-rules': 'renderer/src/web/map-check/poe2-waystone-rules.ts',
  'map-scan': 'renderer/src/web/map-check/map-scan.ts',
  'map-value': 'renderer/src/web/map-check/map-value.ts',
  'map-profit': 'renderer/src/web/map-check/map-profit.ts',
  'pob-unique-prices': 'renderer/src/web/background/pob-unique-prices.ts',
  'pob-unique-prices-main': 'main/src/pob/PobUniquePrices.ts',
  'check-route': 'ipc/check-route.ts',
  'text-bands': 'main/src/vision/text-bands.ts',
  'map-mods': 'renderer/src/web/pob/map-mods.ts',
  'pob-caps': 'ipc/pob-caps.ts',
  'game-storage': 'renderer/src/web/game-storage.ts',
  'profit-tabs': 'renderer/src/web/money/profit-tabs.ts',
  'settings-search': 'renderer/src/web/settings/settings-search.ts',
  'settings-changed': 'renderer/src/web/settings/settings-changed.ts',
  numbers: 'renderer/src/web/format/numbers.ts',
  glossary: 'renderer/src/web/glossary/glossary.ts',
  credits: 'renderer/src/web/settings/credits.ts',
  'layout-presets': 'renderer/src/web/settings/layout-presets.ts',
  modules: 'renderer/src/web/settings/modules.ts',
  'sold-history': 'renderer/src/web/companion/sold-history.ts',
  'ledger-summary': 'renderer/src/web/companion/ledger-summary.ts',
  'offer-value': 'renderer/src/web/companion/offer-value.ts',
  'session-goal': 'renderer/src/web/companion/session-goal.ts',
  'build-sites': 'renderer/src/web/help/build-sites.ts',
  'play-session': 'renderer/src/web/companion/play-session.ts',
  money: 'renderer/src/web/money/money.ts',
  'settings-tools': 'renderer/src/web/settings/tools.ts',
  'search-strings': 'renderer/src/web/pob/search-strings.ts',
  sheets: 'renderer/src/web/cheats/sheets.ts',
  'zone-sheet': 'renderer/src/web/cheats/zone-sheet.ts',
  'mod-tiers': 'renderer/src/web/price-check/filters/mod-tiers.ts',
  'mod-tiers-build': 'main/src/mod-tiers-build.ts',
  'drop-info': 'renderer/src/web/price-check/drop-info/drop-info.ts',
  'wiki-content': 'renderer/src/web/price-check/drop-info/wiki-content.ts',
  'build-xml': 'main/src/pob/build-xml.ts',
  'tree-art': 'main/src/pob/tree-art.ts',
  'build-compare': 'renderer/src/web/pob/compare.ts',
  game: 'ipc/game.ts',
  'vendor-regex': 'renderer/src/web/pob/vendor-regex.ts',
  'game-keys': 'ipc/game-keys.ts',
  'game-key-use': 'renderer/src/web/settings/game-key-use.ts',
  'craft-sim': 'renderer/src/web/craft/craft-sim.ts',
  changelog: 'renderer/src/web/whats-new/changelog.ts',
  'startup-timing': 'renderer/src/web/startup/startup-timing.ts',
  'campaign-route': 'renderer/src/web/companion/campaign-route.ts',
  'bench-recipes': 'renderer/src/web/companion/bench-recipes.ts',
  'taken-paths': 'renderer/src/web/pob/taken-paths.ts',
  'craft-plan': 'renderer/src/web/craft/craft-plan.ts',
  'timeless-find': 'renderer/src/web/craft/timeless-find.ts',
  'item-regex': 'renderer/src/web/pob/item-regex.ts',
  'layout-phase': 'renderer/src/web/desktop/layout-phase.ts',
  'market-trends': 'renderer/src/web/market-history/market-trends.ts',
  'atlas-value': 'renderer/src/web/atlas/atlas-value.ts',
  gems: 'renderer/src/web/pob/gems.ts',
  'my-character': 'renderer/src/web/pob/my-character.ts',
  'gems-merged': 'renderer/src/web/pob/gems-merged.ts',
  'tree-step-logic': 'renderer/src/web/pob/tree-step-logic.ts',
  'tree-overlay': 'renderer/src/web/pob/tree-overlay.ts',
  'item-defences': 'renderer/src/web/pob/item-defences.ts',
  'loadout-steps': 'renderer/src/web/pob/loadout-steps.ts',
  'market-tools': 'renderer/src/web/market-history/market-tools.ts',
  'your-maps': 'renderer/src/web/market-history/your-maps.ts',
  'atlas-generator': 'renderer/src/web/atlas/atlas-generator.ts',
  'atlas-tree-test': 'renderer/src/web/atlas/atlas-tree.ts',
  'ggg-tree': 'main/src/pob/ggg-tree.ts',
  'patch-notes': 'renderer/src/web/patch-notes/patch-notes.ts',
  'vendor-recipes': 'renderer/src/web/companion/vendor-recipes.ts',
  'cheat-progress': 'renderer/src/web/cheats/progress.ts',
  'quest-gems': 'renderer/src/web/companion/quest-gems.ts',
  'cheat-threads': 'renderer/src/web/cheats/threads.ts',
  'cheat-fates': 'renderer/src/web/cheats/fates.ts',
  'lazy-data': 'renderer/src/web/companion/lazy-data.ts',
  'cheat-challenges': 'renderer/src/web/cheats/challenges.ts',
  'build-map-rules': 'renderer/src/web/map-check/build-map-rules.ts',
  'price-alerts': 'ipc/price-alerts.ts',
  'pace-log': 'renderer/src/web/companion/pace-log.ts',
  'char-level': 'renderer/src/web/companion/char-level.ts',
  'loot-filter': 'ipc/loot-filter.ts',
  'loot-filter-edit': 'ipc/loot-filter-edit.ts',
  'neversink-tiers': 'ipc/neversink-tiers.ts',
  'poe2-guide': 'renderer/src/web/companion/poe2-guide.ts',
  'price-warmup': 'renderer/src/web/background/price-warmup.ts',
  'sheets-poe2': 'renderer/src/web/cheats/sheets-poe2.ts',
  'loot-filter-files': 'main/src/LootFilterFiles.ts',
  'lab-helper': 'renderer/src/web/companion/lab-helper.ts',
  i18n: 'renderer/src/web/i18n.ts',
  appearance: 'renderer/src/web/appearance.ts',
  'pob-announce': 'main/src/pob/announce.ts',
  'watchlist-store': 'renderer/src/web/market-history/watchlist-store.ts',
  'build-progress': 'renderer/src/web/pob/build-progress.ts',
  'rune-planner': 'renderer/src/web/pob/rune-planner.ts',
  'jewel-finders': 'renderer/src/web/pob/jewel-finders.ts',
  'boss-readiness': 'renderer/src/web/pob/boss-readiness.ts',
  'build-checks': 'renderer/src/web/pob/build-checks.ts',
  'layout-undo': 'renderer/src/web/desktop/layout-undo.ts',
  'panel-find': 'renderer/src/web/desktop/panel-find.ts',
  'league-notes': 'renderer/src/web/desktop/league-notes.ts',
  'after-update': 'main/src/after-update.ts',
  'league-recap': 'renderer/src/web/cheats/league-recap.ts',
  'conquerors': 'renderer/src/web/cheats/conquerors.ts',
  'conquerors-refresh': 'main/src/conquerors-refresh.ts',
  'conquerors-guides': 'renderer/src/web/cheats/conquerors-guides.ts',
  'conquerors-advisor': 'renderer/src/web/cheats/conquerors-advisor.ts',
  'conquerors-battles': 'renderer/src/web/cheats/conquerors-battles.ts',
  'zone-deaths': 'renderer/src/web/companion/zone-deaths.ts',
  'game-log': 'renderer/src/web/companion/game-log.ts',
  'trade-links': 'renderer/src/web/desktop/trade-links.ts',
  'build-trade-query': 'renderer/src/web/pob/build-trade-query.ts',
  'group-files-cleanup': 'main/src/pob/group-files-cleanup.ts',
  'friends-cleanup': 'renderer/src/web/friends-cleanup.ts',
  'app-folders': 'main/src/app-folders.ts',
  'stale-shortcuts': 'main/src/stale-shortcuts.ts',
  'shopping-names': 'renderer/src/web/market-history/shopping-names.ts',
  'build-history': 'main/src/pob/build-history.ts',
  'gem-profit': 'renderer/src/web/market-history/gem-profit.ts',
  'bulk-sell': 'renderer/src/web/market-history/bulk-sell.ts',
  viscera: 'renderer/src/web/money/viscera.ts',
  temple: 'renderer/src/web/money/temple.ts',
  wombgift: 'renderer/src/web/money/wombgift.ts',
  'pull-diff': 'main/src/pob/pull-diff.ts',
  'health-watch': 'ipc/health-watch.ts',
  'gamepad': 'ipc/gamepad.ts',
  'mini-bar': 'renderer/src/web/mini-bar/mini-bar.ts',
  'boss-card': 'renderer/src/web/cheats/boss-card.ts',
  'watch-currency': 'renderer/src/web/market-history/watch-currency.ts',
  'settings-sync': 'ipc/settings-sync.ts',
  'update-rollback': 'ipc/update-rollback.ts',
  callouts: 'renderer/src/web/callouts/callouts.ts',
  'alert-sounds': 'renderer/src/web/callouts/alert-sounds.ts',
  'divine-reroll': 'renderer/src/web/craft/divine-reroll.ts',
  'div-cards': 'renderer/src/web/money/div-cards.ts',
  dust: 'renderer/src/web/money/dust.ts',
  'strategy-advisor': 'renderer/src/web/money/strategy-advisor.ts',
  'strategy-table': 'renderer/src/web/money/strategy-table.ts',
  'unid-gamble': 'renderer/src/web/price-check/unidentified-resolver/unid-gamble.ts',
  'content-value': 'renderer/src/web/content-value/content-value.ts',
  'mechanic-drops': 'renderer/src/web/money/mechanic-drops.ts',
  'item-kind': 'renderer/src/web/content-value/item-kind.ts',
  'item-icon': 'renderer/src/web/ui/item-icon-logic.ts',
  ultimatum: 'renderer/src/web/content-value/ultimatum.ts',
  delirium: 'renderer/src/web/content-value/delirium.ts',
  essence: 'renderer/src/web/content-value/essence.ts',
  blight: 'renderer/src/web/content-value/blight.ts',
  heist: 'renderer/src/web/content-value/heist.ts',
  expedition: 'renderer/src/web/content-value/expedition.ts',
  legion: 'renderer/src/web/content-value/legion.ts',
  ritual: 'renderer/src/web/content-value/ritual.ts',
  bestiary: 'renderer/src/web/content-value/bestiary.ts',
  betrayal: 'renderer/src/web/content-value/betrayal.ts',
  harvest: 'renderer/src/web/content-value/harvest.ts',
  abyss: 'renderer/src/web/content-value/abyss.ts',
  delve: 'renderer/src/web/content-value/delve.ts',
  incursion: 'renderer/src/web/content-value/incursion.ts',
  strongbox: 'renderer/src/web/content-value/strongbox.ts',
  'poe2-extras': 'renderer/src/web/content-value/poe2-extras.ts',
  'harvest-swap': 'renderer/src/web/price-check/odd-items/harvest-swap.ts',
  'unknown-item': 'renderer/src/web/price-check/odd-items/unknown-item.ts',
  'cluster-picker': 'renderer/src/web/price-check/odd-items/cluster-picker.ts',
  'build-card': 'renderer/src/web/pob/build-card.ts',
  'font-gems': 'renderer/src/web/price-check/related-items/font-gems.ts',
  'essence-scan': 'renderer/src/web/essence-scan/essence-scan.ts',
  'death-recap': 'renderer/src/web/companion/death-recap.ts',
  'deadly-mods': 'renderer/src/web/companion/deadly-mods.ts',
  'swap-loop': 'renderer/src/web/market-history/swap-loop.ts',
  'hideout-news': 'renderer/src/web/companion/hideout-news.ts',
  'menu-pins': 'renderer/src/web/overlay/menu-pins.ts',
  'storage-usage': 'renderer/src/web/settings/storage-usage.ts',
  'filter-preview': 'renderer/src/web/item-check/filter-preview.ts',
  'death-fixes': 'renderer/src/web/companion/death-fixes.ts',
  'level-ping': 'renderer/src/web/companion/level-ping.ts',
  'act-gaps': 'renderer/src/web/companion/act-gaps.ts',
  'weapon-sets': 'renderer/src/web/pob/weapon-sets.ts',
  'starter-picker': 'renderer/src/web/pob/starter-picker.ts',
  'best-supports': 'renderer/src/web/pob/best-supports.ts',
  'craft-sim-poe2': 'renderer/src/web/craft/craft-sim-poe2.ts',
  'shopping-flag': 'renderer/src/web/price-check/shopping-flag/shopping-flag.ts',
  'price-staleness': 'renderer/src/web/background/price-staleness.ts',
  'notice-log': 'renderer/src/web/notice-log/notice-log.ts',
  'desktop-tabs': 'renderer/src/web/desktop/tabs.ts',
  'usage-stats': 'renderer/src/web/usage/usage-stats.ts',
  'all-panels': 'renderer/src/web/desktop/all-panels.ts',
  'menu-place': 'renderer/src/web/ui/menu-place.ts',
  'panel-names': 'renderer/src/web/desktop/panel-names.ts',
  'panel-defs': 'renderer/src/web/desktop/panel-defs.ts',
  'panels-where': 'renderer/src/web/desktop/panels.ts',
  'help-index': 'renderer/src/web/help/help-index.ts',
  'palette-index': 'renderer/src/web/palette/palette-index.ts',
  'widget-specs': 'renderer/src/web/overlay/widget-specs.ts',
  'poe1-data-policy': 'renderer/src/assets/data/poe1-data-policy.ts',
  'shared-window': 'renderer/src/web/hud/shared-window.ts',
  // UI review 13 Dec 2026: first-time hints
  hints: 'renderer/src/web/onboarding/hints.ts'
}

// renderer imports the tested code doesn't use at runtime
const stubs = {
  name: 'stubs',
  setup (b) {
    b.onResolve({ filter: /^@\/assets\/data$/ }, () => ({ path: 'data', namespace: 'stub' }))
    b.onResolve({ filter: /^@\/web\/client-log\/client-log$/ }, () => ({ path: 'client-log', namespace: 'stub' }))
    b.onResolve({ filter: /^@\/web\/Config$/ }, () => ({ path: 'config', namespace: 'stub' }))
    b.onResolve({ filter: /^@\/web\/background\/IPC$/ }, () => ({ path: 'ipc', namespace: 'stub' }))
    b.onResolve({ filter: /CHANGELOG\.md\?raw$/ }, () => ({ path: 'changelog-md', namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({
      contents: {
        data: 'export const CLIENT_STRINGS = {}',
        'client-log': 'export const TRADE_WHISPER = []; export const TRADE_BULK_WHISPER = []',
        config: 'export const AppConfig = () => ({})',
        ipc: 'export const Host = { onEvent: () => ({ abort () {} }), sendEvent () {} }',
        'changelog-md': 'export default ""'
      }[a.path],
      loader: 'js'
    }))
  }
}

for (const [name, file] of Object.entries(MODULES)) {
  await build({
    entryPoints: [join(root, file)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: join(out, `${name}.mjs`),
    logLevel: 'error',
    plugins: [stubs],
    tsconfigRaw: { compilerOptions: { paths: { '@ipc/*': ['../ipc/*'] } } },
    alias: { '@ipc': join(root, 'ipc') }
  })
}

// Deathloom fork (backlog idea 46): panel render tests. .vue files are compiled with
// the renderer's own @vue/compiler-sfc; '@/...' resolves into renderer/src, and the
// app config and IPC are stubbed as for the parser below.
{
  const { createRequire } = await import('node:module')
  const { readFileSync } = await import('node:fs')
  const sfc = createRequire(join(root, 'renderer/package.json'))('@vue/compiler-sfc')
  const rdir = join(root, 'renderer')
  let n = 0
  await build({
    entryPoints: [join(here, 'fixtures/panels/entry.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: join(out, 'panels.mjs'),
    logLevel: 'error',
    nodePaths: [join(rdir, 'node_modules')],
    define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', __VUE_OPTIONS_API__: 'true', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' },
    alias: { '@ipc': join(root, 'ipc') },
    plugins: [{
      name: 'panels',
      setup (b) {
        b.onResolve({ filter: /^@\/web\/Config$/ }, () => ({ path: 'config', namespace: 'panel-stub' }))
        b.onResolve({ filter: /^@\/web\/background\/IPC$/ }, () => ({ path: 'ipc', namespace: 'panel-stub' }))
        b.onResolve({ filter: /^@\/web\/i18n$/ }, () => ({ path: 'i18n', namespace: 'panel-stub' }))
        b.onLoad({ filter: /.*/, namespace: 'panel-stub' }, (a) => ({
          contents: {
            config: 'const cfg = { game: "poe2", language: "en", widgets: [] }\nexport const AppConfig = (type) => type ? cfg.widgets.find(w => w.wmType === type) : cfg\nexport const pushHostConfig = () => {}\nexport const poeWebApi = () => "www.pathofexile.com"',
            ipc: 'export const Host = { onEvent: () => ({ abort () {} }), sendEvent () {} }; export const MainProcess = Host',
            i18n: 'export const useI18n = () => ({ t: (k) => k }); export const useI18nNs = () => ({ t: (k) => k })'
          }[a.path],
          loader: 'js',
          resolveDir: join(rdir, 'src')
        }))
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./' + a.path.slice(2), { kind: a.kind, resolveDir: join(rdir, 'src') }))
        b.onLoad({ filter: /\.vue$/ }, (a) => {
          const { descriptor, errors } = sfc.parse(readFileSync(a.path, 'utf8'), { filename: a.path })
          if (errors.length) throw errors[0]
          const id = `p${n++}`
          let code
          if (descriptor.scriptSetup || descriptor.script) {
            const s = sfc.compileScript(descriptor, { id, inlineTemplate: Boolean(descriptor.scriptSetup), isProd: true })
            code = s.content
            if (!descriptor.scriptSetup && descriptor.template) {
              code = code.replace(/export default/, 'const __sfc =') +
                '\n' + sfc.compileTemplate({ id, source: descriptor.template.content, filename: a.path }).code.replace('export function render', 'function render') +
                '\n__sfc.render = render\nexport default __sfc'
            }
          } else {
            code = sfc.compileTemplate({ id, source: descriptor.template.content, filename: a.path }).code.replace('export function render', 'function render') +
              '\nexport default { render }'
          }
          return { contents: code, loader: 'ts', resolveDir: dirname(a.path) }
        })
        b.onResolve({ filter: /\.(css|postcss|png|svg|webp)(\?.*)?$/ }, (a) => ({ path: a.path, namespace: 'panel-asset' }))
        b.onLoad({ filter: /.*/, namespace: 'panel-asset' }, () => ({ contents: 'export default ""', loader: 'js' }))
      }
    }]
  })
}

// the PoE2 parser test reads the *.index.bin files, which are normally made by the vite build
const { makeIndexFiles } = await import('../renderer/src/assets/make-index-files.mjs')
makeIndexFiles()

// Deathloom fork (A2): the PoE2 parser (renderer/src/poe2, from Exiled Exchange 2)
// with its real data files. '@/...' resolves into renderer/src; the app config,
// IPC and client strings are stubbed so the parser runs outside Electron.
const renderer = join(root, 'renderer')
await build({
  entryPoints: [join(here, 'fixtures/poe2/entry.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: join(out, 'poe2-parser.mjs'),
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'error',
  nodePaths: [join(renderer, 'node_modules')],
  define: { 'import.meta.env.BASE_URL': '"/"' },
  plugins: [{
    name: 'poe2',
    setup (b) {
      b.onResolve({ filter: /^@\/web\/Config$/ }, () => ({ path: 'config', namespace: 'poe2-stub' }))
      b.onResolve({ filter: /^@\/web\/background\/IPC$/ }, () => ({ path: 'ipc', namespace: 'poe2-stub' }))
      b.onResolve({ filter: /client-string-loader$/ }, () => ({ path: 'strings', namespace: 'poe2-stub' }))
      b.onResolve({ filter: /^@\/web\/background\/Leagues$/ }, () => ({ path: 'leagues', namespace: 'poe2-stub' }))
      b.onResolve({ filter: /^@\/web\/i18n$/ }, () => ({ path: 'i18n', namespace: 'poe2-stub' }))
      b.onLoad({ filter: /.*/, namespace: 'poe2-stub' }, (a) => ({
        contents: {
          config: 'const cfg = { language: "en", widgets: [{ wmType: "price-check", savedAugments: {}, coreCurrency: "exalted", searchStatRange: 10 }] }\n' +
            'export const AppConfig = (type) => type ? cfg.widgets.find(w => w.wmType === type) : cfg\n' +
            'export const poeWebApi = () => "www.pathofexile.com"',
          ipc: 'export const Host = { proxy: async () => { throw new Error("offline in tests") }, onEvent () {}, sendEvent () {} }; export const MainProcess = Host',
          leagues: 'import { shallowRef } from "vue"\nexport const useLeagues = () => ({ selected: shallowRef(undefined), selectedId: shallowRef("Standard") })',
          i18n: 'export const useI18nNs = () => ({ t: (k) => k })',
          strings: `import { pathToFileURL } from 'node:url'\n` +
            `export async function loadClientStrings (lang) { return (await import(pathToFileURL(${JSON.stringify(join(renderer, 'public/data/poe2'))} + '/' + lang + '/client_strings.js').href)).default }`
        }[a.path],
        loader: 'js',
        resolveDir: join(renderer, 'src')
      }))
      b.onResolve({ filter: /^@\// }, async (a) => {
        const r = await b.resolve('./' + a.path.slice(2), { kind: a.kind, resolveDir: join(renderer, 'src') })
        return r
      })
    }
  }]
})

const tests = readdirSync(here).filter(f => f.endsWith('.test.mjs')).map(f => join(here, f))
const res = spawnSync(process.execPath, ['--test', ...tests], { stdio: 'inherit' })
process.exit(res.status ?? 1)
