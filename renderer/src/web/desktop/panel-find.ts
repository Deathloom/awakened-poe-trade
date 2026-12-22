// Deathloom fork (100 ideas #82): find a Dashboard panel by name when you add one.
// Every typed word must be in the panel's name or in its help line; name hits first.
// Pure (tested in tests/layout-undo.test.mjs).

export function findPanels<T extends { id: string, label: string }> (list: readonly T[], q: string, help: Record<string, { text: string }> = {}): T[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...list]
  const plain = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, '')
  const hits = list.map(p => {
    const name = plain(p.label)
    const all = `${name} ${plain(help[p.id]?.text ?? '')}`
    if (!words.every(w => all.includes(w))) return null
    return { p, byName: words.every(w => name.includes(w)) }
  }).filter((x): x is { p: T, byName: boolean } => x != null)
  return [...hits.filter(h => h.byName), ...hits.filter(h => !h.byName)].map(h => h.p)
}
