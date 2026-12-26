// Deathloom fork (B3): "PoB lite" for PoE2. Orbhoarder downloads Path of Building for
// PoE2 from the Deathloom fork (Deathloom/PathOfBuilding-PoE2 = upstream
// PathOfBuildingCommunity/PathOfBuilding-PoE2, MIT, plus Orbhoarder's headless files) at a
// pinned release into its own folder and opens its window. PoB's own updater stays on the
// same commit (the installed manifest names it), so a release reaches friends when a
// PR here moves the pin. Builds and settings stay where PoB-PoE2 always keeps them
// (Documents\Path of Building (PoE2)), so an existing PoB-PoE2 install shares them.
// Pure logic only (no Electron), tested in tests/pob2-lite.test.mjs. Named pob2-pin.ts
// (audit 3 Dec): pob2-lite.ts clashed with Pob2Lite.ts on case-insensitive disks.

// Deathloom/PathOfBuilding-PoE2 master eaf7af3 ("Release for Orbhoarder: manifest for
// dev@9519154"): upstream 0.25.0 (PoE2 1.0 passive tree) + fork PR #11 (GGG node ids, Build
// Planner import), #14 (ImpactServer supports: best support gems), #15 (Build Planner
// export; unknown gem ids kept on import), #16 (PoE2 crafting data, cap craftMods.poe2) and
// #17 (SyncServer --session-target: Orbhoarder's Discord sign-in kept apart from PoB's).
// Moved for test build beta.23 on Gerhard's yes (13 Dec 2026).
// Now master 65eb912 ("Release for Orbhoarder: manifest for dev@afc3983") = the above + #19
// (Build Planner export matches maxroll's files: passives from older trees, charms in
// Trinket1, no default attacks). Moved for test build 1.0.110-beta.2 on Gerhard's yes (13 Dec 2026).
// Now master 3b7dc31 ("Release for Orbhoarder: manifest for dev@6fb111a") = the above + #20
// (export of a build on an older tree links the whole passive path on the 1.0 tree and names
// what it couldn't place). Moved for test build 1.0.110-beta.3 on Gerhard's yes (13 Dec 2026).
// Now master 13002f5 ("Release for Orbhoarder: manifest for dev@8d3374c") = the above + #21
// (planner files keep the allocation order with step text, attribute and option picks, and
// the variant's level range). Moved for test build 1.0.110-beta.4 on Gerhard's yes (13 Dec 2026).
// Now master a25f50b (release of dev@40218f1) = the above + #22 (private sharing:
// build sync may talk to Orbhoarder's local gateway on 127.0.0.1). Moved for test build
// 1.0.110-beta.5 on Gerhard's yes (13 Dec 2026).
// Now master 22197e5 ("Release for Orbhoarder: manifest for dev@0aa4af4") = the above +
// #25 (repo map), #27 (ModCache regenerated) and #28 (upstream PathOfBuilding-PoE2 0.27.0:
// the 6 missing 1.0 gems, 1.0 armour base names, .build import). Moved on Gerhard's yes
// (22 Dec 2026); friends get it with the next test build.
// Now master 719ebbe ("Release for Orbhoarder: manifest for dev@78937c0") = the above +
// #29 (upstream PathOfBuilding-PoE2 0.28.1: PoE2 1.0.1 passive tree, Enriched Crimson and
// Enriched Bloodstone Amulet, shield bases split into buckler / crest shield / targe /
// tower shield). Moved on Gerhard's yes (26 Dec 2026) for test build 1.0.114-beta.1.
export const POB2_PIN = '719ebbe7ef90d84076fc1ad875673ee0abec8457'
export const POB2_VERSION = '0.28.1'
export const POB2_RAW_BASE = 'https://raw.githubusercontent.com/Deathloom/PathOfBuilding-PoE2/'
// as named in PoB-PoE2's manifest (its own installer renames it with real spaces)
export const POB2_EXE_NAMES = ['Path of Building-PoE2.exe', 'Path{space}of{space}Building-PoE2.exe']

import { guidePageHint } from './guide-link'

// What PoB-PoE2 accepts as its first argument: pob2://<site id>/<build id>
// (BuildSiteTools.lua: it downloads that build and opens it). Site ids and the
// part of the link that is the build id, from the same file.
const SITES: Array<{ id: string, re: RegExp }> = [
  { id: 'maxroll', re: /^https?:\/\/(?:www\.)?maxroll\.gg\/poe2\/pob\/([\w-]+)\/?$/i },
  { id: 'pobbin', re: /^https?:\/\/(?:www\.)?pobb\.in\/([\w-]+)\/?$/i },
  { id: 'poeninja', re: /^https?:\/\/(?:poe\.ninja\/poe2|poe2\.ninja)\/pob\/([\w-]+)\/?$/i },
  { id: 'poe2db', re: /^https?:\/\/(?:www\.)?poe2db\.tw\/pob\/([\w-]+)\/?$/i },
  { id: 'pastebin', re: /^https?:\/\/(?:www\.)?pastebin\.com\/(\w+)\/?$/i },
  { id: 'rentry', re: /^https?:\/\/(?:www\.)?rentry\.co\/(\w+)\/?$/i }
]

// Deathloom fork (PoE2 wave P4): Orbhoarder's headless PoB server for PoE2
// (src/ImpactServer.lua + console host runtime/PoBHeadless.exe) and build sharing
// (SyncServer.lua + the BuildSync modules; PoB-PoE2's own runtime has the dkjson / sha1 /
// base64 / lcurl they need; run with --user <PoB-PoE2 user folder>, so PoE2 has its own
// BuildSync.json, root "poe2" in the same repos, see poe2-sync.ts). Since the PoB-PoE2
// fork they live in its repo and its manifest.xml lists them (HeadlessWrapper.lua too,
// the 1.0.100 "cannot open HeadlessWrapper.lua" gap), so the normal download brings them.
// This list stays as a hash check + self-heal for installs from before the fork (their
// files came from the PoE1 PoB fork): every file from the fork at POB2_PIN. Update the
// hashes whenever POB2_PIN moves.
export const POB2_HELPER_REF = POB2_PIN
export const POB2_HELPER_BASE = POB2_RAW_BASE
export const POB2_HELPER_FILES: ReadonlyArray<{ path: string, sha256: string, bytes: number }> = [
  { path: 'src/HeadlessWrapper.lua', sha256: 'c23402983ee99e683108f3da7182a67837fd76bf3594ae5cb91906ce691e16ad', bytes: 2494 },
  { path: 'src/ImpactServer.lua', sha256: '81b05668ca508e1a3aed7802ee1e3e39a0b62c6254dc6735dffa9a3501ade79b', bytes: 103972 },
  { path: 'runtime/PoBHeadless.exe', sha256: '2d8ed1766a51d511d206481d47934594937ec33e9c44cf61dab8df4459f4ae09', bytes: 41472 },
  { path: 'src/SyncServer.lua', sha256: '4946a4c0d85e14a04f3c8900e985b5ed11288268eb1fa6dacb7becf44c34eaf3', bytes: 23270 },
  { path: 'src/Modules/BuildSync.lua', sha256: 'b8d7ef020c3028bec0900a8278907d907f0ede060ed507be6dc723cb47b0613c', bytes: 42564 },
  { path: 'src/Modules/BuildSyncCore.lua', sha256: 'e8d43bfd324503fe38fca12c1d97dc6073411302eeafe7ae1af480fc4a1d80df', bytes: 10908 },
  { path: 'src/Modules/BuildSyncAuth.lua', sha256: 'bb93eb6e50181b18ff9bfda8c5cf7ef0fb07c47e82a1059bc6ada190ea6c0bc5', bytes: 5382 },
  { path: 'src/Modules/BuildSyncWorker.lua', sha256: '8461043f2c4eb290c1f312c452f223a5ce03cae8151b995adade97754de87da5', bytes: 10291 },
  { path: 'src/Modules/BuildImportPoE2.lua', sha256: 'd80907b9abe49c7b1ff7b40dccce53f51498eab600dc693a755724fbdbaef911', bytes: 22418 },
  // 13 Dec: Build Planner export (fork #15: ImpactServer buildPlannerExport; SkillsTab / ImportTab keep unknown gem ids)
  { path: 'src/Modules/BuildExportPoE2.lua', sha256: '130096e7199a3044d844272e6b6bf77f0ebaa88261db520fc197b5c98ca14100', bytes: 42815 },
  { path: 'src/Classes/SkillsTab.lua', sha256: '43bf56ff54a784717f20d307b0117d419777c801c75b0b83125274a23327319d', bytes: 82536 },
  { path: 'src/Classes/ImportTab.lua', sha256: '7fa451e349d3eea8b10055d8638b8f02ac2af1379c8406e0c8c48d116f5acff4', bytes: 81716 }
]
export function pob2HelperUrl (file: { path: string }): string {
  return `${POB2_HELPER_BASE}${POB2_HELPER_REF}/${file.path}`
}

// PoB-PoE2's build folder: <Documents>\Path of Building (PoE2)\Builds unless its
// Settings.xml names another (Options → Build save path: <Misc buildPath="…"/>).
// settingsXml: that file's text, or '' when there is none.
export function pob2BuildsDir (documents: string, settingsXml: string, join: (...p: string[]) => string): string {
  const m = /<Misc\b[^>]*\sbuildPath="([^"]+)"/.exec(settingsXml)
  const custom = m?.[1].replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()
  // PoB writes it with a trailing slash; ignore relative or odd values
  if (custom && /^[A-Za-z]:[\\/]|^\\\\/.test(custom)) return custom.replace(/[\\/]+$/, '')
  return join(documents, 'Path of Building (PoE2)', 'Builds')
}

export const POB2_SITES_TEXT = 'pobb.in, poe.ninja (PoE2), maxroll.gg (PoE2), poe2db.tw, pastebin.com, rentry.co'

export type Pob2Paste =
  | { kind: 'link', uri: string, site: string }
  | { kind: 'code', code: string }
  | { kind: 'bad', reason: string }

// A pasted build link or PoB code. Links become a pob2:// argument for PoB; a code
// (PoB's export: base64url of zlib) can't be passed on the command line, so the
// caller puts it on the clipboard for PoB's Import box.
export function parsePob2Paste (raw: string): Pob2Paste {
  const text = (raw ?? '').trim()
  if (!text) return { kind: 'bad', reason: 'Paste a build link or a PoB code first.' }
  if (text.length > 200_000) return { kind: 'bad', reason: 'That is too long for a build code.' }
  if (/^https?:\/\//i.test(text)) {
    if (/\s/.test(text)) return { kind: 'bad', reason: 'Paste one link only.' }
    for (const site of SITES) {
      const m = site.re.exec(text)
      if (m) return { kind: 'link', uri: `pob2://${site.id}/${m[1]}`, site: site.id }
    }
    return { kind: 'bad', reason: guidePageHint(text, 'poe2') ?? `Unknown build site. Supported: ${POB2_SITES_TEXT}, or paste the PoB code itself.` }
  }
  const code = text.replace(/\s+/g, '')
  if (code.length >= 50 && /^[A-Za-z0-9_\-+/=]+$/.test(code)) return { kind: 'code', code }
  return { kind: 'bad', reason: 'That doesn\'t look like a build link or a PoB code.' }
}
