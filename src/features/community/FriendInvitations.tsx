import { useNavigate } from 'react-router-dom'
import { onlineNames } from '../../../shared/online'
import { useFriends } from '../../platform/friends'
import { useOnline } from '../../platform/online'
import { useCommand } from './useCommand'
import './friends.css'

export function FriendInvitations() {
  const { profile, friends, invitations, dismiss } = useFriends()
  const { room, opening, start } = useOnline()
  const navigate = useNavigate()
  const command = useCommand()
  if (!profile || !invitations.length) return null
  return (
    <section className="surface settings-panel friend-invitations" aria-label="Spieleinladungen">
      <h2>Spieleinladungen</h2>
      {command.error && <p className="inline-error" role="alert">{command.error}</p>}
      {invitations.map((invitation) => {
        const friend = friends.find((item) => item.code === invitation.code)
        if (!friend) return null
        return (
          <div className="member-row friend-row" key={invitation.id}>
            <div><strong>{friend.name} lädt dich ein</strong><p>{onlineNames[invitation.game]}</p></div>
            <div className="online-actions">
              <button className="button button-primary" disabled={Boolean(room) || opening || command.pending} onClick={() => command.run(async () => {
                if (room || Date.now() >= invitation.expires) throw new Error('Einladung abgelaufen oder du bist bereits in einem Raum.')
                await start({ kind: 'guest', name: profile.name, invite: invitation.invite })
                dismiss(invitation.id)
                void navigate('/lobby')
              })}>Annehmen</button>
              <button className="button button-secondary" onClick={() => dismiss(invitation.id)}>Ablehnen</button>
            </div>
          </div>
        )
      })}
      {room && <p className="muted">Verlasse deinen aktuellen Raum, bevor du eine neue Einladung annimmst.</p>}
    </section>
  )
}
