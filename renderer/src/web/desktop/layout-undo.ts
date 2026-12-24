// Deathloom fork (100 ideas #74): Dashboard layout undo. A short stack of the layout
// as it was before each change made in Edit layout (move, add, remove, a ready-made
// layout, reset). Kept in memory for the layout shown; a game or layout switch starts
// a new stack. Pure (tested in tests/layout-undo.test.mjs).

export const MAX_UNDO = 20

export function pushUndo (stack: readonly string[], snapshot: string, max = MAX_UNDO): string[] {
  if (stack[stack.length - 1] === snapshot) return [...stack]
  return [...stack, snapshot].slice(-max)
}

export function popUndo (stack: readonly string[]): { stack: string[], snapshot: string | null } {
  if (!stack.length) return { stack: [], snapshot: null }
  return { stack: stack.slice(0, -1), snapshot: stack[stack.length - 1] }
}
