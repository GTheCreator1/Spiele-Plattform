import { useEffect, useRef, useState } from 'react'
import { useFriends } from '../../platform/friends'
import { useOnline } from '../../platform/online'
import type { RoomStatus } from '../../platform/peer-client'
import { FriendPicker } from './FriendPicker'
type Delivery = 'sending' | 'sent' | 'failed'
export function RoomFriendInvites({ room, initial }: { room: RoomStatus; initial: string[] }) {
  const { profile, friends, ready, invite } = useFriends()
  const { clearInitialFriends } = useOnline()
  const [selected, setSelected] = useState<string[]>([])
  const [results, setResults] = useState<Record<string, Delivery>>({})
  const [sending, setSending] = useState(false)
  const [opened, setOpened] = useState(initial.length > 0)
  const running = useRef(false)
  const started = useRef(false)
  const free = room.lobby?.seats.filter(seat => !seat.player && !seat.bot).length ?? 0
  const canSend = room.host && room.connected && room.lobby?.phase === 'open' && ready && free > 0
  async function send(codes: string[]) {
    if (!canSend || running.current || !room.lobby) return
    const game = room.lobby.game
    const targets = [...new Set(codes)].filter(code => friends.some(friend => friend.code === code)).slice(0, free)
    if (!targets.length) return
    running.current = true
    setSending(true)
    setSelected([])
    setResults(old => ({ ...old, ...Object.fromEntries(targets.map(code => [code, 'sending' as const])) }))
    await Promise.all(targets.map(async code => {
      let status: Delivery = 'failed'
      try { await invite(friends.find(friend => friend.code === code)!, room.invite, game); status = 'sent' } catch { /* Per-contact result. */ }
      setResults(old => ({ ...old, [code]: status }))
    }))
    running.current = false
    setSending(false)
  }
  useEffect(() => {
    if (!initial.length || !canSend || started.current) return
    started.current = true
    clearInitialFriends()
    void send(initial)
  }, [initial, canSend])
  if (!profile) return null
  return <section className="surface settings-panel" aria-label="Freunde im Spielraum einladen">
    <h2>Freunde einladen</h2>
    {!opened ? <button className="button button-primary" type="button" onClick={() => setOpened(true)}>Freunde auswählen</button> : <>
      {initial.length > 0 && !started.current && <p role="status">Einladungen werden gesendet, sobald der Raum verbunden ist.</p>}
      {Object.entries(results).map(([code, status]) => {
        const friend = friends.find(item => item.code === code)
        return friend && <p key={code} role="status" className={status === 'failed' ? 'inline-error' : 'muted'}>{friend.name}: {status === 'sent' ? 'Einladung zugestellt' : status === 'sending' ? 'Wird eingeladen …' : 'Nicht erreichbar – erneut auswählen oder Link teilen.'}</p>
      })}
      <FriendPicker selected={selected} limit={free} onChange={setSelected} disabled={sending || !canSend}/>
      <button type="button" className="button button-primary" disabled={sending || !canSend || !selected.length || selected.length > free} onClick={() => void send(selected)}>{sending ? 'Einladungen werden gesendet …' : 'Ausgewählte einladen (' + selected.length + ')'}</button>
    </>}
    <p className="muted">Bestätige anschließend den Beitritt deiner Freunde.</p>
  </section>
}
