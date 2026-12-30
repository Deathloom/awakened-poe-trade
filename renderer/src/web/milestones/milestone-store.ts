// Deathloom fork (30 Dec 2026, milestones): the check that records new milestones (every 10
// minutes on the shared background clock, desktop window only) and Auto mode. Nothing is sent
// unless Settings → Milestones and Discord has sharing on; in Ask mode nothing is sent until
// you press Post. Saved state and sending: milestone-state.ts.
import { Host } from '@/web/background/IPC'
import { AppConfig } from '@/web/Config'
import { useLeagues } from '@/web/background/Leagues'
import { onPriceTick } from '@/web/background/price-tick'
import { loadPaceStore } from '@/web/companion/pace-log'
import { loadFarmRuns } from '@/web/market-history/market-tools'
import { loadBattles } from '@/web/cheats/conquerors-battles'
import { milestonesNow, recordEarned, tagRuns, waitingToPost, type MilestoneStore } from './milestones'
import { milestoneStore, saveMilestones, postMilestone } from './milestone-state'

export { milestoneStore, saveMilestones, postMilestone, dismissMilestone, removeMyPosts, shareDrop } from './milestone-state'

// record what is earned now for the game and league you play (no network)
export function checkMilestones (now = Date.now()): MilestoneStore {
  const game = AppConfig().game
  const league = useLeagues().selectedId.value ?? ''
  const runs = loadPaceStore().runs
  const runTags = tagRuns(milestoneStore.value.runTags, runs, game, league, now)
  const found = milestonesNow({
    game,
    league,
    now,
    runs,
    runTags,
    farmRuns: loadFarmRuns(),
    battles: game === 'poe2' ? loadBattles().battles : [],
    version: Host.version.value
  })
  const base = runTags === milestoneStore.value.runTags ? milestoneStore.value : { ...milestoneStore.value, runTags }
  const next = recordEarned(base, found, game, league, now)
  if (next !== milestoneStore.value) saveMilestones(next)
  return next
}

let started = false
// desktop window only (DesktopApp): records new milestones, posts them in Auto mode
export function startMilestoneWatch () {
  if (started) return
  started = true
  onPriceTick(10 * 60 * 1000, () => autoTick())
}

async function autoTick () {
  const s = checkMilestones()
  if (!s.settings.share || s.settings.mode !== 'auto') return
  // at most 2 a tick; the service allows 5 a day
  for (const m of waitingToPost(s).slice(0, 2)) {
    const r = await postMilestone(m, false)
    if (!r.ok) break
  }
}
