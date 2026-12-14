import { validNickname } from '../../shared/online'
import { friendCodePattern, newFriendIdentity, normalizeFriendCode, publicFriendKey } from './friend-crypto'

export type FriendProfile = { name: string; code: string; privateKey: CryptoKey }
export type Friend = { name: string; code: string }
export const maxFriends = 20

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('stichrunde-friends-v1', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('identity')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('Das lokale Spielerprofil konnte nicht geöffnet werden.'))
    request.onblocked = () => reject(new Error('Bitte schließe andere alte Stichrunde-Tabs.'))
  })
}

async function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('identity', mode)
      const request = operation(tx.objectStore('identity'))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = tx.onerror = () => reject(new Error('Das lokale Spielerprofil konnte nicht gespeichert oder gelesen werden.'))
    })
  } finally { db.close() }
}

export async function readProfile(): Promise<FriendProfile | null> {
  const value: unknown = await transaction('readonly', (store) => store.get('profile'))
  if (value === undefined) return null
  const p = value as FriendProfile
  if (!p || typeof p.name !== 'string' || !validNickname(p.name) || typeof p.code !== 'string' ||
      !friendCodePattern.test(p.code) || !(p.privateKey instanceof CryptoKey) || p.privateKey.type !== 'private' ||
      p.privateKey.extractable || p.privateKey.algorithm.name !== 'ECDH') throw new Error('Das lokale Profil ist ungültig.')
  return p
}

export async function createProfile(name: string): Promise<FriendProfile> {
  if (!validNickname(name)) throw new Error('Gib einen gültigen Spitznamen mit höchstens 24 Zeichen ein.')
  const existing = await readProfile()
  if (existing) return existing
  const profile = { name, ...await newFriendIdentity() }
  try {
    await transaction('readwrite', (store) => store.add(profile, 'profile'))
    return profile
  } catch (error) {
    const concurrent = await readProfile()
    if (concurrent) return concurrent
    throw error
  }
}

function contactsKey(code: string) { return 'stichrunde:friends:' + code }

export function readFriends(code: string): Friend[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(contactsKey(code)) ?? '[]')
    if (!Array.isArray(raw)) return []
    const result: Friend[] = []
    for (const entry of raw.slice(0, maxFriends)) {
      if (entry && typeof entry.name === 'string' && validNickname(entry.name) && typeof entry.code === 'string' &&
        friendCodePattern.test(entry.code) && entry.code !== code && !result.some((friend) => friend.code === entry.code)) {
        result.push({ name: entry.name, code: entry.code })
      }
    }
    return result
  } catch { return [] }
}

export function saveFriends(code: string, friends: Friend[]) {
  localStorage.setItem(contactsKey(code), JSON.stringify(friends))
}

export async function validatedFriend(ownCode: string, name: string, input: string): Promise<Friend> {
  const code = normalizeFriendCode(input)
  if (code === ownCode) throw new Error('Das ist dein eigener Freundescode.')
  if (!validNickname(name)) throw new Error('Gib einen gültigen Namen für deinen Freund ein.')
  await publicFriendKey(code)
  return { name, code }
}
