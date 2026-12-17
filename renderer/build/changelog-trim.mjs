// Deathloom fork (idea 38): What's new ships only the newest versions of CHANGELOG.md.
// It shows at most 8 versions, but the whole file (about 240 kB, 110 versions) went
// into the app. The versions left out are listed in a comment at the end, so What's new
// can still count them. Used by vite.config.mts; unit-tested in tests/changelog-trim.test.mjs.

// keeps the text before the first version heading, Unreleased and the newest `keep` versions
export function trimChangelog (text, keep = 10) {
  const out = []
  const left = []
  let versions = 0
  for (const line of text.split('\n')) {
    const v = /^## \[(\d[^\]]*)\]/.exec(line)
    if (v) versions += 1
    if (versions > keep) {
      if (v) left.push(v[1])
      continue
    }
    out.push(line)
  }
  if (left.length) out.push('', `<!-- left-out: ${left.join(' ')} -->`)
  return out.join('\n')
}
