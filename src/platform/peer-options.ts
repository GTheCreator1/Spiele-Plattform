import type { PeerOptions } from 'peerjs'

export function peerOptions(): PeerOptions {
  if (import.meta.env.DEV && import.meta.env.MODE === 'e2e') {
    const credential: string | undefined = import.meta.env.VITE_STICHRUNDE_TEST_RELAY_KEY
    return { host: '127.0.0.1', port: 8790, secure: false, config: credential ? {
      iceTransportPolicy: 'relay',
      iceServers: [{ urls: 'turn:127.0.0.1:3479?transport=tcp', username: 'stichrunde', credential }],
    } : { iceServers: [] } }
  }
  return { secure: true }
}
