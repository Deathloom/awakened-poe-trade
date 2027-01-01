// Deathloom fork (app review wave S1): the "?" on every tab opens its part of Help,
// and Help's "where" links open a tab. Only these two refs: the window (DesktopApp)
// follows viewRequest, Help scrolls to helpFocus.
import { ref } from 'vue'

// a TAB_HELP / TOOL_HELP key ('mapping', 'mapping/farm', 'tool:death-recap')
export const helpFocus = ref<string | null>(null)
// 'view' or 'view/sub' to open in the window
export const viewRequest = ref<string | null>(null)
// a settings page id (settings-groups.ts) for the window's Settings tab (Jump to anything)
export const settingsPageRequest = ref<string | null>(null)

export function openHelpFor (key: string) {
  helpFocus.value = key
  viewRequest.value = 'learn/help'
}

export function openView (key: string) {
  viewRequest.value = key
}

// Deathloom fork (1 Jan 2027, "show me where"): Help's links open the place and point an
// arrow at it. showMePending tells the window to set pointRequest once it has moved tabs
// (it knows about renamed sub-tabs); ShowMeArrow draws the arrow at that data-tour key.
export const showMePending = ref(false)
export const pointRequest = ref<string | null>(null)
export function showMe (key: string) {
  showMePending.value = true
  viewRequest.value = key
}
