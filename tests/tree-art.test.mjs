// Deathloom fork (Gerhard 1 Dec): tree art sheet coords from PoB's sprites.lua
import test from 'node:test'
import assert from 'node:assert/strict'
const { parseTreeSprites } = await import('./.build/tree-art.mjs')

const LUA = `return {
    ["sprites"]= {
        ["background"]= {
            ["filename"]= "https://web.poecdn.com/image/passive-skill/background-3.png?f8ce4f31",
            ["w"]= 98,
            ["h"]= 98,
            ["coords"]= {
                ["Background2"]= {
                    ["x"]= 0,
                    ["y"]= 0,
                    ["w"]= 98,
                    ["h"]= 98
                }
            }
        },
        ["normalActive"]= {
            ["filename"]= "https://web.poecdn.com/image/passive-skill/skills-3.jpg?1",
            ["coords"]= { ["Art/x.png"]= { ["x"]= 1, ["y"]= 2, ["w"]= 3, ["h"]= 4 } }
        },
        ["groupBackground"]= {
            ["filename"]= "https://web.poecdn.com/image/passive-skill/group-background-3.png?95dbfa0a",
            ["coords"]= {
                ["PSGroupBackground3"]= {
                    ["x"]= 723,
                    ["y"]= 0,
                    ["w"]= 283,
                    ["h"]= 143
                },
                ["GroupBackgroundSmallAlt"]= { ["x"]= 581, ["y"]= 444, ["w"]= 138, ["h"]= 138 },
                ["PSGroupBackground1"]= { ["x"]= 443, ["y"]= 444, ["w"]= 138, ["h"]= 138 }
            }
        },
        ["frame"]= {
            ["filename"]= "https://web.poecdn.com/image/passive-skill/frame-3.png?4"
        }
    }
}`

test('tree art: background tile and group backgrounds from sprites.lua', () => {
  const a = parseTreeSprites(LUA)
  assert.deepEqual(a.background, { file: 'background-3.png', coords: { Background2: [0, 0, 98, 98] } })
  assert.equal(a.group.file, 'group-background-3.png')
  assert.deepEqual(a.group.coords, { PSGroupBackground3: [723, 0, 283, 143], PSGroupBackground1: [443, 444, 138, 138] })
})

test('tree art: nothing for files it does not know', () => {
  assert.deepEqual(parseTreeSprites('return {}'), { background: undefined, group: undefined })
  assert.equal(parseTreeSprites('["background"]= { ["filename"]= "../../evil.exe", ["coords"]= { ["Background2"]= { ["x"]= 0, ["y"]= 0, ["w"]= 1, ["h"]= 1 } } }').background, undefined)
})
