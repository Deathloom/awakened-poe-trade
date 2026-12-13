// Deathloom fork: where this PC keeps the private-sharing keys. Only with Windows' own
// encryption (Electron safeStorage = DPAPI, tied to this Windows user); without it nothing
// is saved and private sharing asks for the recovery code each start.
import * as fs from 'fs'
import * as path from 'path'
import { app, safeStorage } from 'electron'
import { validKeys, type KeyStore, type StoredVault } from './private-vault'

const FILE = 'private-sharing.bin'

export function privateKeyStore (): KeyStore {
  const file = path.join(app.getPath('userData'), 'apt-data', FILE)
  let memory: StoredVault | null = null
  let loaded = false
  return {
    load () {
      if (loaded) return memory && structuredClone(memory)
      loaded = true
      try {
        if (!safeStorage.isEncryptionAvailable()) return null
        const v = JSON.parse(safeStorage.decryptString(fs.readFileSync(file)))
        if (typeof v?.account === 'string' && validKeys(v.keys) && typeof v.backupKey === 'string') memory = v
      } catch {}
      return memory && structuredClone(memory)
    },
    save (v) {
      memory = v && structuredClone(v)
      loaded = true
      try {
        if (!v) {
          fs.rmSync(file, { force: true })
          return
        }
        if (!safeStorage.isEncryptionAvailable()) return // kept in memory only
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, safeStorage.encryptString(JSON.stringify(v)), { mode: 0o600 })
      } catch {}
    }
  }
}
