// Deathloom fork (backlog #50, 11 Dec 2026): a short sound per alert type (trade
// whisper, price alert, map warning, PoB problem), picked or muted in Settings →
// Callouts. Orbhoarder's own sounds, made on the fly with Web Audio (no sound
// files). Pure tables here; playAlertSound needs a browser.

export type AlertSound = 'none' | 'chime' | 'bell' | 'coin' | 'knock'

export const ALERT_SOUNDS: Array<{ id: AlertSound, label: string }> = [
  { id: 'none', label: 'No sound' },
  { id: 'chime', label: 'Chime (two notes up)' },
  { id: 'bell', label: 'Bell' },
  { id: 'coin', label: 'Coin' },
  { id: 'knock', label: 'Low knock' }
]

export interface Tone { freq: number, at: number, dur: number, wave: 'sine' | 'triangle' | 'square', gain: number }

export const SOUND_TONES: Record<Exclude<AlertSound, 'none'>, Tone[]> = {
  chime: [
    { freq: 784, at: 0, dur: 0.22, wave: 'sine', gain: 0.6 },
    { freq: 1175, at: 0.12, dur: 0.32, wave: 'sine', gain: 0.5 }
  ],
  bell: [
    { freq: 880, at: 0, dur: 0.9, wave: 'sine', gain: 0.5 },
    { freq: 1760, at: 0, dur: 0.5, wave: 'sine', gain: 0.18 },
    { freq: 2640, at: 0, dur: 0.25, wave: 'sine', gain: 0.08 }
  ],
  coin: [
    { freq: 1319, at: 0, dur: 0.08, wave: 'triangle', gain: 0.5 },
    { freq: 1976, at: 0.07, dur: 0.28, wave: 'triangle', gain: 0.45 }
  ],
  knock: [
    { freq: 140, at: 0, dur: 0.14, wave: 'sine', gain: 0.9 },
    { freq: 120, at: 0.17, dur: 0.16, wave: 'sine', gain: 0.8 }
  ]
}

export function readAlertSound (v: unknown): AlertSound {
  return ALERT_SOUNDS.some(s => s.id === v) ? v as AlertSound : 'none'
}

// whole length in seconds (for tests and to free the audio graph)
export function soundLength (id: AlertSound): number {
  if (id === 'none') return 0
  return Math.max(...SOUND_TONES[id].map(t => t.at + t.dur))
}

let ctx: AudioContext | null = null

export function playAlertSound (id: AlertSound, volume: number): boolean {
  if (id === 'none' || volume <= 0 || typeof window === 'undefined' || typeof AudioContext === 'undefined') return false
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const now = ctx.currentTime + 0.01
    for (const t of SOUND_TONES[id]) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = t.wave
      osc.frequency.value = t.freq
      // quick attack, smooth fade: no clicks
      g.gain.setValueAtTime(0.0001, now + t.at)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, t.gain * volume * 0.5), now + t.at + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, now + t.at + t.dur)
      osc.connect(g).connect(ctx.destination)
      osc.start(now + t.at)
      osc.stop(now + t.at + t.dur + 0.02)
    }
    return true
  } catch {
    return false
  }
}
