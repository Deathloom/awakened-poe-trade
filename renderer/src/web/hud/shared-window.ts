// Deathloom fork (review item 8, memory per window): "One window for all pinned
// panels" (pob.hud.sharedWindow). Each pinned panel in its own window loads the
// whole app once per panel; one shared window loads it once. New settings start
// with it on; saved settings keep their choice, and saved settings from before
// the choice had a default (absent) keep one window per panel, as before.
// Pure; tested in tests/shared-window.test.mjs.
export const NEW_SETTINGS_SHARED_WINDOW = true

// the value for settings read from disk (absent = off, as it always was)
export function savedSharedWindow (saved: unknown): boolean {
  return saved === true
}
