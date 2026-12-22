// Deathloom fork: the Path of Building fork commit Orbhoarder installs and updates to.
// Pinned so a push to the PoB fork's master doesn't reach every player by itself:
// a PR here moves the pin (the "PoB pin" workflow opens one when PoB's master
// changes). Running apps read this file from this repo (stable builds: master,
// test builds x.y.z-beta.N: dev, see pobPinUrl) and fall back to the value built in.
// 13 Dec 2026: master a6081bd (manifest for dev@7176513, fork PR #57: upstream 2.69.1
// crash fixes, on top of fca14fd's Discord sign-in). Moved on dev for test build beta.25.
// Now master bf27323 (release of dev@96ddd54) = the above + fork PR #58 (private sharing:
// build sync may talk to Orbhoarder's local gateway on 127.0.0.1). Moved for test build 1.0.110-beta.5.
// Now master 7e603c3 (release of dev@3662761) = the above + fork PRs #59, #61 (docs), #63 (ModCache
// regenerated, CI check really runs) and #64 (the bundled copy keeps its data in Documents\Orbhoarder,
// the old Loot Goblin folder while only it holds PoB's settings). Moved on Gerhard's yes (22 Dec 2026).
export const POB_PIN = '7e603c33ac447b51ec5b85f6211c72d9a47673cb'

export const POB_PIN_URL = 'https://raw.githubusercontent.com/Deathloom/awakened-poe-trade/master/main/src/pob/pob-pin.ts'
export const POB_PIN_URL_TESTING = 'https://raw.githubusercontent.com/Deathloom/awakened-poe-trade/dev/main/src/pob/pob-pin.ts'

// test builds follow dev's pin so testers get a new PoB before everyone else
export function pobPinUrl (appVersion: string): string {
  return /-beta\.\d+$/.test(appVersion) ? POB_PIN_URL_TESTING : POB_PIN_URL
}

// the pin from this file's text (the copy on master)
export function parsePobPin (text: string): string | null {
  const m = /POB_PIN = '([0-9a-f]{40})'/.exec(text)
  return m ? m[1] : null
}
