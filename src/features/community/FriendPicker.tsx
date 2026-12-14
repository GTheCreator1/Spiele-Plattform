import { Link } from 'react-router-dom'
import { useFriends } from '../../platform/friends'
import './friends.css'
export function FriendPicker({ selected, limit, onChange, disabled = false }: { selected: string[]; limit: number; onChange: (codes: string[]) => void; disabled?: boolean }) {
  const { profile, friends, ready, presence, refresh, loading } = useFriends()
  if (loading) return null
  return <fieldset className="friend-picker" disabled={disabled}>
    <legend>Freunde auswählen</legend>
    {!profile ? <p><Link to="/freunde">Spielerprofil erstellen</Link> oder später einen Link teilen.</p> : !friends.length ? <p><Link to="/freunde">Freunde hinzufügen</Link></p> : <>
      <div className="friend-picker-meta"><span>{selected.length}/{limit} ausgewählt</span><button type="button" className="button button-secondary" disabled={!ready} onClick={refresh}>Status aktualisieren</button></div>
      {!ready && <p className="muted">Freundesdienst noch nicht verbunden.</p>}
      <div className="friend-picker-list">{[...friends].sort((a,b) => Number(presence[b.code] === 'online') - Number(presence[a.code] === 'online') || a.name.localeCompare(b.name)).map(friend => {
        const checked = selected.includes(friend.code)
        const online = ready && presence[friend.code] === 'online'
        return <label className="friend-option" key={friend.code}><input type="checkbox" checked={checked} disabled={!checked && (!ready || selected.length >= limit)} onChange={() => onChange(checked ? selected.filter(code => code !== friend.code) : [...selected, friend.code])}/><span><strong>{friend.name}</strong><small className={online ? 'room-connection-on' : 'muted'}>{online ? 'Online' : presence[friend.code] === 'unreachable' ? 'Nicht erreichbar' : 'Status unbekannt'}</small></span></label>
      })}</div>
      <small className="muted">Einladungen erreichen Freunde bei geöffneter Website.</small>
    </>}
  </fieldset>
}
