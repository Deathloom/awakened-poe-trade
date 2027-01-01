// Deathloom fork: private build sharing, the player's side (no Electron; tested in
// tests/private-vault.test.mjs against the real login service code).
//
// Talks to the login service's /v2 API with the sign-in that Path of Building's sync holds
// (the local gateway passes it on). Keeps the player's keys, encrypts and decrypts files, and
// does the access requests: ask with a share code, approve, deny, take access away.
import {
  type VaultKeys, type FileMeta, newKeys, validKeys, rotateVaultKey, objectId, gitBlobSha,
  encryptFile, decryptFile, encryptMeta, decryptMeta, encryptForSelf, decryptForSelf,
  sealGrant, openGrant, sealNote, openNote, newRecoveryCode, normaliseRecoveryCode, recoveryKey,
  backupKeys, restoreKeys, keyHash, keyCheck
} from './vault-crypto'
import * as crypto from 'crypto'

// What this PC keeps (encrypted with the Windows user's key, see private-key-store.ts)
export interface StoredVault {
  account: string
  keys: VaultKeys
  // the key the recovery code stands for (base64), to refresh the backup after a key change
  backupKey: string
  // shown until the player says they saved it
  recoveryCode?: string
}

export interface KeyStore {
  load: () => StoredVault | null
  save: (v: StoredVault | null) => void
}

export class VaultError extends Error {
  constructor (public status: number, message: string) { super(message) }
}

export interface VaultFile { owner: string, id: string, rev: number, kv: number, meta: FileMeta }
export interface Friend { account: string, name: string, kv: number, keys: Record<string, string> }
// verified: the note opened with the key this request carries (else the service changed it)
export interface IncomingRequest { id: string, account: string, publicKey: string, name: string, message: string, created: number, verified: boolean, check: string }
export interface Approved { account: string, name: string, created: number }

const NAME = /^[\p{L}\p{N} _.'-]{1,32}$/u

export function cleanName (name: unknown): string | null {
  if (typeof name !== 'string') return null
  const n = name.trim().replace(/\s+/g, ' ')
  return NAME.test(n) ? n : null
}

export class PrivateVault {
  private token: string | null = null
  private tokenAt = 0
  private meCache: any = null
  private friendCache: { at: number, list: Friend[] } | null = null

  constructor (
    private base: string,
    private store: KeyStore,
    private http: typeof fetch = fetch,
    private now: () => number = Date.now
  ) {
    this.base = base.replace(/\/+$/, '')
  }

  // ---- sign-in (held by Path of Building; the gateway passes it on) -----------
  setToken (token: string) {
    if (token !== this.token) {
      this.meCache = null
      this.friendCache = null
    }
    this.token = token
    this.tokenAt = this.now()
  }

  // a token seen in the last 7 hours (they last 8)
  hasFreshToken (): boolean {
    return Boolean(this.token) && this.now() - this.tokenAt < 7 * 3600_000
  }

  forget () {
    this.token = null
    this.meCache = null
    this.friendCache = null
  }

  async call (method: string, path: string, opts: { json?: unknown, body?: Uint8Array, headers?: Record<string, string> } = {}): Promise<Response> {
    if (!this.token) throw new VaultError(401, 'Sign in to build sharing first')
    const headers: Record<string, string> = { Authorization: 'Bearer ' + this.token, ...opts.headers }
    let body: BodyInit | undefined
    if (opts.json !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(opts.json)
    } else if (opts.body) {
      headers['Content-Type'] = 'application/octet-stream'
      body = opts.body as unknown as BodyInit
    }
    const res = await this.http(this.base + '/v2' + path, { method, headers, body })
    if (!res.ok) {
      const j = await res.json().catch(() => null) as { message?: string } | null
      if (res.status === 401) this.forget()
      throw new VaultError(res.status, j?.message ?? `Login service HTTP ${res.status}`)
    }
    return res
  }

  private async getJson (path: string) { return await (await this.call('GET', path)).json() as any }

  async me (fresh = false) {
    if (!this.meCache || fresh) this.meCache = await this.getJson('/me')
    return this.meCache as { account: string, shareCode: string, publicKey: string | null, keyVersion: number, hasBackup: boolean, usage: { bytes: number, files: number }, limits: { fileBytes: number, accountBytes: number, files: number } }
  }

  // ---- keys ------------------------------------------------------------------
  // 'ready': keys here and on the server match. 'new': first time, call setUp().
  // 'restore': this account has keys elsewhere, call restore(code). 'other': this PC holds
  // keys of another account (signed in with a different Discord account).
  async keyState (): Promise<'ready' | 'new' | 'restore' | 'other'> {
    const me = await this.me()
    const local = this.store.load()
    if (local && local.account !== me.account) return 'other'
    if (local && me.publicKey === local.keys.publicKey) return 'ready'
    if (!me.publicKey) return local ? 'ready' : 'new'
    return 'restore'
  }

  async keys (): Promise<StoredVault> {
    const state = await this.keyState()
    const local = this.store.load()
    if (state === 'ready' && local) {
      const me = await this.me()
      if (!me.publicKey) await this.publish(local) // made here, never sent (e.g. offline)
      return local
    }
    if (state === 'new') throw new VaultError(409, 'Private sharing is not set up yet: open Orbhoarder → Build sharing')
    if (state === 'other') throw new VaultError(409, 'This PC holds the keys of another Discord account: sign in with that one, or set up again in Orbhoarder → Build sharing')
    throw new VaultError(409, 'Enter your recovery code in Orbhoarder → Build sharing to use your builds on this PC')
  }

  // First time: new keys and a recovery code (shown to the player until they confirm)
  async setUp (): Promise<string> {
    const me = await this.me(true)
    if (me.publicKey) throw new VaultError(409, 'This account already has keys: use your recovery code')
    const code = newRecoveryCode()
    const v: StoredVault = {
      account: me.account,
      keys: newKeys(),
      backupKey: recoveryKey(code, me.account).toString('base64'),
      recoveryCode: code
    }
    this.store.save(v)
    await this.publish(v)
    return code
  }

  // Start over on this account: new keys; files encrypted with the old ones can't be read
  // any more, so they are deleted, and friends' approvals end
  async startOver (): Promise<string> {
    const me = await this.me(true)
    const own = await this.call('GET', '/vault/me').then(async r => await r.json() as any)
    for (const f of own.files) await this.call('DELETE', `/vault/me/${f.id}?rev=${f.rev}`)
    for (const g of (await this.getJson('/grants')).given) await this.call('DELETE', '/grants/' + g.account)
    const code = newRecoveryCode()
    const v: StoredVault = { account: me.account, keys: newKeys(), backupKey: recoveryKey(code, me.account).toString('base64'), recoveryCode: code }
    this.store.save(v)
    await this.publish(v)
    return code
  }

  async restore (code: string): Promise<void> {
    const me = await this.me(true)
    if (!normaliseRecoveryCode(code)) throw new VaultError(400, 'That recovery code is not complete (8 groups of 4)')
    const res = await this.getJson('/me/backup')
    const key = recoveryKey(code, me.account)
    const keys = restoreKeys(key, me.account, Buffer.from(res.backup, 'base64url'))
    if (keys.publicKey !== me.publicKey) throw new VaultError(409, 'That backup is out of date')
    this.store.save({ account: me.account, keys, backupKey: key.toString('base64') })
  }

  recoveryCodeToShow (): string | null {
    return this.store.load()?.recoveryCode ?? null
  }

  recoveryCodeSaved () {
    const v = this.store.load()
    if (v?.recoveryCode) this.store.save({ ...v, recoveryCode: undefined })
  }

  private async publish (v: StoredVault) {
    const backup = backupKeys(Buffer.from(v.backupKey, 'base64'), v.account, v.keys)
    this.meCache = await (await this.call('PUT', '/me/key', { json: { publicKey: v.keys.publicKey, keyVersion: v.keys.keyVersion, backup: backup.toString('base64url') } })).json()
  }

  // ---- files -----------------------------------------------------------------
  async listOwn (): Promise<VaultFile[]> {
    const v = await this.keys()
    return this.decodeList(await this.getJson('/vault/me'), v.account, v.keys.vaultKeys)
  }

  async friends (): Promise<Friend[]> {
    if (this.friendCache && this.now() - this.friendCache.at < 60_000) return this.friendCache.list
    const v = await this.keys()
    const list: Friend[] = []
    for (const g of (await this.getJson('/grants')).received) {
      try {
        const gift = openGrant(v.keys, g.account, v.account, Buffer.from(g.wrapped, 'base64url'))
        list.push({ account: g.account, name: cleanName(gift.name) ?? 'Friend', kv: gift.kv, keys: { [gift.kv]: gift.k } })
      } catch {
        // sealed to an older key of ours: they need to approve again
      }
    }
    this.friendCache = { at: this.now(), list }
    return list
  }

  async listFriend (f: Friend): Promise<VaultFile[]> {
    try {
      return this.decodeList(await this.getJson('/vault/' + f.account), f.account, f.keys)
    } catch (e) {
      if (e instanceof VaultError && e.status === 403) return [] // access taken away meanwhile
      throw e
    }
  }

  private decodeList (res: any, owner: string, keys: Record<string, string>): VaultFile[] {
    const out: VaultFile[] = []
    for (const f of res.files ?? []) {
      try {
        out.push({ owner, id: f.id, rev: f.rev, kv: f.keyVersion, meta: decryptMeta(keys, f.keyVersion, owner, f.id, Buffer.from(f.meta, 'base64url')) })
      } catch {
        // a key we don't have (being re-encrypted after a change): skip for now
      }
    }
    return out
  }

  async read (file: VaultFile, keys: Record<string, string>): Promise<Buffer> {
    const data = new Uint8Array(await (await this.call('GET', `/vault/${file.owner}/${file.id}`)).arrayBuffer())
    const plain = decryptFile(keys, file.kv, file.owner, file.id, data)
    if (gitBlobSha(plain) !== file.meta.sha) throw new VaultError(502, 'A shared file did not match its details')
    return plain
  }

  async ownKeys (): Promise<Record<string, string>> {
    return (await this.keys()).keys.vaultKeys
  }

  async write (root: string, path: string, plain: Uint8Array, ifRev: number): Promise<VaultFile> {
    const v = await this.keys()
    const id = objectId(v.keys, root, path)
    const kv = v.keys.keyVersion
    const sha = gitBlobSha(plain)
    const meta = encryptMeta(v.keys.vaultKeys, kv, v.account, id, { root, path, sha, size: plain.length })
    const data = encryptFile(v.keys.vaultKeys, kv, v.account, id, plain)
    const res = await (await this.call('PUT', '/vault/me/' + id, {
      body: data,
      headers: { 'X-Orb-Meta': meta.toString('base64url'), 'X-Orb-Key-Version': String(kv), 'X-Orb-If-Rev': String(ifRev) }
    })).json() as { rev: number }
    return { owner: v.account, id, rev: res.rev, kv, meta: { root, path, sha, size: plain.length } }
  }

  async remove (id: string, rev: number) {
    await this.call('DELETE', `/vault/me/${id}?rev=${rev}`)
  }

  // ---- settings sync (1 Jan 2027, idea H7) -------------------------------------
  // One file, encrypted with a key made from idKey, which never leaves your own keys (friends
  // get vault keys only). So friends you share builds with skip it like any file they can't
  // open, and the build list skips it too. A recovery code brings it back on a new PC.
  private settingsKeys (v: StoredVault, kv: number): Record<string, string> {
    const k = crypto.createHash('sha256').update('orb-settings-v1:').update(Buffer.from(v.keys.idKey, 'base64')).digest('base64')
    return { [kv]: k }
  }

  private async settingsEntry (v: StoredVault) {
    const id = objectId(v.keys, '.orbhoarder', 'settings.json')
    const list = await this.getJson('/vault/me')
    const f = (list.files ?? []).find((x: any) => x.id === id)
    return { id, file: f ? { rev: Number(f.rev), kv: Number(f.keyVersion) } : null }
  }

  async saveSettings (plain: Uint8Array): Promise<void> {
    const v = await this.keys()
    const { id, file } = await this.settingsEntry(v)
    const kv = v.keys.keyVersion
    const keys = this.settingsKeys(v, kv)
    const meta = encryptMeta(keys, kv, v.account, id, { root: '.orbhoarder', path: 'settings.json', sha: gitBlobSha(plain), size: plain.length })
    const data = encryptFile(keys, kv, v.account, id, plain)
    await this.call('PUT', '/vault/me/' + id, {
      body: data,
      headers: { 'X-Orb-Meta': meta.toString('base64url'), 'X-Orb-Key-Version': String(kv), 'X-Orb-If-Rev': String(file?.rev ?? 0) }
    })
  }

  async loadSettings (): Promise<Buffer | null> {
    const v = await this.keys()
    const { id, file } = await this.settingsEntry(v)
    if (!file) return null
    const data = new Uint8Array(await (await this.call('GET', `/vault/${v.account}/${id}`)).arrayBuffer())
    return decryptFile(this.settingsKeys(v, file.kv), file.kv, v.account, id, data, 1024 * 1024)
  }

  async removeSettings (): Promise<void> {
    const v = await this.keys()
    const { id, file } = await this.settingsEntry(v)
    if (file) await this.remove(id, file.rev)
  }

  // ---- access requests -------------------------------------------------------
  async requestAccess (shareCode: string, myName: string, message = ''): Promise<{ ok: true }> {
    const name = cleanName(myName)
    if (!name) throw new VaultError(400, 'Pick a name to show them (letters, numbers, spaces; up to 32)')
    const v = await this.keys()
    const owner = await this.getJson('/share/' + encodeURIComponent(shareCode.trim()))
    const note = sealNote(owner.publicKey, owner.account, v.account, v.keys.publicKey, { name, message: message.slice(0, 300) })
    await this.call('POST', '/requests', { json: { shareCode, publicKey: v.keys.publicKey, note: note.toString('base64url') } })
    return { ok: true }
  }

  async requests (): Promise<{ incoming: IncomingRequest[], outgoing: number }> {
    const v = await this.keys()
    const r = await this.getJson('/requests')
    const incoming: IncomingRequest[] = []
    for (const q of r.incoming) {
      let note = { name: '', message: '' }
      let verified = false
      try {
        if (q.note) { note = openNote(v.keys, v.account, q.account, q.publicKey, Buffer.from(q.note, 'base64url')); verified = true }
      } catch {}
      let check = ''
      try { check = keyCheck(q.publicKey) } catch {}
      incoming.push({ id: q.id, account: q.account, publicKey: q.publicKey, name: verified ? (cleanName(note.name) ?? 'Someone') : 'Unchecked request', message: verified ? note.message : '', created: q.created, verified, check })
    }
    return { incoming, outgoing: r.outgoing.length }
  }

  // myName: the name they will see you as
  async approve (req: IncomingRequest, myName: string) {
    const name = cleanName(myName)
    if (!name) throw new VaultError(400, 'Pick a name to show them (letters, numbers, spaces; up to 32)')
    if (!req.verified) throw new VaultError(409, 'This request can\'t be checked. Deny it and ask them to send it again.')
    const v = await this.keys()
    const kv = v.keys.keyVersion
    const wrapped = sealGrant(req.publicKey, v.account, req.account, { k: v.keys.vaultKeys[kv], kv, name })
    // the key approved is kept (encrypted, for this PC only), so a later key change is sealed
    // only to that same key and never to one the service swapped in
    const label = encryptForSelf(v.keys, JSON.stringify({ name: req.name, me: name, key: keyHash(req.publicKey) }))
    await this.call('PUT', '/grants/' + req.account, { json: { wrapped: wrapped.toString('base64url'), keyVersion: kv, label: label.toString('base64url') } })
  }

  async deny (requestId: string) {
    await this.call('DELETE', '/requests/' + requestId)
  }

  async approved (): Promise<Approved[]> {
    const v = await this.keys()
    const out: Approved[] = []
    for (const g of (await this.getJson('/grants')).given) {
      let name = 'Someone'
      try { name = cleanName(JSON.parse(decryptForSelf(v.keys, Buffer.from(g.label, 'base64url'))).name) ?? name } catch {}
      out.push({ account: g.account, name, created: g.created })
    }
    return out
  }

  // Take someone's access away, then change the key so nothing they kept opens newer files
  async revoke (account: string, onProgress?: (text: string) => void) {
    await this.call('DELETE', '/grants/' + account)
    await this.rotate(onProgress)
  }

  // Stop seeing someone's builds
  async leave (owner: string) {
    await this.call('DELETE', '/grants/' + owner)
    this.friendCache = null
  }

  private async rotate (onProgress?: (text: string) => void) {
    const old = await this.keys()
    const next: StoredVault = { ...old, keys: rotateVaultKey(old.keys) }
    // the new key is kept (and backed up) before anything is encrypted with it
    this.store.save(next)
    await this.publish(next)
    const files = this.decodeList(await this.getJson('/vault/me'), old.account, next.keys.vaultKeys)
    let i = 0
    for (const f of files) {
      if (f.kv === next.keys.keyVersion) continue
      onProgress?.(`Re-encrypting ${++i} of ${files.length}`)
      const plain = await this.read(f, next.keys.vaultKeys)
      await this.write(f.meta.root, f.meta.path, plain, f.rev)
    }
    // everyone still approved gets the new key
    const kv = next.keys.keyVersion
    for (const g of (await this.getJson('/grants')).given) {
      if (!g.publicKey) continue
      let me = 'Friend'
      let pinned = ''
      try {
        const label = JSON.parse(decryptForSelf(next.keys, Buffer.from(g.label, 'base64url')))
        me = cleanName(label.me) ?? me
        pinned = typeof label.key === 'string' ? label.key : ''
      } catch {}
      // not the key you approved: no new key for them (they can ask again)
      if (!pinned || pinned !== keyHash(g.publicKey)) continue
      const wrapped = sealGrant(g.publicKey, old.account, g.account, { k: next.keys.vaultKeys[kv], kv, name: me })
      await this.call('PUT', '/grants/' + g.account, { json: { wrapped: wrapped.toString('base64url'), keyVersion: kv } })
    }
  }

  async newShareCode (): Promise<string> {
    const r = await (await this.call('POST', '/me/share-code')).json() as { shareCode: string }
    if (this.meCache) this.meCache.shareCode = r.shareCode
    return r.shareCode
  }

  // Deletes everything of this account on the login service, and the keys on this PC
  async deleteAccount () {
    await this.call('DELETE', '/me')
    this.store.save(null)
    this.forget()
  }
}

export { validKeys }
