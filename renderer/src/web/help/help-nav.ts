// Deathloom fork (app review wave S1): the "?" on every tab opens its part of Help,
// and Help's "where" links open a tab. Only these two refs: the window (DesktopApp)
// follows viewRequest, Help scrolls to helpFocus.
import { ref } from 'vue'

// a TAB_HELP / TOOL_HELP key ('mapping', 'mapping/split', 'tool:death-recap')
export const helpFocus = ref<string | null>(null)
// 'view' or 'view/sub' to open in the window
export const viewRequest = ref<string | null>(null)
// a settings page id (settings-groups.ts) for the window's Settings tab (Jump to anything)
export const settingsPageRequest = ref<string | null>(null)

export function openHelpFor (key: string) {
  helpFocus.value = key
  viewRequest.value = 'reference/help'
}

export function openView (key: string) {
  viewRequest.value = key
}
