import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { OnlineAction } from '../../shared/online'
import type { PeerSession, RoomStatus, StartRoom } from './peer-client'

type OnlineContextValue = {
  room: RoomStatus | null
  opening: boolean
  start: (input: StartRoom, inviteFriends?: string[]) => Promise<void>
  initialFriends: string[]
  clearInitialFriends: () => void
  act: (action: OnlineAction) => Promise<void>
  leave: () => void
  reconnect: () => void
  decideJoin: (id: string, allow: boolean) => void
}

const Context = createContext<OnlineContextValue | null>(null)

export function OnlineProvider({ children }: { children: ReactNode }) {
  const [room, setRoom] = useState<RoomStatus | null>(null)
  const [opening, setOpening] = useState(false)
  const [initialFriends, setInitialFriends] = useState<string[]>([])
  const current = useRef<PeerSession | null>(null)
  const operation = useRef(0)

  useEffect(() => () => {
    operation.current++
    current.current?.close(false)
    current.current = null
  }, [])

  const start = useCallback(async (input: StartRoom, inviteFriends: string[] = []) => {
    const id = ++operation.current
    setOpening(true)
    setInitialFriends(input.kind === 'host' ? [...new Set(inviteFriends)].slice(0, input.settings.capacity - 1) : [])
    current.current?.close()
    current.current = null
    setRoom(null)
    try {
      if (!globalThis.crypto?.subtle || !globalThis.RTCPeerConnection) {
        throw new Error('Online-Spiele benötigen WebRTC und eine sichere Webseitenadresse.')
      }
      const { PeerSession } = await import('./peer-client')
      if (id !== operation.current) return
      current.current = new PeerSession(input, (status) => {
        if (id === operation.current) setRoom(status)
      })
    } finally {
      if (id === operation.current) setOpening(false)
    }
  }, [])

  function leave() {
    operation.current++
    current.current?.close()
    current.current = null
    setRoom(null)
    setInitialFriends([])
    setOpening(false)
  }

  async function act(action: OnlineAction) {
    if (!current.current) throw new Error('Öffne zuerst einen Spielraum.')
    await current.current.act(action)
  }

  return <Context.Provider value={{ room, opening, start, initialFriends, clearInitialFriends: () => setInitialFriends([]), act, leave, reconnect: () => current.current?.reconnect(),
    decideJoin: (id, allow) => current.current?.decideJoin(id, allow) }}>{children}</Context.Provider>
}

export function useOnline() {
  const value = useContext(Context)
  if (!value) throw new Error('Der Multiplayer-Bereich wurde nicht geladen.')
  return value
}
