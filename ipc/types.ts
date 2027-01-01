import type { Game, GameMode } from './game'
import type { PriceAlertInput, PriceAlertState, PriceAlertFired } from './price-alerts'
import type { LootFilterWants } from './loot-filter'
import type { LfEdit } from './loot-filter-edit'
import type { NsTable } from './neversink-tiers'
import type { HealthKind, HealthKindSummary, HealthHint, HealthSample, MemReport, CpuReport } from './health-watch'

export interface HostConfig {
  shortcuts: ShortcutAction[]
  restoreClipboard: boolean
  clientLog: string | null
  gameConfig: string | null
  stashScroll: boolean
  overlayKey: string
  logKeys: boolean
  windowTitle: string
  language: string
  // Deathloom fork: PoE2 mode (absent = poe1)
  game?: Game
  // Deathloom fork (wave 6): Auto follows the focused game (absent = auto)
  gameMode?: GameMode
  // Deathloom fork: Path of Building build impact
  pob?: PobConfig
}

// Deathloom fork: panels pinned over the game while it has focus
export type HudPanel = 'guide' | 'trades' | 'gear' | 'tree' | 'atlas' | 'session' | 'market' | 'overview' | 'cheats' | 'money' | 'search' | 'progress'
export type PanelKey = 'gear' | 'guide' | 'trades' | 'market' | 'search' | 'session' | 'tree' | 'atlas' | 'overview' | 'cheats' | 'money' | 'progress'

export interface PanelPlacement {
  overlay?: boolean
  window?: boolean
}

export interface PobHudConfig {
  guide: boolean
  trades: boolean
  gear: boolean
  // panels added in 1.0.63 (undefined = not pinned)
  tree?: boolean
  atlas?: boolean
  session?: boolean
  market?: boolean
  overview?: boolean
  cheats?: boolean
  money?: boolean
  // 27 Nov 2026 (layout follow-up)
  search?: boolean
  progress?: boolean
  // Per panel: mouse clicks go through to the game while playing (the panel is read-only then)
  clickThroughPanels: Record<HudPanel, boolean>
  // older single setting (moved into clickThroughPanels)
  clickThrough?: boolean
  // Trade companion closes itself when no trades are left open (a whisper or Ctrl+T opens it)
  autoHideTrades: boolean
  // Solid background instead of a see-through window (try this if the game crashes)
  opaque: boolean
  // Deathloom fork (idea 16 step 2, test): all pinned panels in one see-through
  // window over the game instead of one window each. Off/absent = one window each.
  // On in new settings (review item 8); saved settings without it stay off.
  sharedWindow?: boolean
  // 30-100
  opacity: number
  // Top-left corner of each panel's window, in pixels from the game window's top-left corner
  pos: Record<HudPanel, { x: number, y: number }>
  // Size set by dragging a panel's corner (CSS pixels); missing = the panel's default size
  dims?: Partial<Record<HudPanel, { w: number, h: number }>>
  // older single-window position (moved into pos.guide / pos.trades)
  x?: number
  y?: number
}

export interface SavedSearchString {
  id: number
  name: string
  text: string
  hotkey: string | null
}

// Deathloom fork: Path of Building build impact
export interface PobConfig {
  enabled: boolean
  // Path of Building folder that contains `src` and `runtime` (e.g. the git clone)
  pobDir: string
  // Builds folder for this game, e.g. ...\poe-builds\poe1
  buildsDir: string
  // Player folder inside buildsDir; its active.txt names the active build
  player: string
  // Also compare against the character's equipped gear (public Characters tab)
  liveGear: boolean
  // PoE account name incl. discriminator, e.g. YourName#1234
  accountName: string
  // Character to read equipped gear from (used when characterAuto is off,
  // or until the played character is known)
  character: string
  // Follow the character being played (Client.txt + public character list).
  // undefined = on
  characterAuto?: boolean
  // Use the character's passive tree, level and gems too (not just items)
  liveTreeAndGems: boolean
  // Send problem reports (crashes, code errors) as GitHub issues to the builds repo
  // with your GitHub sign-in. undefined = off (privacy pass 13 Dec 2026: opt-in)
  errorReports?: boolean
  // Start Orbhoarder (in the tray) when you sign in to Windows. undefined = on
  startWithWindows?: boolean
  // Hotkey that toggles the build gear panel (null = only from the widget menu)
  gearPanelKey: string | null
  // Hotkeys that toggle the campaign guide / trade companion (pinned or not)
  guideKey: string | null
  tradesKey: string | null
  // Hotkey that opens the Path of Building window
  openPobKey?: string | null
  // W8: hotkey that copies the hovered item and shows which loot filter rule catches it
  lootFilterKey?: string | null
  // backlog #30: hotkey that adds the hovered item to the value bag (none by default)
  valueBagKey?: string | null
  // Deathloom fork (2 Dec 2026): shows / hides the passive tree over the game's tree (none by default)
  treeOverlayKey?: string | null
  // 17 Dec 2026: shows / hides the PoE2 Conquerors card over the game (none by default)
  conquerorsCardKey?: string | null
  // backlog item 5: ticks the next building in the castle plan off, from the card (none by default)
  conquerorsBuiltKey?: string | null
  // 22 Dec ideas #38: hides every card over the game until pressed again (none by default)
  hideCardsKey?: string | null
  // Old "Essence scan only" / "Map scan only" keys: only read once, to move them to scanKey (audit 3 Dec 2026)
  essenceScanKey?: string | null
  mapScanKey?: string | null
  // Hotkey consolidation (2 Dec 2026): one Scan key, map scan first then essence scan (none by default)
  scanKey?: string | null
  // Deathloom fork: your saved stash / vendor searches (Build panel → Notes →
  // Search strings), with an optional hotkey that types it into the game's search.
  // Took over the upstream Stash search widget's entries (16 Nov 2026).
  searchStrings?: SavedSearchString[]
  // W15 (3 Dec 2026): Switchboard. Modules turned off (ids in renderer settings/modules.ts):
  // their hotkeys aren't registered and their background checks stop. undefined = all on
  modulesOff?: string[]
  // set once modulesOff was upgraded for the Levelling guide's own module (12 Dec 2026)
  modulesV2?: boolean
  // W15: hotkey that gives every click back to the game (undefined = Ctrl + Alt + X, null = none; was Ctrl + Alt + Space until 12 Dec 2026, which Claude's own hotkey uses)
  clicksBackKey?: string | null
  // 4 Dec 2026: Ctrl+K jump to anything (undefined = Ctrl + K, null = none)
  paletteKey?: string | null
  // backlog #6 (11 Dec 2026): key held over the game for a card of every hotkey
  // (a uiohook key name such as F1, no modifiers; undefined / null = off)
  hotkeySheetKey?: string | null
  // Hotkey that opens market search in the overlay (none by default)
  marketSearchKey?: string | null
  // Hotkeys of the panels added in 1.0.63 (tree map, atlas, session, market, overview); none by default
  panelKeys?: Partial<Record<HudPanel, string | null>>
  // set once the Ctrl+P default was applied to an older config
  hotkeysV2?: boolean
  // Ctrl+T (PoE skill 13) default moved to Ctrl+B (16 Nov 2026)
  hotkeysV3?: boolean
  // the Ctrl+T move again: V3 never ran on saved configs (16 Nov 2026)
  hotkeysV4?: boolean
  // W8: loot filter hotkey (Ctrl+Shift+F) set once when free
  hotkeysV5?: boolean
  // set once the Ctrl+G / Ctrl+H / Ctrl+T defaults were applied to an older config
  hotkeysV1?: boolean
  // Loadout picked in the build panel, per build file (path relative to the player folder).
  // Only changes what the overlay compares against; the build file is never written.
  loadouts: Record<string, PobLoadoutChoice>
  // Trade companion: 'copy' puts the chat command on the clipboard,
  // 'send' types it into game chat (one command per click)
  chatButtons: 'copy' | 'send'
  // Deathloom fork: 'testing' also installs test releases (x.y.z-beta.N); missing = 'stable'
  updateChannel?: 'stable' | 'testing'
  // Deathloom fork (1 Jan 2027, idea H7): save settings to your Discord sign-in when you press
  // Save in Settings (missing = off; encrypted on this PC, without folders and panel places)
  settingsSync?: boolean
  // Trade buttons (price check, build gear, market search) open GGG's trade
  // site in the Orbhoarder window's Trade site tab instead of the browser
  // (undefined = on)
  tradeLinksInWindow?: boolean
  // Where each panel shows (undefined = everywhere it can):
  // overlay = in the Shift+Space overlay and its widget menu;
  // window = on the Orbhoarder window's All tab.
  // In game (HUD) stays in hud.guide / hud.trades / hud.gear.
  panels?: Partial<Record<PanelKey, PanelPlacement>>
  // "Show while playing" HUD: a small separate window that stays on top of the
  // game without taking focus (the full-screen overlay hides while you play)
  hud: PobHudConfig
  // Deathloom fork (N19): saved panel/widget positions (settings/layout-presets.ts)
  layoutPresets?: unknown[]
  // Stash tracker (personal, opt-in): reads stash tabs with your POESESSID
  stash: PobStashConfig
  // Open the desktop window (all panels, for a second screen) when the game starts
  // (key name kept from 1.0.22, when it opened with Orbhoarder)
  desktopAtStart?: boolean
  // Optional second Orbhoarder window (third screen): its own panels, layout
  // and look; off by default
  window2?: { enabled: boolean, atStart?: boolean }
  // First-run setup guide was shown (absent = show it the next time the overlay opens)
  setupDone?: boolean
  // Check GGG's Patch Notes forum and notify about new notes (absent = on)
  patchNotesAlert?: boolean
}

export interface PobLoadoutChoice {
  // PoB's named loadout (the dropdown at the top of PoB), or ...
  named?: string
  // ... separate sets (ids as PoB numbers them)
  spec?: number
  itemSet?: number
  skillSet?: number
}

export interface PobStashConfig {
  enabled: boolean
  league: string
  // Stash tab indexes to read (0-based, as the website numbers them)
  tabs: number[]
}

// Build panel: the player's builds and the active build's loadouts
export interface PobBuildList {
  // Paths relative to the player folder, e.g. "3.29\\Witch\\Build.xml"
  builds: string[]
  active: string | null
  // Deathloom fork: players with builds in the builds folder (yours first),
  // whose builds are shown (player) and your own folder (own)
  players?: string[]
  player?: string
  own?: string
}

export interface PobLoadouts {
  trees: Array<{ id: number, title: string }>
  itemSets: Array<{ id: number, title: string }>
  skillSets: Array<{ id: number, title: string }>
  named: string[]
  active: { spec: number, itemSet: number, skillSet: number, named?: string }
}

export interface PobGem {
  // position in PoB's gem list (for edits; from PoB with the edit command)
  index?: number
  name: string
  level?: number
  quality?: number
  enabled: boolean
  support: boolean
  // PoB gem colour: 1 str, 2 dex, 3 int, 4 white
  colour?: number
}

export interface PobSocketGroup {
  index: number
  label?: string
  slot?: string
  // Set when the skill comes from an item, not a socketed gem
  source?: string
  enabled: boolean
  main?: boolean
  fullDPS?: boolean
  gems: PobGem[]
}

// Passive tree tab: nodes that matter in a tree (small passives only counted)
export interface PobTreeNode {
  id: number
  name: string
  type: 'Keystone' | 'Ascendancy' | 'Notable' | 'Mastery' | 'Socket'
  // Mastery: the chosen effect
  effect?: string
  // Notable from a cluster jewel
  cluster?: boolean
}

export interface PobTreeSummary {
  points: number
  ascendancyPoints: number
  className?: string
  ascendancy?: string
  level?: number
  nodes: PobTreeNode[]
}

// Deathloom fork: tree map (desktop window). Layout per tree version:
// node = [id, x, y, kind, group, orbit, name, ascendancy | false, stats]
// kind: 0 normal, 1 notable, 2 keystone, 3 mastery, 4 jewel socket, 5 class start, 6 ascendancy start
export type PobTreeMapNode = [number, number, number, number, number, number, string, string | false, string[]]
// Deathloom fork: tree art from the player's own PoB copy (data: URLs)
export interface PobTreeArt {
  background?: { url: string, coords: Record<string, [number, number, number, number]> }
  group?: { url: string, coords: Record<string, [number, number, number, number]> }
}
export interface PobTreeMapLayout {
  nodes: PobTreeMapNode[]
  groups: Record<string, [number, number]>
  links: Array<[number, number]>
  orbitRadii: number[]
  // Deathloom fork (Gerhard 11 Dec 2026): PoE2 links that curve, as GGG's
  // export gives them: [from, to, arc centre x, arc centre y]
  arcs?: Array<[number, number, number, number]>
  // PoE2 tree: bigger nodes, no group discs (drawn like the game's tree)
  game?: 'poe2'
}
// Deathloom fork: levelling planner ("Next" tab of the Orbhoarder window)
export interface PobPlanNode {
  id: number
  name: string
  type: 'Normal' | 'Notable' | 'Keystone' | 'Mastery' | 'Socket' | string
  effect?: string
  stats?: string
}

export interface PobPlanGem {
  name: string
  reqLevel: number
  // the build's gem level, the gem's normal max and the character level that gem level needs
  level?: number
  maxLevel?: number
  levelReq?: number
  support: boolean
  colour?: number
  group?: string
  // socket group index in the skill set (PoB fork; older PoB: missing)
  groupId?: number
  slot?: string
}

export interface PobPlan {
  level: number
  questPoints: number
  // passive points the character should have: level - 1 + quest points
  available: number
  phases: Array<{ title: string, level?: number }>
  // 1-based index into phases
  phase: number
  className?: string
  ascendancyClass?: string
  // nodes carried over from the previous levelling tree
  kept: number
  keptIds: number[]
  // nodes of order[] that should be taken by now
  taken: number
  order: PobPlanNode[]
  refund: PobPlanNode[]
  ascendancy: Array<{ id: number, name: string }>
  skillSet?: string
  gems: PobPlanGem[]
  previousGems?: PobPlanGem[]
  // the next levelling step's skill set (swap gems when passing this step's level)
  nextGems?: PobPlanGem[]
  nextSkillSet?: string
  // Configuration tab bandit: None (kill all), Oak, Kraityn, Alira
  bandit?: string
}

export interface PobTreeAlloc {
  ids: number[]
  // mastery node id -> chosen effect
  masteries: Record<string, string>
  // allocated nodes on cluster jewels (not on the map)
  clusterNodes: number
  // Deathloom fork: jewels socketed in the tree (read from the build file by main)
  jewels?: PobTreeJewel[]
  // Deathloom fork (backlog #36, PoE2): passives that only work with weapon set 1 / 2
  // (read from the build file by main); the rest of the points work with both
  weaponSets?: { set1: number[], set2: number[] }
  points: number
  ascendancyPoints: number
  className?: string
  ascendancy?: string
  treeVersion?: string
  level?: number
}

// Deathloom fork: a jewel in a passive tree socket. node >= 65536 = a socket on a
// cluster jewel (not on the tree map)
export interface PobTreeJewel {
  node: number
  name: string
  base: string
  rarity: string
  mods: string[]
  cluster: boolean
}

// Character of the account (build panel dropdown)
export interface PobCharacterEntry {
  name: string
  league?: string
  class?: string
  level?: number
}

// Socketable item in a PoB item set (gems tab). sockets in game notation: "R-G-B W"
export interface PobSocketedItem {
  slot: string
  name: string
  baseName?: string
  sockets: string
}

// Build gear panel: one item of the build's active item set
export interface PobGearItem {
  slot: string
  label: string
  group: 'gear' | 'swap' | 'flask' | 'jewel' | 'abyss'
  active?: boolean
  name: string
  title?: string
  baseName: string
  rarity: string
  type: string
  itemLevel?: number
  quality?: number
  corrupted?: boolean
  mods: Array<{
    text: string
    kind: 'enchant' | 'scourge' | 'implicit' | 'explicit' | 'crucible'
    crafted?: boolean
    fractured?: boolean
    unsupported?: boolean
  }>
  // What GGG's in-game market search accepts: unique name or base type
  searchText: string
  // The item in the game's Ctrl+C format
  text: string
  // PoE2 (P3): rune / soul core sockets and what's in them ("None" = empty)
  sockets?: number
  runes?: string[]
}

// How the equipped gear compares to the build's gear, plus what was loaded
export interface PobEquippedInfo {
  character?: string
  class?: string
  level?: number
  league?: string
  items: number
  skipped: string[]
  summary: PobImpactCompare['summary']
  // Deathloom fork: gear came from your character file (PoB's Import character), not GGG's pages
  fromFile?: boolean
  // What came from the character (false: the build's tree/skills were used)
  tree: boolean
  skills: boolean
  nodes?: number
  jewels?: number
  // Main skill used for the character, and whether it's the build's main skill
  mainSkill?: string
  mainSkillMatched?: boolean
  // Why the tree wasn't used although it was asked for
  passivesError?: string
  // Set by the overlay (ms since epoch)
  fetchedAt?: number
}

export interface PobBuildInfo {
  name: string
  className?: string
  ascendancy?: string
  level?: number
  mainSkill?: string
  stats: Record<string, number | undefined>
}

// Deathloom fork (idea 6): one build file read for "Compare builds"
export interface PobBuildSummary {
  className?: string
  ascendancy?: string
  level?: number
  mainSkill?: string
  // PoB's saved PlayerStat values (Life, CombinedDPS, FireResist, …)
  stats: Record<string, number>
  groups: Array<{ label?: string, slot?: string, enabled: boolean, gems: Array<{ name: string, level?: number, quality?: number, enabled: boolean }> }>
  items: Array<{ slot: string, rarity: string, name: string, base: string, mods: string[], sockets?: string }>
  tree: { version?: string, nodes: number[], masteries: Record<string, string>, title?: string, classId?: number, ascendClassId?: number }
  // Deathloom fork: which sets were read (titles as PoB shows them)
  sets?: { spec?: string, itemSet?: string, skillSet?: string }
  // Deathloom fork (backlog #14): Configuration tab "Resistance penalty" (absent: PoB's default, -60)
  resPenalty?: number
}

// Deathloom fork: read these sets instead of the build's active ones (PoB ids)
export interface PobSetSelection { spec?: number, itemSet?: number, skillSet?: number }

export interface PobImpactCompare {
  header: string
  summary: Array<{ stat: string, label: string, old: number, new: number, diff: number, pct?: number }>
  lines: Array<{ text: string, positive?: boolean, negative?: boolean }>
}

export interface PobImpactResult {
  item: { name: string, rarity: string, baseName: string, type: string }
  compares: PobImpactCompare[]
  lines: Array<{ text: string }>
  // Same comparison against the character's equipped gear (when live gear is on)
  equipped?: {
    compares: PobImpactCompare[]
    lines: Array<{ text: string }>
    info?: PobEquippedInfo
  }
  // Why the equipped comparison is missing (fetch failed, private profile, ...)
  equippedError?: string
}

export interface ShortcutAction {
  shortcut: string
  keepModKeys?: true
  action: {
    type: 'copy-item'
    focusOverlay?: boolean
    target: string
  } | {
    type: 'ocr-text'
    // Deathloom fork: scan = one Scan key: mod lines of the hovered map / waystone,
    // else the essence monster's essences (hotkey consolidation; the separate
    // map-scan / essence-scan keys were folded in, audit 3 Dec 2026)
    target: 'scan'
  } | {
    type: 'trigger-event'
    target: string
  } | {
    type: 'stash-search'
    text: string
  } | {
    type: 'toggle-overlay'
  } | {
    type: 'paste-in-chat'
    text: string
    send: boolean
  } | {
    // Deathloom fork (W15): overlay and every panel over the game stop taking clicks
    type: 'clicks-back'
  } | {
    type: 'test-only'
  }
}

export type UpdateInfo =
  {
    state: 'initial' | 'checking-for-update'
  } | {
    state: 'update-available'
    version: string
    noDownloadReason: 'not-supported' | 'disabled-by-flag' | null
  } | {
    state: 'update-downloaded'
    version: string
  } | {
    state: 'update-not-available' | 'error'
    checkedAt: number
  }

export interface HostState {
  contents: string | null
  version: string
  updater: UpdateInfo
}

export type IpcEvent =
  // events that have meaning only in Overlay mode:
  IpcOverlayAttached |
  IpcGameDetected |
  IpcFocusChange |
  IpcVisibility |
  IpcFocusGame |
  IpcHideExclusiveWidget |
  IpcTrackArea |
  // events used by any type of Client:
  IpcSaveConfig |
  IpcUpdaterState |
  IpcRollback |
  IpcGameLog |
  IpcGameLogCatchUpRequest |
  IpcGameLogCatchUp |
  IpcClientIsActive |
  IpcLogEntry |
  IpcHostConfig |
  IpcHotkeySheet |
  IpcWidgetAction |
  IpcItemText |
  IpcOcrText |
  IpcConfigChanged |
  IpcUserAction |
  IpcPobImpactRequest |
  IpcPobImpactResult |
  IpcPobGearRequest |
  IpcPobGearResult |
  IpcWriteClipboard |
  IpcPobUniquePrices |
  IpcPobPickFolderRequest |
  IpcPobPickFolderResult |
  IpcPobDefaultsRequest |
  IpcPobDefaultsResult |
  IpcPobSetupProbeRequest |
  IpcPobSetupProbeResult |
  IpcPobInstallRequest |
  IpcPob2Request |
  IpcPob2State |
  IpcPobInstallState |
  IpcPobCopyBuildsRequest |
  IpcPobCopyBuildsResult |
  IpcPobBuildsRequest |
  IpcPobBuildsResult |
  IpcPobCharacter |
  IpcPobGemsRequest |
  IpcPobGemsResult |
  IpcPobTreeRequest |
  IpcPobTreeResult |
  IpcPobTreeMapRequest |
  IpcPobCompareRequest |
  IpcPobPlanRequest |
  IpcReadGameLogRequest |
  IpcReadGameLogResult |
  IpcPobPlanResult |
  IpcPobTreeMapResult |
  IpcPobCompareResult |
  IpcPobPullDiffRequest |
  IpcPobPullDiffResult |
  IpcPobTimelessRequest |
  IpcPobTimelessResult |
  IpcPobRunesRequest |
  IpcPobRunesResult |
  IpcPobSupportsRequest |
  IpcPobSupportsResult |
  IpcPobCraftRequest |
  IpcPobCraftResult |
  IpcPobSyncRequest |
  IpcPobSyncState |
  IpcPrivateSharingRequest |
  IpcPrivateSharingState |
  IpcAtlasFilesRequest |
  IpcAtlasFilesState |
  IpcGggTreeRequest |
  IpcGggTreeResult |
  IpcBuildNotesRequest |
  IpcBuildNotesResult |
  IpcPobImportRequest |
  IpcPobImportResult |
  IpcPriceAlertsRequest |
  IpcPriceAlertsState |
  IpcPriceAlertFired |
  IpcHealthRequest |
  IpcHealthReport |
  IpcHealthWarning |
  IpcProblemsRequest |
  IpcProblems |
  IpcHudSize |
  IpcHudDrag |
  IpcHudMoved |
  IpcHudHover |
  IpcHudPos |
  IpcHudState |
  IpcPobManageBuild |
  IpcPobEdit |
  IpcPobEditResult |
  IpcPobManageBuildResult |
  IpcPobBuildVersions |
  IpcPobBuildVersionsResult |
  IpcPobFriendBuilds |
  IpcPobFriendBuildsResult |
  IpcDesktopView |
  IpcHudPanel |
  IpcHudGearAction |
  IpcHudGearActionRelay |
  IpcHudResize |
  IpcHudDims |
  IpcHudTyping |
  IpcReportError |
  IpcScanMisread |
  IpcUserReport |
  IpcUserReportResult |
  IpcMilestone |
  IpcSettingsSync |
  IpcGamepadAction |
  IpcSettingsSyncResult |
  IpcMilestoneResult |
  IpcToolsRequest |
  IpcToolsResult |
  IpcLootFilterRequest |
  IpcLootFilterResult |
  IpcNeverSinkRequest |
  IpcNeverSinkResult

export type IpcEventPayload<Name extends IpcEvent['name'], T extends IpcEvent = IpcEvent> =
  T extends { name: Name, payload: infer P } ? P : never

// Deathloom fork: HUD window ("show while playing")
type IpcHudSize =
  Event<'CLIENT->MAIN::hud-size', {
    panel: HudPanel
    width: number
    height: number
  }>

type IpcHudDrag =
  Event<'CLIENT->MAIN::hud-drag', {
    panel: HudPanel
    phase: 'start' | 'move' | 'end'
    screenX: number
    screenY: number
  }>

// Shared HUD window: the pointer is over this panel (null: over empty space).
// Main makes the window clickable only there; elsewhere clicks reach the game.
type IpcHudHover =
  Event<'CLIENT->MAIN::hud-hover', {
    panel: HudPanel | null
  }>

// Shared HUD window: a panel's position while it is being dragged
type IpcHudPos =
  Event<'MAIN->CLIENT::hud-pos', {
    panel: HudPanel
    x: number
    y: number
  }>

type IpcHudMoved =
  Event<'MAIN->CLIENT::hud-moved', {
    panel: HudPanel
    x: number
    y: number
  }>

// Resizing a HUD panel by its corner: main follows the cursor and sends the new size
type IpcHudResize =
  Event<'CLIENT->MAIN::hud-resize', {
    panel: HudPanel
    phase: 'start' | 'end'
    // the panel's current size, as the start size
    w: number
    h: number
  }>

// Deathloom fork: a HUD panel needs the keyboard (import box): the window may take focus until done
type IpcHudTyping =
  Event<'CLIENT->MAIN::hud-typing', {
    panel: HudPanel
    on: boolean
  }>

// Deathloom fork: an error in an overlay page, for the automatic problem report
type IpcReportError =
  Event<'CLIENT->MAIN::report-error', {
    message: string
    stack?: string
    // page / component, e.g. "hud=gear" or the Vue component name
    where?: string
  }>

// Deathloom fork (error log): scan lines that matched nothing, written to the log file
type IpcScanMisread =
  Event<'CLIENT->MAIN::scan-misread', {
    target: 'map-scan' | 'essence-scan'
    game: 'poe1' | 'poe2'
    // every line read from the screen (OCR), and the ones not recognized
    read: string[]
    unrecognized: string[]
  }>

// Deathloom fork: Report a bug / Suggest a feature (desktop window)
type IpcUserReport =
  Event<'CLIENT->MAIN::user-report', {
    requestId: number
    kind: 'bug' | 'idea'
    title: string
    text: string
    includeLog: boolean
    // true: open it as a new GitHub issue in the browser instead of sending it
    viaBrowser?: boolean
  }>

type IpcUserReportResult =
  Event<'MAIN->CLIENT::user-report', {
    requestId: number
    sent: boolean
    // opened in the browser instead
    opened?: boolean
    reason?: string
  }>

// Deathloom fork (30 Dec 2026, milestones A2–A7): an opt-in post in the Discord server's
// #milestones, or taking all of yours down. Needs the Discord sign-in (Build sharing).
type IpcMilestone =
  Event<'CLIENT->MAIN::milestone', {
    requestId: number
    op: 'post' | 'remove' | 'drop'
    key?: string
    // drop (idea A4): the item's name and a value band
    item?: string
    band?: string
    game?: 'poe1' | 'poe2'
    league?: string
    cls?: string
    name?: string
    // ask for a one-time /claim code for the milestone's Discord role
    role?: boolean
  }>

// Deathloom fork (1 Jan 2027, idea H7): settings sync through the Discord sign-in (off by
// default). save: contents is already without this PC's folders and panel places.
// Deathloom fork (1 Jan 2027, H9): a controller key (the overlay reads the pad) runs this action
type IpcGamepadAction =
  Event<'CLIENT->MAIN::gamepad-action', {
    action: 'price-check' | 'toggle-overlay' | 'scan'
  }>

type IpcSettingsSync =
  Event<'CLIENT->MAIN::settings-sync', {
    requestId: number
    op: 'save' | 'load' | 'remove'
    contents?: string
  }>

type IpcSettingsSyncResult =
  Event<'MAIN->CLIENT::settings-sync', {
    requestId: number
    ok: boolean
    reason?: string
    // load: the saved settings (JSON), or null when none are saved yet
    contents?: string | null
    savedAt?: number
  }>

type IpcMilestoneResult =
  Event<'MAIN->CLIENT::milestone', {
    requestId: number
    ok: boolean
    // false: it was already posted
    queued?: boolean
    claim?: string
    reason?: string
  }>

// Deathloom fork: Settings → Tools (health check, backup, phone or other devices)
export interface HealthItem { name: string, ok: boolean, warn?: boolean, detail: string }
export interface RemoteInfo { enabled: boolean, listening: boolean, urls: string[] }

// Deathloom fork (backlog #6): the hotkey card's key is held / let go
type IpcHotkeySheet =
  Event<'MAIN->CLIENT::hotkey-sheet', { show: boolean }>

type IpcToolsRequest =
  Event<'CLIENT->MAIN::tools', {
    requestId: number
    op: 'health' | 'remote-info' | 'remote-set' | 'remote-newkey' | 'restart' | 'backup-save' | 'backup-open' | 'diagnostics-save' | 'log-info' | 'log-open' |
      // backlog #44: copies made before each update
      'snapshot-save' | 'snapshot-list' | 'snapshot-open' |
      // 22 Dec ideas #9: ledger / farming log as a CSV file (text = the file, name = suggested file name)
      'csv-save' |
      // 100 ideas #86 / #91 / #99: data files the app refreshes, errors per feature, refresh them now
      'data-status' | 'data-refresh'
    enabled?: boolean
    name?: string
    // backup-save / snapshot-save: the backup file's text; snapshot-open: the copy's name
    text?: string
    // snapshot-save: the version being installed
    version?: string
  }>

type IpcToolsResult =
  Event<'MAIN->CLIENT::tools', {
    requestId: number
    health?: HealthItem[]
    remote?: RemoteInfo
    // also diagnostics-save's result
    backup?: { ok: boolean, path?: string, text?: string, error?: string }
    // log-info / log-open: the error log file
    logPath?: string
    // snapshot-list (newest first)
    snapshots?: Array<{ name: string, version: string, at: number }>
    // data-status / data-refresh
    data?: DataStatusRow[]
    counts?: Array<{ feature: string, errors: number, warnings: number }>
    // data-refresh: false when it ran less than 5 minutes ago
    refreshed?: boolean
  }>

export interface DataStatusRow { name: string, source: string, checkedAt?: number, okAt?: number, version?: string, error?: string, canRefresh: boolean }

// Deathloom fork (Q10): loot filter add-on (Market → Shopping ⋯). Main lists the .filter
// files in the game's My Games folder and writes "<name> + Orbhoarder.filter" next to
// the one picked (his file is never changed). This PC only, not from phones.
type IpcLootFilterRequest =
  Event<'CLIENT->MAIN::loot-filter', {
    requestId: number
    op: 'list' | 'make' | 'read'
    // make / read: his filter's file name (no folder)
    source?: string
    wants?: LootFilterWants
    // W8 loot filter editor: its edits (make writes them first); read: the version
    // the window already has (text not sent again when unchanged)
    edits?: LfEdit[]
    knownMtime?: number
    // Q11: automatic update (also writes when nothing is left to buy)
    auto?: boolean
  }>

// Deathloom fork (NeverSink tiers): the tier lists of NeverSink's loot filter for a game
// (main downloads them at most once a day; null: none yet, the window uses its bundled copy)
type IpcNeverSinkRequest =
  Event<'CLIENT->MAIN::neversink-tiers', {
    requestId: number
    game: 'poe1' | 'poe2'
  }>

type IpcNeverSinkResult =
  Event<'MAIN->CLIENT::neversink-tiers', {
    requestId: number
    game: 'poe1' | 'poe2'
    table: NsTable | null
    checkedAt?: number
  }>

type IpcLootFilterResult =
  Event<'MAIN->CLIENT::loot-filter', {
    requestId: number
    ok: boolean
    error?: string
    // list: the filter folder and his filters (not our add-ons)
    folder?: string
    filters?: string[]
    // make: the file written and what went in
    written?: string
    count?: number
    refused?: string[]
    // Q11: the file already had this content (not written again)
    unchanged?: boolean
    // W8: edits written; read: his filter's text and its file time (same: unchanged, no text)
    edits?: number
    // rule edits whose rule is no longer in his filter (skipped)
    missing?: number
    text?: string
    mtimeMs?: number
    same?: boolean
  }>

type IpcHudDims =
  Event<'MAIN->CLIENT::hud-dims', {
    panel: HudPanel
    w: number
    h: number
    // the resize is finished: the overlay saves it
    done: boolean
  }>

type IpcHudState =
  Event<'MAIN->CLIENT::hud-state', {
    // false while the overlay is active (Shift+Space) or the game isn't focused
    playing: boolean
    // pinned panels hidden with their hotkey
    hidden: Record<HudPanel, boolean>
  }>

type IpcHudPanel =
  Event<'CLIENT->MAIN::hud-panel', {
    panel: HudPanel
    visible: boolean
  }>

// Build gear panel in the HUD: actions the overlay carries out
type IpcHudGearAction =
  Event<'CLIENT->MAIN::hud-gear-action', {
    action: 'trade' | 'upgrade' | 'price-check' | 'loadouts'
    // item text (Ctrl+C format) for trade / price-check
    text?: string
    // new pob.loadouts for 'loadouts' (the overlay saves the settings)
    loadouts?: Record<string, PobLoadoutChoice>
  }>

type IpcHudGearActionRelay =
  Event<'MAIN->CLIENT::hud-gear-action', {
    action: 'trade' | 'upgrade' | 'price-check' | 'loadouts'
    text?: string
    loadouts?: Record<string, PobLoadoutChoice>
  }>

// Deathloom fork (wave 6): the overlay found the other game's window (Auto mode).
// live = no restart needed; otherwise Orbhoarder relaunches after the switch.
type IpcGameDetected =
  Event<'MAIN->CLIENT::game-detected', {
    game: Game
    live: boolean
  }>

type IpcOverlayAttached =
  Event<'MAIN->OVERLAY::overlay-attached'>

type IpcFocusChange =
  Event<'MAIN->OVERLAY::focus-change', {
    game: boolean
    overlay: boolean
    usingHotkey: boolean
  }>

type IpcVisibility =
  Event<'MAIN->OVERLAY::visibility', {
    isVisible: boolean
  }>

type IpcFocusGame =
  Event<'OVERLAY->MAIN::focus-game'>

type IpcHideExclusiveWidget =
  Event<'MAIN->OVERLAY::hide-exclusive-widget'>

type IpcTrackArea =
  Event<'OVERLAY->MAIN::track-area', {
    holdKey: string
    closeThreshold: number
    from: { x: number, y: number }
    area: { x: number, y: number, width: number, height: number }
    dpr: number
  }>

type IpcHostConfig =
  Event<'CLIENT->MAIN::update-host-config', HostConfig>

type IpcClientIsActive =
  Event<'CLIENT->MAIN::used-recently', {
    isOverlay: boolean
  }>

type IpcSaveConfig =
  Event<'CLIENT->MAIN::save-config', {
    contents: string
    isTemporary: boolean
  }>

type IpcConfigChanged =
  Event<'MAIN->CLIENT::config-changed', {
    contents: string
  }>

type IpcLogEntry =
  Event<'MAIN->CLIENT::log-entry', {
    message: string
  }>

type IpcWidgetAction =
  Event<'MAIN->CLIENT::widget-action', {
    target: string
  }>

type IpcItemText =
  Event<'MAIN->CLIENT::item-text', {
    target: string
    clipboard: string
    item?: unknown
    position: { x: number, y: number }
    focusOverlay: boolean
    // Deathloom fork: picked on a card's "Open as…" switch (the Check key's routing is skipped)
    openAs?: boolean
  }>

type IpcOcrText =
  Event<'MAIN->CLIENT::ocr-text', {
    target: string
    pressTime: number
    ocrTime: number
    paragraphs: string[]
    // Deathloom fork (essence scan): the lines of each screen part read
    regions?: string[][]
    // Deathloom fork (essence scan): 'platform' (Windows only) or 'ocr-files' (not installed)
    error?: 'platform' | 'ocr-files'
    // Deathloom fork (map scan): why nothing was read (shown as is), and where the mouse was
    message?: string
    position?: { x: number, y: number }
  }>

type IpcGameLog =
  Event<'MAIN->CLIENT::game-log', {
    lines: string[]
  }>

// Deathloom fork: lines written while Orbhoarder was closed (level recorder only)
type IpcGameLogCatchUpRequest =
  Event<'CLIENT->MAIN::game-log-catchup', Record<string, never>>
type IpcGameLogCatchUp =
  Event<'MAIN->CLIENT::game-log-catchup', {
    lines: string[]
  }>

type IpcUpdaterState =
  Event<'MAIN->CLIENT::updater-state', UpdateInfo>

// Deathloom fork (1 Jan 2027, idea #45): the answer to "Go back one version" (testers only).
// ok: the older version is downloading (updater-state follows); else why not.
type IpcRollback =
  Event<'MAIN->CLIENT::rollback', { ok: true, version: string } | { ok: false, reason: 'not-testing' | 'not-supported' | 'none' | 'failed' }>

// Hotkeyable actions are defined in `ShortcutAction`.
// Actions below are triggered by user interaction with the UI.
type IpcUserAction =
  Event<'CLIENT->MAIN::user-action', {
    // roll-back (1 Jan 2027): testers go back one version
    action: 'check-for-update' | 'update-and-restart' | 'quit' | 'roll-back'
  } | {
    // Deathloom fork: start the Path of Building window (tray's Open Path of Building).
    // build: a .xml in your player folder (as the builds list spells it): PoB opens it
    // on the Import tab (PoB fork with --orbhoarder-import; else just opens PoB)
    action: 'open-pob'
    build?: string
    // which game's PoB (Settings opens either one); default: the game being played
    game?: 'poe1' | 'poe2'
  } | {
    action: 'stash-search'
    text: string
  } | {
    // Deathloom fork: trade companion button. Focuses the game and sends one
    // chat command (one message per click, GGG's macro rule).
    action: 'chat-command'
    text: string
  } | {
    // Deathloom fork: open the Orbhoarder window on a tab (e.g. Help)
    action: 'open-window-view'
    view: string
    // 100 ideas #76: open it in window 2 (when window 2 is on)
    window?: 2
  }>

// Deathloom fork: main → Orbhoarder window: show this tab
type IpcDesktopView =
  Event<'MAIN->CLIENT::desktop-view', {
    view: string
    // 100 ideas #76: for window 2 only (window 1 leaves it)
    window?: 2
  }>

// Deathloom fork: Path of Building build impact
type IpcPobImpactRequest =
  Event<'CLIENT->MAIN::pob-impact', {
    requestId: number
    itemText: string
    // Fetch equipped gear now instead of using the cached copy (still rate-limited)
    refreshGear?: boolean
    // Deathloom fork: your character's file (PoB's own Import character filled it), as linked
    // in the Gems tab / Compare: name + linked path (player folder); main falls back to
    // "My characters/<name>.xml". "vs character" compares with its gear.
    myCharacter?: { name: string, file?: string }
  }>

type IpcPobImpactResult =
  Event<'MAIN->CLIENT::pob-impact', {
    requestId: number
    ok: boolean
    error?: string
    build?: PobBuildInfo
    result?: PobImpactResult
  }>

// Deathloom fork: build gear panel (the active build's items)
type IpcPobGearRequest =
  Event<'CLIENT->MAIN::pob-gear', {
    requestId: number
  }>

type IpcPobGearResult =
  Event<'MAIN->CLIENT::pob-gear', {
    requestId: number
    ok: boolean
    error?: string
    build?: PobBuildInfo
    itemSet?: string
    items?: PobGearItem[]
  }>

// Deathloom fork (B4): poe.ninja unique prices for PoB's unique list; main writes the
// text to runtime\orbhoarder-unique-prices.txt of that game's PoB (fixed name, size-capped)
type IpcPobUniquePrices =
  Event<'CLIENT->MAIN::pob-unique-prices', {
    game: 'poe1' | 'poe2'
    text: string
  }>

// Deathloom fork: put text on the clipboard (Copy buttons). Never sent to the game.
type IpcWriteClipboard =
  Event<'CLIENT->MAIN::write-clipboard', {
    text: string
  }>

// Deathloom fork: native folder picker for the Path of Building settings
type IpcPobPickFolderRequest =
  Event<'CLIENT->MAIN::pob-pick-folder', {
    requestId: number
    title: string
    defaultPath: string
  }>

type IpcPobPickFolderResult =
  Event<'MAIN->CLIENT::pob-pick-folder', {
    requestId: number
    // null when the dialog was cancelled
    path: string | null
  }>

// Deathloom fork: what empty Path of Building settings fall back to
// (bundled PoB, Documents\Loot Goblin\Builds, PoB's build sync player)
type IpcPobDefaultsRequest =
  Event<'CLIENT->MAIN::pob-defaults', {
    requestId: number
  }>

type IpcPobDefaultsResult =
  Event<'MAIN->CLIENT::pob-defaults', {
    requestId: number
    // '' = no default (e.g. no bundled PoB in dev runs)
    pobDir: string
    buildsDir: string
    player: string
    // Path of Building (PoE2): its folder, the build folder it saves to and your folder
    // from PoE2 build sharing ('' = not set up yet). Not settings: they come from PoB (PoE2).
    poe2: { pobDir: string, buildsDir: string, player: string }
  }>

// Deathloom fork: first-run setup guide. What Orbhoarder finds by itself
// (Client.txt, PoB folder, builds, player) and, with an account name, the
// public character list (one get-characters request).
type IpcPobSetupProbeRequest =
  Event<'CLIENT->MAIN::pob-setup-probe', {
    requestId: number
    accountName?: string
  }>

type IpcPobSetupProbeResult =
  Event<'MAIN->CLIENT::pob-setup-probe', {
    requestId: number
    // Client.txt being read right now (null = not found yet; it's found once the game runs)
    clientLog: string | null
    pobDir: string
    // PoB folder in use has runtime\PoBHeadless.exe
    pobOk: boolean
    buildsDir: string
    player: string
    // only when accountName was given
    characters?: Array<{ name: string, league?: string, level?: number, class?: string }>
    charactersError?: string
    // builds of a Path of Building that was installed before (Documents\Path of Building)
    existingPob?: { buildsDir: string, count: number }
  }>

// Deathloom fork: Orbhoarder's own Path of Building (downloaded on first run
// into %LOCALAPPDATA%\Orbhoarder\PathOfBuilding, then kept up to date)
export interface PobInstallState {
  // missing: not downloaded; installing: first download (or finishing a moved copy);
  // checking / updating: looking for / getting a newer version; error: first download failed
  state: 'missing' | 'installing' | 'checking' | 'updating' | 'ready' | 'error'
  dir: string
  version?: string
  // files done / to do, bytes downloaded
  done: number
  total: number
  bytes: number
  message?: string
  error?: string
}

type IpcPobInstallRequest =
  Event<'CLIENT->MAIN::pob-install', {
    // status: just send the state; start: download now / retry; repair: check every file
    op: 'status' | 'start' | 'repair'
  }>

type IpcPobInstallState =
  Event<'MAIN->CLIENT::pob-install-state', PobInstallState>

// Deathloom fork (B3): PoB lite for PoE2 (official PathOfBuilding-PoE2, pinned)
export interface Pob2State {
  // missing: not downloaded yet (downloads on the first Open); installing: first
  // download; updating: moving to a newer pinned release
  state: 'missing' | 'installing' | 'updating' | 'ready' | 'error'
  version?: string
  // the release Orbhoarder installs
  pinned: string
  done: number
  total: number
  message?: string
  error?: string
}

type IpcPob2Request =
  Event<'CLIENT->MAIN::pob2', {
    // status: just send the state; open: open the window (downloads it first if needed);
    // import: open it with a pasted build link (or put a PoB code on the clipboard);
    // importFile: main asks for an in-game Build Planner file (.build / Mobalytics .zip),
    // saves it as a PoB-PoE2 build and opens it (the path never comes from the page);
    // exportFile: main asks for a PoB-PoE2 build and saves it as Build Planner files in
    // PoE2's BuildPlanner folder (Documents\My Games\Path of Exile 2\BuildPlanner);
    // exportBuild: the same for a build from the build list (text = its path relative to the
    // player folder; main checks it is inside that folder), no dialog;
    // repair (22 Dec 2026): check every file and fix damaged or missing ones, like PoE1's Check files
    op: 'status' | 'open' | 'import' | 'importFile' | 'exportFile' | 'exportBuild' | 'repair'
    text?: string
  }>

type IpcPob2State =
  Event<'MAIN->CLIENT::pob2-state', Pob2State>

// Deathloom fork: copy the builds of that earlier PoB install into the player
// folder (main uses the folder it found itself, never a path from the page)
type IpcPobCopyBuildsRequest =
  Event<'CLIENT->MAIN::pob-copy-builds', {
    requestId: number
    // folder picked by the player (default: the earlier PoB install found in Documents)
    source?: string
  }>

type IpcPobCopyBuildsResult =
  Event<'MAIN->CLIENT::pob-copy-builds', {
    requestId: number
    ok: boolean
    error?: string
    copied?: number
    skipped?: number
    target?: string
  }>

// Deathloom fork: build sync from Orbhoarder (runs PoB's src\SyncServer.lua).
// Same sign-in and BuildSync.json as the PoB window.
export interface PobSyncStatus {
  credAvailable: boolean
  signedIn: boolean
  login?: string
  // signed out, but a pasted fine-grained token is saved in PoB
  usingToken: boolean
  // repoPrefix: per-player builds repos ("builds-" = <owner>/builds-<player>); empty or missing = one shared repo
  settings: { owner: string, repo: string, branch: string, root: string, player: string, repoPrefix?: string }
  prefs: { autoSync: boolean, setupAsked: boolean }
  // PoB's build save path (the folder that maps to the repo's poe1 folder)
  buildPath: string
}

export interface PobSyncState {
  // progress text while syncing or signing in, null when idle
  busy: string | null
  status: PobSyncStatus | null
  // why the status couldn't be read (no PoB folder, PoB too old, ...)
  error?: string
  // device flow in progress: enter userCode on verificationUri
  signIn: { userCode: string, verificationUri: string, expiresAt: number } | null
  // last Pull / Push / Sync now (auto = started by Orbhoarder, not a button)
  last: { time: number, title: string, success: boolean, auto: boolean, lines: string[] } | null
  // message from the last sign-in (e.g. account can't see the repo)
  notice?: string
  // Orbhoarder reads builds from another folder than PoB syncs
  mismatch?: string
  // Deathloom fork (Q22): friends' builds the last Pulls changed, newest first
  changes?: PullChange[]
  // Deathloom fork (PoE2 wave 5): PoE2 builds lying loose in PoB-PoE2's build folder
  // (Push uploads only your player folder); undefined outside PoE2 / without a player
  loose?: number
  // Deathloom fork: which sign-in build sharing uses; available = the Discord login service is set up
  login?: { mode: 'github' | 'discord', available: boolean }
}

// Deathloom fork (Q22): a friend's build a Pull changed (old copy kept by main)
export interface PullChange {
  id: string
  // inside the builds folder, '/' separators ("Friend/RF Jugg.xml")
  rel: string
  player: string
  name: string
  kind: 'changed' | 'new'
  time: number
}

type IpcPobSyncRequest =
  Event<'CLIENT->MAIN::pob-sync', {
    op: 'status' | 'signIn' | 'cancelSignIn' | 'signOut' | 'pull' | 'push' | 'syncNow' | 'configure' | 'clearChanges' | 'shareLoose' | 'setLogin'
    // setLogin: sign in with Discord (Orbhoarder login service) or GitHub
    login?: 'github' | 'discord'
    // configure
    player?: string
    autoSync?: boolean
    // '' = shared repo, 'builds-' = per-player repos (needs PoB with per-player support)
    repoPrefix?: string
  }>

type IpcPobSyncState =
  Event<'MAIN->CLIENT::pob-sync-state', PobSyncState>

// Deathloom fork: private build sharing (Discord sign-in). Builds are encrypted on this PC;
// friends see them only after you approve their request. Only this PC's windows may ask.
export interface PrivateSharingState {
  // on: Discord sign-in with the private service and a Path of Building that supports it
  on: boolean
  // why it is off, when it could be on (e.g. "Update Path of Building")
  offReason?: string
  busy?: string
  error?: string
  // keys on this PC: ready / first time (set up) / enter the recovery code / another account's
  keys?: 'ready' | 'new' | 'restore' | 'other'
  // shown until you say you saved it
  recoveryCode?: string
  shareCode?: string
  usage?: { bytes: number, files: number, maxBytes: number, maxFiles: number }
  // your key check: a friend compares it with the one shown on your request
  keyCheck?: string
  // verified: the request's note opened with the key it carries; check: their key check
  incoming: Array<{ id: string, name: string, message: string, created: number, verified: boolean, check: string }>
  approved: Array<{ account: string, name: string, created: number }>
  friends: Array<{ account: string, name: string }>
  outgoing: number
  // your account id as the service knows it (not your Discord ID): for a block request
  account?: string
  // 30 Dec 2026: your Discord display name from the last sign-in, offered as "Post as"
  discordName?: string
}

type IpcPrivateSharingRequest =
  Event<'CLIENT->MAIN::pob-private', {
    op: 'state' | 'setUp' | 'savedCode' | 'restore' | 'request' | 'approve' | 'deny' | 'revoke' | 'leave' | 'newShareCode' | 'startOver' | 'deleteAccount'
    code?: string
    // request: the share code and the name they see you as; approve: the name they see you as
    shareCode?: string
    name?: string
    message?: string
    id?: string
    account?: string
  }>

type IpcPrivateSharingState =
  Event<'MAIN->CLIENT::pob-private-state', PrivateSharingState>

// Deathloom fork: atlas builds as files in the player folders (synced with builds)
export interface AtlasFileBuild {
  player: string
  name: string
  code: string
  at: number
  own: boolean
}
export interface AtlasFilesState {
  // a builds folder is set (else atlas builds stay in this window's storage)
  available: boolean
  own: string
  builds: AtlasFileBuild[]
  // the request this state answers (op results)
  requestId?: number
  error?: string
  // name the save / rename ended up with
  saved?: string
}
type IpcAtlasFilesRequest =
  Event<'CLIENT->MAIN::atlas-files', {
    op: 'list' | 'save' | 'rename' | 'delete'
    requestId?: number
    name?: string
    code?: string
    newName?: string
    overwrite?: boolean
  }>
type IpcAtlasFilesState =
  Event<'MAIN->CLIENT::atlas-files', AtlasFilesState>

// Deathloom fork (Gerhard 4 Dec 2026): GGG's newest Atlas tree export, fetched and
// cached by the app (main/src/pob/GggTrees.ts); layout = renderer atlas-tree.ts AtlasLayout
type IpcGggTreeRequest =
  Event<'CLIENT->MAIN::ggg-tree', {
    requestId: number
    // atlas-art: the atlas export's art sheets (Gerhard 4 Dec 2026, tree views only)
    kind: 'atlas' | 'atlas-art'
  }>
type IpcGggTreeResult =
  Event<'MAIN->CLIENT::ggg-tree', {
    requestId: number
    ok: boolean
    layout?: unknown
    // when this PC last got it from GGG's export (ms)
    fetchedAt?: number
    // atlas-art: data: URLs of the background and group-art sheets
    art?: { background?: string, group?: string }
  }>

// Deathloom fork: notes per build, in the player folder so build sync shares them:
// <player>/Build notes/<build path>.txt (readable text with ## sections)
export interface BuildNotesData {
  // free text (guide, reminders)
  text: string
  // map mods this build can't run: lowercase text found in the mod
  mapMods: string[]
  // loot filter: a FilterBlade link or a filter name
  filter: string
}
// Deathloom fork (Q4): what the map check needs to know about the active build,
// read from its file (PoB's saved stats, no PoB run). Data only, also for friends' builds.
export interface BuildMapProfile {
  mainSkill?: string
  // PoB's saved PlayerStat values (Life, FireResistOverCap, LifeRegenRecovery, …)
  stats: Record<string, number>
  // enabled gems of the main skill group, and of every enabled group
  mainGems: string[]
  gems: string[]
  // equipped item mods about curses or exposure (curse immunity, exposure on hit)
  itemMods: string[]
  // Deathloom fork (W12): for the jewel finders (Forbidden Flame/Flesh need the class)
  className?: string
  ascendancy?: string
  // allocated passive node ids (PoB tree ids, capped)
  treeNodes?: number[]
  // Deathloom fork (backlog #14): the stats' resistance penalty (absent: PoB's default, -60)
  resPenalty?: number
  // 100 ideas #32, #33: the flasks' mods and the enabled gems' level and quality (capped)
  flasks?: Array<{ name: string, mods: string[] }>
  gemLevels?: Array<{ name: string, level?: number, quality?: number }>
  // 100 ideas #46 (PoE2): the charms' base types (Thawing Charm, Stone Charm, …)
  charms?: string[]
}
type IpcBuildNotesRequest =
  Event<'CLIENT->MAIN::build-notes', {
    requestId: number
    op: 'get' | 'save'
    data?: BuildNotesData
  }>
type IpcBuildNotesResult =
  Event<'MAIN->CLIENT::build-notes', {
    requestId: number
    ok: boolean
    error?: string
    // active build (path in the player folder) and whose folder it is
    build?: string
    player?: string
    // your own build: notes can be saved
    own?: boolean
    data?: BuildNotesData
    // the save that went through (other windows reload)
    saved?: boolean
    // Deathloom fork (Q4): the build's stats for build-aware map mod warnings (left out when the file can't be read)
    profile?: BuildMapProfile
  }>

// Deathloom fork: import a PoB code or build link into the player folder
export interface PobImportPreview {
  // suggested file name (no .xml)
  name: string
  className?: string
  ascendancy?: string
  level?: number
  mainSkill?: string
  // sub folders of the player folder ('' = the player folder itself)
  folders: string[]
  // site the code came from, or 'code'
  source: string
}

type IpcPobImportRequest =
  Event<'CLIENT->MAIN::pob-import', {
    requestId: number
    // PoB code or a link (pobb.in, pastebin, poe.ninja, maxroll, ...)
    input: string
    // only decode and return a preview
    preview?: boolean
    name?: string
    folder?: string
    setActive?: boolean
    overwrite?: boolean
  }>

type IpcPobImportResult =
  Event<'MAIN->CLIENT::pob-import', {
    requestId: number
    ok: boolean
    error?: string
    // a build with that name already exists (save again with overwrite)
    exists?: boolean
    preview?: PobImportPreview
    // saved file, relative to the player folder
    saved?: string
  }>

// Deathloom fork: build panel. Lists the player's builds and the active
// build's loadouts; optionally sets the active build (writes active.txt) or
// the loadout first.
type IpcPobBuildsRequest =
  Event<'CLIENT->MAIN::pob-builds', {
    requestId: number
    setActive?: string
    setLoadout?: PobLoadoutChoice
    // Character picked in the build panel dropdown
    setCharacter?: string
    // Use another player's builds ('' = your own)
    setPlayer?: string
  }>

// Deathloom fork: edit the active build's loadouts (Orbhoarder window). The
// headless PoB applies the edits like PoB's own buttons; main writes the file
// (backup in "Build backups" next to the builds folder). spec / skillSet left
// out = the loadout picked in Orbhoarder.
export type PobEditOp =
  | { op: 'renameSet', kind: 'tree' | 'items' | 'skills', id: number, title: string }
  | { op: 'copySet', kind: 'tree' | 'items' | 'skills', id: number, title?: string }
  | { op: 'deleteSet', kind: 'tree' | 'items' | 'skills', id: number }
  | { op: 'newLoadout', spec?: number, itemSet?: number, skillSet?: number, title: string }
  | { op: 'gem', skillSet?: number, group: number, gem: number, enabled?: boolean, level?: number, quality?: number }
  | { op: 'group', skillSet?: number, group: number, enabled: boolean }
  | { op: 'node', spec?: number, id: number, alloc: boolean }

type IpcPobEdit =
  Event<'CLIENT->MAIN::pob-edit', {
    requestId: number
    ops: PobEditOp[]
  }>

type IpcPobEditResult =
  Event<'MAIN->CLIENT::pob-edit', {
    requestId: number
    ok: boolean
    error?: string
    list?: PobBuildList
    build?: PobBuildInfo
    loadouts?: PobLoadouts
  }>

// Deathloom fork: manage builds in your own folder (Orbhoarder window)
type IpcPobManageBuild =
  Event<'CLIENT->MAIN::pob-manage-build', {
    requestId: number
    op: 'rename' | 'move' | 'duplicate' | 'delete'
    path: string
    name?: string
    folder?: string
  }>

type IpcPobManageBuildResult =
  Event<'MAIN->CLIENT::pob-manage-build', {
    requestId: number
    ok: boolean
    error?: string
    // the build's path after the change (null after delete)
    path?: string | null
    list?: PobBuildList
  }>

// Deathloom fork (B2): earlier versions of one of your builds; restore puts one back
type IpcPobBuildVersions =
  Event<'CLIENT->MAIN::pob-build-versions', {
    requestId: number
    path: string
    // a version's `at`
    restore?: number
  }>

type IpcPobBuildVersionsResult =
  Event<'MAIN->CLIENT::pob-build-versions', {
    requestId: number
    ok: boolean
    error?: string
    versions?: Array<{ at: number, size: number }>
    list?: PobBuildList
  }>

type IpcPobBuildsResult =
  Event<'MAIN->CLIENT::pob-builds', {
    requestId: number
    ok: boolean
    error?: string
    list?: PobBuildList
    build?: PobBuildInfo
    loadouts?: PobLoadouts
    // Character the comparison uses right now
    character?: string
    // Cached character list of the account (newest login first)
    characters?: PobCharacterEntry[]
  }>

// Deathloom fork: the played character changed (auto mode). build = the build
// remembered for that character, already written to active.txt
type IpcPobCharacter =
  Event<'MAIN->CLIENT::pob-character', {
    character: string
    build?: string
  }>

// Deathloom fork: gems menu
type IpcPobGemsRequest =
  Event<'CLIENT->MAIN::pob-gems', {
    requestId: number
    refreshGear?: boolean
  }>

type IpcPobGemsResult =
  Event<'MAIN->CLIENT::pob-gems', {
    requestId: number
    ok: boolean
    error?: string
    build?: PobBuildInfo
    groups?: PobSocketGroup[]
    // The character's socket groups (live gear with gems on)
    live?: PobSocketGroup[]
    // Build / character gear with sockets, per slot
    items?: PobSocketedItem[]
    liveItems?: PobSocketedItem[]
    character?: string
    // Why live gems are missing
    liveError?: string
  }>

// Deathloom fork: passive tree tab
type IpcReadGameLogRequest =
  Event<'CLIENT->MAIN::read-game-log', { requestId: number }>

type IpcReadGameLogResult =
  Event<'MAIN->CLIENT::read-game-log', {
    requestId: number
    ok: boolean
    error?: string
    lines?: string[]
  }>

type IpcPobPlanRequest =
  Event<'CLIENT->MAIN::pob-plan', {
    requestId: number
    level: number
    questPoints: number
    // Deathloom fork (27 Nov 2026): the levelling tree you picked (its title);
    // missing / unknown = the first one. Never picked from your level.
    phase?: string
  }>

type IpcPobPlanResult =
  Event<'MAIN->CLIENT::pob-plan', {
    requestId: number
    ok: boolean
    error?: string
    build?: PobBuildInfo
    plan?: PobPlan
  }>

// Deathloom fork (idea 6): read two builds of the player folder for "Compare builds"
// Deathloom fork (16 Nov 2026): timeless jewel explorer (PoB's conquest data)
export interface TimelessJewelInfo {
  name: string
  conquerors: string[]
  by: string
  seedMin: number
  seedMax: number
  seedStep: number
}
export interface TimelessSocket {
  id: number
  keystone?: string
  notables: string[]
  // allocated in the active build
  alloc: boolean
  x: number
  y: number
}
export interface TimelessNode {
  id: number
  type: 'Normal' | 'Notable' | 'Keystone'
  name: string
  // set when the conqueror replaces the passive
  newName?: string
  stats: string[]
  before: string[]
  alloc: boolean
  attribute?: boolean
}
export interface TimelessResult {
  jewel: string
  conqueror: string
  seed: number
  socket: number
  nodes: TimelessNode[]
}

// Deathloom fork (16 Nov 2026): timeless seed search ("Find seeds")
export interface TimelessWant {
  // outcome: legion passive name or added stat line, as in TimelessOptions
  label: string
  // that notable must get it; empty = count the notables in radius that get it
  node?: number
  // with no node: at least this many notables (default 1)
  min?: number
}
export interface TimelessOption {
  label: string
  // how many seeds give it
  seeds: number
}
export interface TimelessOptions {
  jewel: string
  socket: number
  nodes: Array<{ id: number, name: string, alloc: boolean, options: TimelessOption[] }>
  // every outcome in radius and how many notables can get it
  labels: Array<{ label: string, nodes: number }>
}
export interface TimelessSeedHit {
  node: number
  name: string
  label: string
  alloc: boolean
}
export interface TimelessSearch {
  jewel: string
  socket: number
  wants: number
  // seeds that meet every want
  complete: number
  total: number
  seeds: Array<{ seed: number, score: number, met: number, all: boolean, hits: TimelessSeedHit[] }>
}

type IpcPobTimelessRequest =
  Event<'CLIENT->MAIN::pob-timeless', {
    requestId: number
    sockets?: boolean
    jewel?: string
    conqueror?: string
    seed?: number
    socket?: number
    find?: 'options' | 'search'
    wants?: TimelessWant[]
  }>

type IpcPobTimelessResult =
  Event<'MAIN->CLIENT::pob-timeless', {
    requestId: number
    ok: boolean
    error?: string
    jewels?: TimelessJewelInfo[]
    sockets?: TimelessSocket[]
    result?: TimelessResult
    options?: TimelessOptions
    search?: TimelessSearch
    // Deathloom fork (S6): false when the running PoB can't search seeds (hide Find seeds)
    canFind?: boolean
  }>

// Deathloom fork (P3, 3 Dec 2026): PoE2 rune / soul core planner. One gear slot of the
// build: what each socketed augment is worth (that socket emptied: the compare is
// negative), and with socket + names what each named augment would do in that socket.
export interface PobRuneCompare {
  header: string
  summary: PobImpactCompare['summary']
}
export interface PobRunesReply {
  slot: string
  sockets: number
  runes: string[]
  current: PobRuneCompare[]
  options: Array<PobRuneCompare & { name: string }>
}

type IpcPobRunesRequest =
  Event<'CLIENT->MAIN::pob-runes', {
    requestId: number
    slot: string
    socket?: number
    names?: string[]
  }>

type IpcPobRunesResult =
  Event<'MAIN->CLIENT::pob-runes', {
    requestId: number
    ok: boolean
    error?: string
    result?: PobRunesReply
  }>

// Deathloom fork (#35, 12 Dec 2026): PoE2 best support gems. Path of Building tries each
// support gem that fits a skill group (the main one by default) for one calculation and
// returns the ones that raise the skill's DPS (minion DPS for minion builds), best first.
export interface PobSupportOption {
  name: string
  lineage?: boolean
  // already socketed in another group (a character can use one copy of each support)
  usedElsewhere?: boolean
  old: number
  new: number
  pct?: number
  summary: PobImpactCompare['summary']
}
export interface PobSupportsReply {
  group: number
  skill?: string
  stat: 'CombinedDPS' | 'MinionDPS'
  base: number
  tried: number
  options: PobSupportOption[]
}

type IpcPobSupportsRequest =
  Event<'CLIENT->MAIN::pob-supports', {
    requestId: number
    group?: number
  }>

type IpcPobSupportsResult =
  Event<'MAIN->CLIENT::pob-supports', {
    requestId: number
    ok: boolean
    error?: string
    result?: PobSupportsReply
  }>

// Deathloom fork (16 Nov 2026): crafting simulator (mod pool from PoB's data)
export interface CraftBase {
  name: string
  type: string
  subType?: string
  level: number
  influences: boolean
}
export interface CraftMod {
  id: string
  type: 'Prefix' | 'Suffix'
  affix: string
  group: string
  level: number
  weight: number
  text: string[]
  tags: string[]
}
export interface CraftEssence {
  name: string
  tier: number
  modId: string
  type: 'Prefix' | 'Suffix'
  group: string
  text: string[]
  // PoE2: Perfect essences go on a rare and remove a random mod first
  perfect?: boolean
}
export interface CraftPool {
  base: string
  type: string
  ilvl: number
  influences: string[]
  maxAffixes: number
  mods: CraftMod[]
  essences: CraftEssence[]
  // PoE2 (13 Dec 2026): the desecrated mods an Abyssal bone can add, and which bone
  game?: 'poe2'
  desecrated?: CraftMod[]
  bone?: string
}

type IpcPobCraftRequest =
  Event<'CLIENT->MAIN::pob-craft', {
    requestId: number
    // no base: the list of bases
    base?: string
    ilvl?: number
    influences?: string[]
  }>

type IpcPobCraftResult =
  Event<'MAIN->CLIENT::pob-craft', {
    requestId: number
    ok: boolean
    error?: string
    bases?: CraftBase[]
    pool?: CraftPool
  }>

type IpcPobCompareRequest =
  Event<'CLIENT->MAIN::pob-compare', {
    requestId: number
    // paths relative to the player folder (from pob-builds), or "@Player|path" (B3)
    a: string
    b: string
    // Deathloom fork: compare loadouts (sets) instead of the active ones
    selA?: PobSetSelection
    selB?: PobSetSelection
  }>

// Deathloom fork (B3): other players' builds on this PC, for Compare; a compare
// path "@Player|rel" points into that player's folder
type IpcPobFriendBuilds =
  Event<'CLIENT->MAIN::pob-friend-builds', {
    requestId: number
  }>

type IpcPobFriendBuildsResult =
  Event<'MAIN->CLIENT::pob-friend-builds', {
    requestId: number
    ok: boolean
    error?: string
    friends?: Array<{ player: string, builds: string[] }>
  }>

// Deathloom fork (Q22): a friend's build before and after the Pull that changed it
type IpcPobPullDiffRequest =
  Event<'CLIENT->MAIN::pob-pull-diff', {
    requestId: number
    id: string
  }>

type IpcPobPullDiffResult =
  Event<'MAIN->CLIENT::pob-pull-diff', {
    requestId: number
    ok: boolean
    error?: string
    change?: PullChange
    // missing for a build that is new with this Pull
    before?: PobBuildSummary
    after?: PobBuildSummary
  }>

type IpcPobCompareResult =
  Event<'MAIN->CLIENT::pob-compare', {
    requestId: number
    ok: boolean
    error?: string
    a?: PobBuildSummary
    b?: PobBuildSummary
  }>

type IpcPobTreeMapRequest =
  Event<'CLIENT->MAIN::pob-tree-map', {
    requestId: number
    refreshGear?: boolean
    // tree version the window already has the layout for
    haveVersion?: string
  }>

type IpcPobTreeMapResult =
  Event<'MAIN->CLIENT::pob-tree-map', {
    requestId: number
    ok: boolean
    error?: string
    build?: PobBuildInfo
    version?: string
    // Deathloom fork (4 Dec 2026): who laid the tree out: GGG's tree export or PoB
    source?: 'ggg' | 'pob'
    layout?: PobTreeMapLayout
    art?: PobTreeArt
    alloc?: PobTreeAlloc
    live?: PobTreeAlloc
    character?: string
    liveError?: string
  }>

type IpcPobTreeRequest =
  Event<'CLIENT->MAIN::pob-tree', {
    requestId: number
    refreshGear?: boolean
  }>

type IpcPobTreeResult =
  Event<'MAIN->CLIENT::pob-tree', {
    requestId: number
    ok: boolean
    error?: string
    build?: PobBuildInfo
    tree?: PobTreeSummary
    // The character's tree (live gear with "tree, level and gems" on)
    live?: PobTreeSummary
    character?: string
    liveError?: string
  }>

// Deathloom fork (Q6): price alerts (ipc/price-alerts.ts). Only 'list' and 'ack' are allowed
// from a phone (request-guard.ts); adding and removing happen on the PC.
type IpcPriceAlertsRequest =
  Event<'CLIENT->MAIN::price-alerts', {
    op: 'list' | 'add' | 'remove' | 'clear-fired' | 'settings' | 'ack' | 'snooze'
    rule?: PriceAlertInput
    id?: string
    // snooze: 60 or 1440 (minutes), 0 to wake it
    minutes?: number
    // ack: a phone got these fired alerts (so the PC needn't notify)
    ids?: string[]
    pcAlways?: boolean
  }>

// the alerts and recently fired ones; sent to every window (and a paired phone) when they change
type IpcPriceAlertsState =
  Event<'MAIN->CLIENT::price-alerts', PriceAlertState & {
    // why an 'add' was refused
    error?: string
  }>

// alerts that just fired (after a poe.ninja price refresh)
type IpcPriceAlertFired =
  Event<'MAIN->CLIENT::price-alert-fired', { fired: PriceAlertFired[] }>

interface Event<TName extends string, TPayload = undefined> {
  name: TName
  payload: TPayload
}

// Deathloom fork (Q26): crash and slowness watch (main/src/HealthWatch.ts). Local only.
// 'sample' carries a trade site time measured by the price check window.
type IpcHealthRequest =
  Event<'CLIENT->MAIN::health', {
    op: 'sample' | 'report' | 'settings' | 'clear'
    sample?: { k: HealthKind, ms: number, ok: boolean, what?: string }
    warn?: boolean
  }>

type IpcHealthReport =
  Event<'MAIN->CLIENT::health', {
    warn: boolean
    summary: HealthKindSummary[]
    hints: HealthHint[]
    recent: HealthSample[]
    // 22 Dec ideas #42: memory of all Orbhoarder processes this run (null before the first sample)
    memory?: MemReport | null
    // 1 Jan 2027 (idea G3): CPU use of all Orbhoarder processes, as a share of the whole PC
    cpu?: CpuReport | null
  }>

// a crash / PoB timeout / very slow answer just happened (shown over the game)
type IpcHealthWarning =
  Event<'MAIN->CLIENT::health-warning', { k: HealthKind, text: string, fix: string }>

// Deathloom fork (problem dot, 4 Dec 2026): what is wrong right now (main/src/problems.ts)
export type ProblemKey = 'prices' | 'scan' | 'pob' | 'errors' | 'game' | 'hotkeys'
export interface Problem {
  key: ProblemKey
  // only about this game (shown only while it is played); none: both
  game?: 'poe1' | 'poe2'
  // when it started (ms)
  at: number
  // error: lights the dot red (needs fixing); warn: amber (works, but not fully)
  level: 'error' | 'warn'
  text: string
  // what to do about it
  fix?: string
  // hotkeys: the keys another program holds (Settings marks them)
  keys?: string[]
}

type IpcProblemsRequest =
  Event<'CLIENT->MAIN::problems', {
    // status: just send the list; seen: the errors were looked at, clear them
    op: 'status' | 'seen'
  }>

type IpcProblems =
  Event<'MAIN->CLIENT::problems', { list: Problem[] }>
