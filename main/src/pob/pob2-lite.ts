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
