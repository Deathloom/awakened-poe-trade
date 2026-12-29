// Orbhoarder Discord bot: checks that a request really comes from Discord (Ed25519 signature
// over timestamp + body, with the application's public key). Pure, tested in
// tests/discord-bot.test.mjs.

const enc = new TextEncoder()

export function hexToBytes (hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) return null
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

// Requests older than this are refused, so a captured request can't be replayed later
export const MAX_SKEW_SECONDS = 300

export async function verifyDiscordRequest (publicKeyHex, signatureHex, timestamp, body, nowSeconds) {
  const key = hexToBytes(publicKeyHex)
  const sig = hexToBytes(signatureHex)
  if (!key || key.length !== 32 || !sig || sig.length !== 64) return false
  if (typeof timestamp !== 'string' || !/^\d{1,12}$/.test(timestamp)) return false
  if (Math.abs(nowSeconds - Number(timestamp)) > MAX_SKEW_SECONDS) return false
  try {
    const k = await crypto.subtle.importKey('raw', key, { name: 'Ed25519' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'Ed25519' }, k, sig, enc.encode(timestamp + body))
  } catch {
    return false
  }
}
