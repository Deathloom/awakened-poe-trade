// Deathloom fork: $icon / $cur in templates (set in main.ts)
import type { iconUrl, currencyIcon } from './icons'

declare module 'vue' {
  interface ComponentCustomProperties {
    $icon: typeof iconUrl
    $cur: typeof currencyIcon
  }
}

export {}
