import { digest, mac } from '../../shared/random.ts'

export const friendCodePattern = /^SR1-04[0-9a-f]{128}$/
export const friendNoncePattern = /^[0-9a-f]{32}$/
export function normalizeFriendCode(input: string) {
  const code = input.trim().replace(/^sr1-/i, 'SR1-')
  const normalized = code.slice(0, 4) + code.slice(4).toLowerCase()
  if (!friendCodePattern.test(normalized)) throw new Error('Ungültiger Freundescode.')
  return normalized
}

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function publicFriendKey(code: string) {
  const normalized = normalizeFriendCode(code)
  const bytes = Uint8Array.from(normalized.slice(4).match(/.{2}/g)!, (part) => parseInt(part, 16))
  return crypto.subtle.importKey('raw', bytes, { name: 'ECDH', namedCurve: 'P-256' }, true, [])
}

export async function newFriendIdentity() {
  const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  const code = 'SR1-' + hex(await crypto.subtle.exportKey('raw', keys.publicKey))
  return { code, privateKey: keys.privateKey }
}

export function friendPeerId(code: string) {
  return 'stichrunde-friend-' + digest(['friend-address-v1', normalizeFriendCode(code)]).slice(0, 48)
}

export async function friendPairKey(privateKey: CryptoKey, ownCode: string, remoteCode: string) {
  if (ownCode === remoteCode) throw new Error('Das ist dein eigener Freundescode.')
  const publicKey = await publicFriendKey(remoteCode)
  const secret = hex(await crypto.subtle.deriveBits({ name: 'ECDH', public: publicKey }, privateKey, 256))
  return mac(secret, ['stichrunde-friend-pair-v1', ...[ownCode, remoteCode].sort()])
}

export function friendSessionKey(pair: string, caller: string, receiver: string, first: string, second: string) {
  if (!friendNoncePattern.test(first) || !friendNoncePattern.test(second)) throw new Error('Ungültige Freundesverbindung.')
  return mac(pair, ['stichrunde-friend-session-v1', caller, receiver, first, second])
}
