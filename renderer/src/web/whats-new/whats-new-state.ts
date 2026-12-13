// Deathloom fork: Settings → What's new (counter; each click opens the popup)
import { ref } from 'vue'

export const whatsNewRequested = ref(0)

// UI review 13 Dec 2026: true while the What's new popup is open in this window (first-time tips wait)
export const whatsNewOpen = ref(false)
