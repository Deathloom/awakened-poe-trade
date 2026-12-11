// Deathloom fork (backlog #9, 11 Dec 2026): one "Undo" offer at a time, for 10 s
// after clearing or deleting something (sell list, session, ticks...). A newer
// offer replaces the older one (the older one can't be undone any more).
// No Vue or DOM, so the tests run it in Node.

export const UNDO_MS = 10_000

export interface UndoOffer { id: number, text: string, until: number }

type Timer = ReturnType<typeof setTimeout>

export class UndoSlot {
  private current: (UndoOffer & { undo: () => void }) | null = null
  private timer: Timer | undefined
  private n = 0

  constructor (
    private onChange: (offer: UndoOffer | null) => void,
    private now: () => number = Date.now,
    // wrapped: a bare setTimeout called as this.setTimer throws "Illegal invocation" in the browser
    private setTimer: (fn: () => void, ms: number) => Timer = (fn, ms) => setTimeout(fn, ms),
    private clearTimer: (t: Timer) => void = (t) => { clearTimeout(t) }
  ) {}

  offer (text: string, undo: () => void, ms = UNDO_MS): number {
    const id = ++this.n
    this.current = { id, text, until: this.now() + ms, undo }
    if (this.timer !== undefined) this.clearTimer(this.timer)
    this.timer = this.setTimer(() => { this.dismiss(id) }, ms)
    this.onChange(this.view())
    return id
  }

  // runs the undo once; false when it's gone (timed out, replaced or used)
  take (id?: number): boolean {
    const c = this.current
    if (!c || (id !== undefined && c.id !== id) || this.now() > c.until) {
      if (c && this.now() > c.until) this.dismiss(c.id)
      return false
    }
    this.dismiss(c.id)
    c.undo()
    return true
  }

  dismiss (id?: number) {
    if (!this.current || (id !== undefined && this.current.id !== id)) return
    this.current = null
    if (this.timer !== undefined) { this.clearTimer(this.timer); this.timer = undefined }
    this.onChange(null)
  }

  view (): UndoOffer | null {
    const c = this.current
    return c ? { id: c.id, text: c.text, until: c.until } : null
  }
}
