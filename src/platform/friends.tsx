import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { OnlineGame } from '../../shared/online'
import { createProfile, maxFriends, readFriends, readProfile, saveFriends, validatedFriend } from './friend-storage'
import type { Friend, FriendProfile } from './friend-storage'
import type { FriendInvitation, FriendNetwork, Presence } from './friend-network'

type FriendsContextValue = {
  profile: FriendProfile | null; friends: Friend[]; loading: boolean; error: string
  ready: boolean; status: string; presence: Record<string, Presence>; invitations: FriendInvitation[]
  create: (name: string) => Promise<void>; add: (name: string, code: string) => Promise<void>
  remove: (code: string) => void; refresh: () => void; dismiss: (id: string) => void
  invite: (friend: Friend, invite: string, game: OnlineGame) => Promise<void>
}
const Context = createContext<FriendsContextValue | null>(null)

export function FriendsProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<FriendProfile | null>(null)
  const [friends, setFriends] = useState<Friend[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [network, setNetwork] = useState({ ready: false, status: 'Kein Profil eingerichtet.' })
  const [presence, setPresence] = useState<Record<string, Presence>>({})
  const [invitations, setInvitations] = useState<FriendInvitation[]>([])
  const service = useRef<FriendNetwork | null>(null)
  const contacts = useRef<Friend[]>([])

  useEffect(() => {
    let active = true
    void readProfile().then((saved) => {
      if (!active || !saved) return
      contacts.current = readFriends(saved.code)
      setFriends(contacts.current)
      setProfile(saved)
    }).catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : 'Profil nicht verfügbar.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!profile) return
    let active = true
    void import('./friend-network').then(({ FriendNetwork }) => {
      if (!active) return
      const instance = new FriendNetwork(profile, setNetwork, (code, value) => {
        if (active && contacts.current.some((friend) => friend.code === code)) setPresence((current) => ({ ...current, [code]: value }))
      }, (invite) => {
        if (active && contacts.current.some((friend) => friend.code === invite.code)) {
          setInvitations((current) => [...current.filter((item) => item.code !== invite.code && item.expires > Date.now()), invite].slice(-20))
        }
      })
      service.current = instance
      instance.setFriends(contacts.current)
    }).catch(() => { if (active) setNetwork({ ready: false, status: 'Freundesdienst konnte nicht gestartet werden.' }) })
    const timer = window.setInterval(() => setInvitations((current) => {
      const next = current.filter((item) => item.expires > Date.now())
      return next.length === current.length ? current : next
    }), 5_000)
    return () => {
      active = false
      window.clearInterval(timer)
      service.current?.close()
      service.current = null
    }
  }, [profile])

  function update(next: Friend[]) {
    if (!profile) throw new Error('Erstelle zuerst dein Profil.')
    saveFriends(profile.code, next)
    contacts.current = next
    setFriends(next)
    service.current?.setFriends(next)
  }

  async function create(name: string) {
    const saved = await createProfile(name)
    contacts.current = readFriends(saved.code)
    setFriends(contacts.current)
    setProfile(saved)
    setError('')
  }

  async function add(name: string, code: string) {
    if (!profile) throw new Error('Erstelle zuerst dein Profil.')
    const friend = await validatedFriend(profile.code, name, code)
    if (contacts.current.some((item) => item.code === friend.code)) throw new Error('Dieser Freund ist bereits gespeichert.')
    if (contacts.current.length >= maxFriends) throw new Error('Du kannst höchstens 20 Freunde speichern.')
    update([...contacts.current, friend])
  }

  function remove(code: string) {
    update(contacts.current.filter((item) => item.code !== code))
    setInvitations((current) => current.filter((item) => item.code !== code))
    setPresence((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== code)))
  }

  async function invite(friend: Friend, invite: string, game: OnlineGame) {
    if (!service.current || !contacts.current.some((item) => item.code === friend.code)) throw new Error('Freund nicht verfügbar.')
    await service.current.invite(friend, invite, game)
  }

  return <Context.Provider value={{ profile, friends, loading, error, ...network, presence, invitations, create, add, remove,
    refresh: () => { void service.current?.refresh() }, dismiss: (id) => setInvitations((current) => current.filter((item) => item.id !== id)), invite }}>
    {children}
  </Context.Provider>
}

export function useFriends() {
  const value = useContext(Context)
  if (!value) throw new Error('Freundesprofil nicht verfügbar.')
  return value
}
