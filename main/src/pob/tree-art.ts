// Deathloom fork (Gerhard 1 Dec 2026, approved exception for the tree views
// only): the passive tree's own background and group art, read at run time
// from the Path of Building copy on the player's PC. Nothing is bundled.
// Pure: parses PoB's TreeData/<version>/sprites.lua (unit-tested in tests/).

export interface TreeArtSheet { file: string, coords: Record<string, [number, number, number, number]> }

// "background" (tile) and "groupBackground" (PSGroupBackground1-3) sheets
export function parseTreeSprites (lua: string): { background?: TreeArtSheet, group?: TreeArtSheet } {
  const sheet = (key: string, names: string[]): TreeArtSheet | undefined => {
    const at = lua.indexOf(`["${key}"]= {`)
    if (at < 0) return undefined
    const next = lua.indexOf('["filename"]', lua.indexOf('["filename"]', at) + 12)
    const part = lua.slice(at, next > at ? next : at + 20000)
    const fm = /\["filename"\]=\s*"([^"]+)"/.exec(part)
    // PoB saves the sheet under the URL's file name
    const file = fm?.[1].replace(/\?.*$/, '').replace(/^.*\//, '')
    if (!file || !/^[\w.-]+\.(png|jpg)$/i.test(file)) return undefined
    const coords: TreeArtSheet['coords'] = {}
    for (const m of part.matchAll(/\["(\w+)"\]=\s*\{\s*\["x"\]=\s*(\d+),\s*\["y"\]=\s*(\d+),\s*\["w"\]=\s*(\d+),\s*\["h"\]=\s*(\d+)/g)) {
      if (names.includes(m[1])) coords[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])]
    }
    return Object.keys(coords).length ? { file, coords } : undefined
  }
  return {
    background: sheet('background', ['Background2', 'Background1']),
    group: sheet('groupBackground', ['PSGroupBackground1', 'PSGroupBackground2', 'PSGroupBackground3'])
  }
}
