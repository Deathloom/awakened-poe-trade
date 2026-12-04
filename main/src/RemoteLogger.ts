import type { ServerEvents } from './server'
import type { LogFile } from './log-file'

// Deathloom fork: the history is kept for new windows and problem reports; cap it
const MAX_HISTORY = 200_000

export class Logger {
  history = ''
  // Deathloom fork (error log): everything but debug lines also goes to a capped file
  file?: LogFile
  // Deathloom fork (problem dot): sees every line (error lines light the dot)
  onLine?: (message: string) => void

  constructor (
    private server: ServerEvents
  ) {}

  write (message: string) {
    try { this.onLine?.(message) } catch {}
    if (this.file && !message.startsWith('debug ')) {
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      this.file.append(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${message}`)
    }
    message = `[${new Date().toLocaleTimeString()}] ${message}\n`
    this.history += message
    if (this.history.length > MAX_HISTORY) {
      const cut = this.history.indexOf('\n', this.history.length - MAX_HISTORY * 0.75)
      this.history = this.history.slice(cut + 1)
    }
    this.server.sendEventTo('broadcast', {
      name: 'MAIN->CLIENT::log-entry',
      payload: { message }
    })
  }
}
