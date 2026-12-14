import { Peer, SerializationType } from 'peerjs'
import type { DataConnection } from 'peerjs'
import { randomHex } from '../../shared/random'
import { invitePattern, roomGames } from '../../shared/online'
import type { OnlineGame } from '../../shared/online'
import { friendNoncePattern, friendPairKey, friendPeerId, friendSessionKey } from './friend-crypto'
import type { Friend, FriendProfile } from './friend-storage'
import { peerOptions } from './peer-options'
import { checkChallenge, makeChallenge, SecureLink } from './secure-link'

const label = 'stichrunde-friends-v1'
const timeout = 9_000
const invitationLifetime = 120_000
type Request = { type: 'ping' } | { type: 'invite'; invite: string; game: OnlineGame }
export type FriendInvitation = { id: string; code: string; invite: string; game: OnlineGame; expires: number }
export type Presence = 'unknown' | 'online' | 'unreachable'
type NetworkState = { ready: boolean; status: string }
type Channel = { code: string; incoming: boolean; close: () => void }

function object(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > 1024) throw new Error('Ungültiger Handshake.')
  const value: unknown = JSON.parse(raw)
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ungültiger Handshake.')
  return value as Record<string, unknown>
}

function request(value: unknown): Request {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ungültige Nachricht.')
  const v = value as Record<string, unknown>
  if (v.type === 'ping' && Object.keys(v).length === 1) return { type: 'ping' }
  if (v.type === 'invite' && Object.keys(v).length === 3 && typeof v.invite === 'string' &&
    invitePattern.test(v.invite) && typeof v.game === 'string' && roomGames.includes(v.game as OnlineGame)) {
    return { type: 'invite', invite: v.invite, game: v.game as OnlineGame }
  }
  throw new Error('Ungültige Nachricht.')
}

export class FriendNetwork {
  private peer: Peer
  private friends = new Map<string, Friend>()
  private keys = new Map<string, Promise<string>>()
  private channels = new Set<Channel>()
  private lastInvite = new Map<string, number>()
  private outgoingInvite = new Map<string, number>()
  private stopped = false
  private polling = false
  private timer: number

  constructor(private readonly profile: FriendProfile,
    private readonly state: (state: NetworkState) => void,
    private readonly presence: (code: string, presence: Presence) => void,
    private readonly invitation: (invite: FriendInvitation) => void) {
    this.peer = new Peer(friendPeerId(profile.code), peerOptions())
    this.state({ ready: false, status: 'Freundesdienst verbindet …' })
    this.peer.on('open', () => {
      if (this.stopped) return
      this.state({ ready: true, status: 'Für Freunde erreichbar' })
      void this.refresh()
    })
    this.peer.on('connection', (connection) => this.incoming(connection))
    this.peer.on('disconnected', () => {
      if (!this.stopped) this.state({ ready: false, status: 'Freundesdienst getrennt. Wiederverbindung folgt.' })
    })
    this.peer.on('error', (error) => {
      if (this.stopped || error.type === 'peer-unavailable' || error.type === 'webrtc') return
      this.state({ ready: false, status: error.type === 'unavailable-id'
        ? 'Dein Profil ist in einem anderen Tab aktiv. Nutze diesen Tab oder lade nach dem Schließen neu.'
        : 'Freundesdienst momentan nicht erreichbar.' })
    })
    this.timer = window.setInterval(() => {
      if (this.peer.disconnected && !this.peer.destroyed && navigator.onLine) {
        try { this.peer.reconnect() } catch { /* Retry on the next interval. */ }
      }
      void this.refresh()
    }, 40_000)
  }

  setFriends(friends: Friend[]) {
    const next = new Map(friends.map((friend) => [friendPeerId(friend.code), friend]))
    for (const channel of [...this.channels]) if (![...next.values()].some((friend) => friend.code === channel.code)) channel.close()
    for (const code of this.keys.keys()) if (![...next.values()].some((friend) => friend.code === code)) this.keys.delete(code)
    this.friends = next
    void this.refresh()
  }

  private key(code: string) {
    let result = this.keys.get(code)
    if (!result) {
      result = friendPairKey(this.profile.privateKey, this.profile.code, code)
      this.keys.set(code, result)
      void result.catch(() => this.keys.delete(code))
    }
    return result
  }

  private incoming(connection: DataConnection) {
    const friend = this.friends.get(connection.peer)
    if (this.stopped || !friend || connection.label !== label || connection.serialization !== SerializationType.None ||
      !connection.reliable || this.channels.size >= 12 ||
      [...this.channels].filter((c) => c.incoming && c.code === friend.code).length >= 2) {
      connection.close()
      return
    }
    let link: SecureLink | undefined
    let busy = false
    let closed = false
    let delivered = false
    const close = () => {
      if (closed) return
      closed = true
      window.clearTimeout(timer)
      this.channels.delete(channel)
      if (link) link.close()
      else connection.close()
    }
    const channel: Channel = { code: friend.code, incoming: true, close }
    const timer = window.setTimeout(close, timeout)
    this.channels.add(channel)
    connection.on('close', close)
    connection.on('error', close)
    connection.on('data', (raw) => {
      if (closed) return
      if (link) { link.accept(raw); return }
      if (busy) { close(); return }
      busy = true
      void (async () => {
        const hello = object(raw)
        if (Object.keys(hello).length !== 2 || hello.type !== 'hello' || typeof hello.nonce !== 'string' ||
          !friendNoncePattern.test(hello.nonce)) throw new Error('Ungültige Anfrage.')
        const second = randomHex(16)
        const secret = friendSessionKey(await this.key(friend.code), friend.code, this.profile.code, hello.nonce, second)
        if (closed || !connection.open || !this.friends.has(connection.peer)) return close()
        link = new SecureLink(connection, secret, second, true, (payload) => {
          if (delivered || !this.friends.has(connection.peer)) throw new Error('Verbindung beendet.')
          const action = request(payload)
          delivered = true
          this.presence(friend.code, 'online')
          if (action.type === 'invite') {
            const now = Date.now()
            if (now - (this.lastInvite.get(friend.code) ?? 0) < 10_000) throw new Error('Zu viele Einladungen.')
            this.lastInvite.set(friend.code, now)
            this.invitation({ id: crypto.randomUUID(), code: friend.code, invite: action.invite, game: action.game,
              expires: now + invitationLifetime })
          }
          void link!.send({ type: 'ack' })
        }, close)
        connection.send(makeChallenge(secret, second))
      })().catch(close)
    })
  }

  private exchange(friend: Friend, action: Request): Promise<void> {
    if (this.stopped || !this.peer.open || !this.friends.has(friendPeerId(friend.code))) {
      return Promise.reject(new Error('Freundesdienst nicht verbunden.'))
    }
    if (this.channels.size >= 12 || [...this.channels].some((c) => !c.incoming && c.code === friend.code)) {
      return Promise.reject(new Error('Eine Verbindung zu diesem Freund läuft bereits.'))
    }
    return new Promise<void>((resolve, reject) => {
      const connection = this.peer.connect(friendPeerId(friend.code), { label, reliable: true, serialization: SerializationType.None })
      if (!connection) { reject(new Error('Verbindung nicht verfügbar.')); return }
      const first = randomHex(16)
      let link: SecureLink | undefined
      let busy = false
      let closed = false
      const finish = (success = false) => {
        if (closed) return
        closed = true
        window.clearTimeout(timer)
        this.channels.delete(channel)
        if (link) link.close()
        else connection.close()
        if (success) resolve()
        else reject(new Error('Freund nicht erreichbar oder ihr habt euch noch nicht gegenseitig hinzugefügt.'))
      }
      const close = () => finish()
      const channel: Channel = { code: friend.code, incoming: false, close }
      const timer = window.setTimeout(close, timeout)
      this.channels.add(channel)
      connection.on('open', () => { if (!closed) connection.send(JSON.stringify({ type: 'hello', nonce: first })) })
      connection.on('close', close)
      connection.on('error', close)
      connection.on('data', (raw) => {
        if (closed) return
        if (link) { link.accept(raw); return }
        if (busy) { close(); return }
        busy = true
        void (async () => {
          const challenge = object(raw)
          if (typeof challenge.nonce !== 'string' || !friendNoncePattern.test(challenge.nonce)) throw new Error('Ungültiger Handshake.')
          const secret = friendSessionKey(await this.key(friend.code), this.profile.code, friend.code, first, challenge.nonce)
          const second = checkChallenge(secret, raw)
          if (closed || !connection.open) return close()
          link = new SecureLink(connection, secret, second, false, (payload) => {
            if (!payload || typeof payload !== 'object' || Object.keys(payload).length !== 1 ||
              (payload as { type?: unknown }).type !== 'ack') throw new Error('Ungültige Bestätigung.')
            finish(true)
          }, close)
          void link.send(action)
        })().catch(close)
      })
    })
  }

  async refresh() {
    if (this.polling || this.stopped || !this.peer.open) return
    this.polling = true
    try {
      const friends = [...this.friends.values()]
      for (let i = 0; i < friends.length && !this.stopped; i += 4) {
        await Promise.all(friends.slice(i, i + 4).map(async (friend) => {
          if (!this.friends.has(friendPeerId(friend.code)) ||
            [...this.channels].some((c) => !c.incoming && c.code === friend.code)) return
          try { await this.exchange(friend, { type: 'ping' }); if (!this.stopped) this.presence(friend.code, 'online') }
          catch { if (!this.stopped) this.presence(friend.code, 'unreachable') }
        }))
      }
    } finally { this.polling = false }
  }

  async invite(friend: Friend, invite: string, game: OnlineGame) {
    if (!invitePattern.test(invite)) throw new Error('Ungültiger Raum.')
    const now = Date.now()
    if (now - (this.outgoingInvite.get(friend.code) ?? 0) < 10_000) throw new Error('Bitte nicht mehrfach einladen.')
    this.outgoingInvite.set(friend.code, now)
    // A presence probe must not block a deliberate invitation.
    for (const channel of [...this.channels]) if (!channel.incoming && channel.code === friend.code) channel.close()
    await this.exchange(friend, { type: 'invite', invite, game })
    if (!this.stopped) this.presence(friend.code, 'online')
  }

  close() {
    this.stopped = true
    window.clearInterval(this.timer)
    for (const channel of [...this.channels]) channel.close()
    this.peer.destroy()
    this.keys.clear()
  }
}
