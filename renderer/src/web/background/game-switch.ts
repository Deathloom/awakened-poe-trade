// Deathloom fork (wave 6): automatic PoE1 / PoE2 switch, overlay window side.
// Main says which game's window it found (window title only); in Automatic mode
// the settings switch here (league per game, window title), get saved and
// pushed back to main, which restarts the log watcher, game config reader and
// loot filter for that game. Without the live overlay library main relaunches.
import { shallowRef } from 'vue'
import { Host } from './IPC'
import { AppConfig, saveConfig, pushHostConfig } from '@/web/Config'
import { applyGameSwitch, trayGameSwitch, type Game } from '@ipc/game'

export const lastGameSwitch = shallowRef<{ game: Game, live: boolean, at: number } | null>(null)

export function initGameSwitch () {
  Host.onEvent('MAIN->CLIENT::game-detected', ({ game, live }) => {
    const cfg = AppConfig()
    if (cfg.gameMode !== 'auto') return
    const changed = applyGameSwitch(cfg, game)
    // review 12 Dec 2026: saved even while Settings is open, and main is told again
    // when it asks (another window may have pushed the old game)
    saveConfig({ force: true })
    pushHostConfig()
    if (changed) lastGameSwitch.value = { game, live, at: Date.now() }
  })
  // 30 Dec 2026 (idea H4): the tray's "Switch to Path of Exile 2" pins that game, as picking it
  // in Settings → General does (Automatic there undoes it)
  Host.onEvent('MAIN->CLIENT::widget-action', ({ target }) => {
    const to = trayGameSwitch(target)
    if (!to) return
    const cfg = AppConfig()
    cfg.gameMode = to
    const changed = applyGameSwitch(cfg, to)
    saveConfig({ force: true })
    pushHostConfig()
    if (changed) lastGameSwitch.value = { game: to, live: true, at: Date.now() }
  })
}

