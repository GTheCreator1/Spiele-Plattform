import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFriends } from '../../platform/friends'
import { useOnline } from '../../platform/online'
import { useCommand } from './useCommand'
import '../../styles/community.css'
import './friends.css'

export default function Friends() {
  const { profile, friends, loading, error, ready, status, presence, create, add, remove, refresh, invite } = useFriends()
  const { room } = useOnline()
  const command = useCommand()
  const [name, setName] = useState('')
  const [alias, setAlias] = useState('')
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')
  const canInvite = Boolean(room?.host && room.connected && room.lobby?.phase === 'open' &&
    room.lobby.seats.some((seat) => !seat.player && !seat.bot))
  return (
    <div className="page-view friends-page">
      <header className="page-heading"><h1>Freunde</h1><p>Einmal hinzufügen, danach direkt zum Spiel einladen.</p></header>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {command.error && <p className="inline-error" role="alert">{command.error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading ? <p role="status">Profil wird geladen …</p> : !profile ? (
        <section className="surface settings-panel">
          <h2>Dein Spielerprofil</h2>
          <p>Kein Konto und keine E-Mail-Adresse nötig. Das Profil bleibt in diesem Browser gespeichert.</p>
          <form className="online-form" onSubmit={(event) => {
            event.preventDefault()
            command.run(() => create(name.trim()))
          }}>
            <label>Dein Spitzname<input required maxLength={24} value={name} onChange={(event) => setName(event.target.value)} autoComplete="nickname" /></label>
            <button className="button button-primary" disabled={command.pending}>Profil erstellen</button>
          </form>
        </section>
      ) : (
        <>
          <section className="surface settings-panel">
            <h2>{profile.name}</h2><p role="status">{status}</p>
            <label className="friend-code">Dein Freundescode<input readOnly value={profile.code} onFocus={(event) => event.target.select()} /></label>
            <button className="button button-secondary" onClick={() => command.run(async () => {
              await navigator.clipboard.writeText(profile.code)
              setNotice('Freundescode kopiert.')
            })}>Freundescode kopieren</button>
            <p className="muted">Tauscht eure Codes einmal aus und speichert euch beide. Nur bestätigte Kontakte können sich verbinden. Beim Löschen der Browserdaten geht das lokale Profil verloren.</p>
          </section>
          <section className="surface settings-panel">
            <h2>Freund hinzufügen</h2>
            <form className="online-form" onSubmit={(event) => {
              event.preventDefault()
              command.run(async () => {
                await add(alias.trim(), code)
                setAlias(''); setCode(''); setNotice('Freund gespeichert. Dein Freund muss auch deinen Code hinzufügen.')
              })
            }}>
              <label>Name deines Freundes<input required maxLength={24} value={alias} onChange={(event) => setAlias(event.target.value)} /></label>
              <label>Freundescode<input required maxLength={134} value={code} onChange={(event) => setCode(event.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} /></label>
              <button className="button button-primary" disabled={command.pending}>Freund hinzufügen</button>
            </form>
          </section>
          <section className="surface settings-panel" aria-label="Freundesliste">
            <h2>Meine Freunde</h2>
            <div className="online-actions"><button className="button button-secondary" onClick={refresh} disabled={!ready}>Status aktualisieren</button>
              <Link className="button button-secondary" to="/lobby">{canInvite ? 'Zum Spielraum' : 'Spielraum öffnen'}</Link></div>
            {!canInvite && <p className="muted">Öffne zuerst einen eigenen Raum mit einem freien Platz. Du kannst danach von hier aus direkt einladen.</p>}
            {friends.length === 0 && <p>Noch keine Freunde gespeichert.</p>}
            {friends.map((friend) => (
              <div className="member-row friend-row" key={friend.code}>
                <div><strong>{friend.name}</strong><p className={presence[friend.code] === 'online' ? 'room-connection-on' : 'muted'}>
                  {presence[friend.code] === 'online' && ready ? 'Online' : presence[friend.code] === 'unreachable' ? 'Nicht erreichbar' : 'Status unbekannt'}
                </p></div>
                <div className="online-actions">
                  <button className="button button-primary" disabled={!canInvite || !ready || command.pending} onClick={() => command.run(async () => {
                    if (!room?.lobby || !canInvite) throw new Error('Kein freier Spielraum.')
                    await invite(friend, room.invite, room.lobby.game)
                    setNotice('Einladung an ' + friend.name + ' zugestellt.')
                  })}>Einladen</button>
                  <button className="button button-secondary" disabled={command.pending} onClick={() => command.run(async () => remove(friend.code))}>Entfernen</button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  )
}
