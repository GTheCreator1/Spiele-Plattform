import assert from 'node:assert/strict'
import test from 'node:test'
import { friendPairKey, friendPeerId, friendSessionKey, newFriendIdentity, normalizeFriendCode, publicFriendKey } from '../../src/platform/friend-crypto.ts'

test('Freundescodes enthalten nur öffentliche Schlüssel; private Schlüssel sind nicht exportierbar', async () => {
  const identity = await newFriendIdentity()
  assert.equal(identity.code.length, 134)
  assert.equal(normalizeFriendCode(identity.code.toLowerCase()), identity.code)
  assert.equal(identity.privateKey.extractable, false)
  await assert.rejects(crypto.subtle.exportKey('jwk', identity.privateKey))
  await assert.rejects(publicFriendKey('SR1-04' + '00'.repeat(64)))
  assert.throws(() => normalizeFriendCode('not-a-code'))
})

test('Nur das betreffende Kontaktpaar erhält denselben Schlüssel; Handshakes sind durch beide Nonces getrennt', async () => {
  const [a, b, c] = await Promise.all([newFriendIdentity(), newFriendIdentity(), newFriendIdentity()])
  const ab = await friendPairKey(a.privateKey, a.code, b.code)
  assert.equal(ab, await friendPairKey(b.privateKey, b.code, a.code))
  assert.notEqual(ab, await friendPairKey(c.privateKey, c.code, a.code))
  assert.notEqual(friendPeerId(a.code), friendPeerId(b.code))
  await assert.rejects(friendPairKey(a.privateKey, a.code, a.code))
  const n = 'a'.repeat(32), m = 'b'.repeat(32)
  assert.notEqual(friendSessionKey(ab, a.code, b.code, n, m), friendSessionKey(ab, a.code, b.code, m, n))
  assert.notEqual(friendSessionKey(ab, a.code, b.code, n, m), friendSessionKey(ab, b.code, a.code, n, m))
})
