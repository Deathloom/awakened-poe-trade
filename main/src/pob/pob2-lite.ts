// Deathloom fork (B3): "PoB lite" for PoE2. Orbhoarder downloads the official
// Path of Building for PoE2 (PathOfBuildingCommunity/PathOfBuilding-PoE2, MIT) at a
// pinned release into its own folder and opens its window; nothing of Orbhoarder
// runs inside it (no build impact, no build sharing). PoB's own updater stays on the
// same commit (the installed manifest names it), so a release reaches friends when a
// PR here moves the pin. Builds and settings stay where PoB-PoE2 always keeps them
// (Documents\Path of Building (PoE2)), so an existing PoB-PoE2 install shares them.
// Pure logic only (no Electron), tested in tests/pob2-lite.test.mjs.

// PathOfBuilding-PoE2 v0.23.1 (tag v0.23.1)
export const POB2_PIN = '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41'
export const POB2_VERSION = '0.23.1'
export const POB2_RAW_BASE = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/'
// as named in PoB-PoE2's manifest (its own installer renames it with real spaces)
export const POB2_EXE_NAMES = ['Path of Building-PoE2.exe', 'Path{space}of{space}Building-PoE2.exe']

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

// Deathloom fork (PoE2 wave P4): Orbhoarder's headless PoB server for PoE2. The same
// src/ImpactServer.lua the PoE1 PoB fork has (it also runs inside PoB-PoE2, smoke-tested
// there by the fork's smoke-poe2 job) and its console host runtime/PoBHeadless.exe,
// copied into the PoB-PoE2 folder from the PoB fork at a fixed commit. Checked against
// these hashes, so a change on the fork's side reaches players only with a PR here.
// PoB-PoE2's own updater never removes them (they aren't in its manifest).
export const POB2_HELPER_REF = 'ac788f1a9dd8a554bb717d86121f1b6d2df250bc'
export const POB2_HELPER_BASE = 'https://raw.githubusercontent.com/Deathloom/PathOfBuilding/'
export const POB2_HELPER_FILES: ReadonlyArray<{ path: string, sha256: string, bytes: number, upstream?: true }> = [
  // ImpactServer.lua / SyncServer.lua dofile() it. PoB-PoE2 has it in git but not in its
  // manifest.xml, so the manifest download never brings it ("cannot open
  // HeadlessWrapper.lua" in 1.0.100). Taken from PoB-PoE2 itself at POB2_PIN
  // (upstream: true), so it moves with the pin: update its hash when POB2_PIN moves.
  { path: 'src/HeadlessWrapper.lua', sha256: '39b47bc372ae2a96e8d719b1ae2a0c778218f2144b5225253cab0a1c0d9dfc63', bytes: 5723, upstream: true },
  { path: 'src/ImpactServer.lua', sha256: '47071c6e5c4dc2925e8d675fb115d6e7a69d098d9a852c5d51cf928c2e7e039f', bytes: 89142 },
  { path: 'runtime/PoBHeadless.exe', sha256: '2d8ed1766a51d511d206481d47934594937ec33e9c44cf61dab8df4459f4ae09', bytes: 41472 },
  // Deathloom fork (PoE2 wave 5): build sharing in PoE2. The fork's headless sync
  // (SyncServer.lua + the BuildSync modules it loads; PoB-PoE2's own runtime has the
  // dkjson / sha1 / base64 / lcurl they need). Run with --user <PoB-PoE2 user folder>,
  // so PoE2 has its own BuildSync.json (root "poe2" in the same repos, see poe2-sync.ts).
  { path: 'src/SyncServer.lua', sha256: 'c62a956a38b9e9135909384e6de4dad43641d4c2d7ac50c30717c36c4340b276', bytes: 22498 },
  { path: 'src/Modules/BuildSync.lua', sha256: 'b8d7ef020c3028bec0900a8278907d907f0ede060ed507be6dc723cb47b0613c', bytes: 42564 },
  { path: 'src/Modules/BuildSyncCore.lua', sha256: '2845f958077fc0c3ade37747f071e085244e3586259f4dc9372cd35fe1d264f3', bytes: 10843 },
  { path: 'src/Modules/BuildSyncAuth.lua', sha256: 'bb93eb6e50181b18ff9bfda8c5cf7ef0fb07c47e82a1059bc6ada190ea6c0bc5', bytes: 5382 },
  { path: 'src/Modules/BuildSyncWorker.lua', sha256: '38ebe497628277a9b4342367e131060b64836bfc2e7cceee072325d148a44ee7', bytes: 9835 }
]
export function pob2HelperUrl (file: { path: string, upstream?: true }): string {
  if (file.upstream) return `${POB2_RAW_BASE}${POB2_PIN}/${file.path}`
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
    return { kind: 'bad', reason: `Unknown build site. Supported: ${POB2_SITES_TEXT}, or paste the PoB code itself.` }
  }
  const code = text.replace(/\s+/g, '')
  if (code.length >= 50 && /^[A-Za-z0-9_\-+/=]+$/.test(code)) return { kind: 'code', code }
  return { kind: 'bad', reason: 'That doesn\'t look like a build link or a PoB code.' }
}
