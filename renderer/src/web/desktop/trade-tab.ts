// Deathloom fork: Trade buttons open GGG's trade site. Cut list 22 Dec 2026 (Gerhard): the
// Trade site tab inside the Orbhoarder window went, so every Trade button opens the page in
// your browser (from any window: overlay, HUD panels or the window itself).

export { isTradeSitePage, parseTradeLink, tradeSitePages, tradeSiteGame } from './trade-links'

export function openTradeLink (url: string) {
  window.open(url)
}
// older name, same thing
export const openTradeTab = openTradeLink
