import { Heart, Sparkles } from 'lucide-react'
import { useRef } from 'react'
import type { OnlineAction, Seat } from '../../../shared/online'
import { theslibbiMaxLives, theslibbiMaxImpulses, theslibbiReward } from './engine'
import type { TheslibbiView, TheslibbiVoteChoice } from './engine'
import { TheslibbiCard } from './TheslibbiCard'
import './theslibbi-table.css'

export function TheslibbiTable({ view, seats, match, submit, busy }: {
  view: TheslibbiView
  seats: Seat[]
  match: string
  submit: (action: OnlineAction) => void
  busy: boolean
}) {
  const receipt = useRef<{ version: number; id: string } | null>(null)
  const top = view.played.at(-1)
  const total = seats.length * view.level
  const remaining = view.handCounts.reduce((sum, count) => sum + count, 0)
  const approved = view.vote?.approvals.includes(view.seat)
  const completed = view.outcome === 'win' ? view.level : view.level - 1
  const reward = theslibbiReward(completed)
  const actor = view.last && seats[view.last.seat]?.player?.name
  const latestMistake = view.mistakes.at(-1)
  const levelEndedWithMistake = view.last?.kind === 'level-up' &&
    latestMistake?.level === view.level - 1 && latestMistake.card === view.last.card

  function play(card: number) {
    if (receipt.current?.version !== view.version) receipt.current = { version: view.version, id: crypto.randomUUID() }
    submit({ type: 'theslibbi-play', match, card, ...receipt.current })
  }

  function vote(choice: TheslibbiVoteChoice) {
    submit({ type: 'theslibbi-vote', match, version: view.version, id: crypto.randomUUID(),
      choice, vote: view.vote?.id ?? view.version })
  }

  return (
    <section className="surface theslibbi-table" aria-label="THESLIBBI-Spieltisch">
      <header className="theslibbi-round-header">
        <h2>Level {view.level} von {view.levelCount}</h2>
        <div className="theslibbi-round-stats">
          <span><Heart size={18} aria-hidden="true" /> {view.lives} von {theslibbiMaxLives} Leben</span>
          <span><Sparkles size={18} aria-hidden="true" /> {view.impulses} von {theslibbiMaxImpulses} Impulsen</span>
          <span>{total - remaining} von {total} abgelegt</span>
        </div>
      </header>
      {!view.outcome && (
        <section className="theslibbi-impulse" aria-label="Gemeinsamer Impuls">
          {view.vote ? (
            <>
              <p role="status">Impuls-Abstimmung · {view.vote.approvals.length} von {seats.length} zugestimmt</p>
              <p>{seats.map((seat) => `${seat.player?.name}: ${view.vote?.approvals.includes(seat.seat) ? 'Ja' : 'offen'}`).join(' · ')}</p>
              <div className="theslibbi-vote-buttons">
                <button type="button" className="button button-primary" disabled={busy || approved} onClick={() => vote('approve')}>Zustimmen</button>
                <button type="button" className="button button-secondary" disabled={busy} onClick={() => vote('reject')}>Ablehnen / abbrechen</button>
              </div>
            </>
          ) : (
            <button type="button" className="button button-secondary" disabled={busy || view.impulses === 0} onClick={() => vote('propose')}>
              <Sparkles size={18} aria-hidden="true" /> Impuls vorschlagen
            </button>
          )}
        </section>
      )}
      <div className="theslibbi-felt">
        <ul className="theslibbi-other-hands" role="list" aria-label="Andere Hände">
          {seats.filter((seat) => seat.seat !== view.seat).map((seat) => {
            const count = view.handCounts[seat.seat] ?? 0
            return (
              <li key={seat.seat}>
                <strong>{seat.player?.name}</strong>
                {count > 0 && <span className="theslibbi-mini-back" aria-hidden="true"><TheslibbiCard value={null} /></span>}
                <span>{count} {count === 1 ? 'Karte' : 'Karten'}{!seat.online && ' · getrennt'}</span>
              </li>
            )
          })}
        </ul>
        <section className="theslibbi-pile" aria-labelledby="theslibbi-pile-heading">
          <h3 id="theslibbi-pile-heading">Gemeinsame Ablage</h3>
          {top === undefined ? <div className="theslibbi-empty-pile">Noch leer</div> : (
            <div className="theslibbi-pile-top" key={top}><TheslibbiCard value={top} /></div>
          )}
          {view.played.length > 1 && (
            <ol className="theslibbi-history" role="list" aria-label="Zuvor abgelegte Zahlen">
              {view.played.slice(0, -1).map((value) => <li key={value}>{value}</li>)}
            </ol>
          )}
        </section>
      </div>
      <div className="theslibbi-feedback" role="status">
        {view.outcome === 'win' ? (
          <><h3>Runde gewonnen</h3><p>Ihr habt alle {view.levelCount} Level geschafft.</p></>
        ) : view.outcome === 'loss' ? (
          <><h3>Runde verloren</h3><p>Alle Leben sind verbraucht. Ungespielte Karten bleiben privat.</p></>
        ) : view.last?.kind === 'mistake' ? (
          <p>Ein Leben verloren. Die übersprungenen Karten liegen offen.</p>
        ) : view.last?.kind === 'impulse-level-up' ? (
          <p>Level {view.level - 1} mit einem Impuls abgeschlossen.</p>
        ) : view.last?.kind === 'impulse' ? (
          <p>Impuls genutzt. Die jeweils kleinste Karte wurde offen abgelegt.</p>
        ) : view.last?.kind === 'level-up' ? (
          <p>Level {view.level - 1} mit der {view.last.card} abgeschlossen.{levelEndedWithMistake && ' Ein Leben verloren.'}</p>
        ) : (
          <p>{actor ? `${actor} hat ${top} abgelegt.` : 'Spielt die kleinste noch gehaltene Zahl.'}</p>
        )}
        {(view.last?.kind === 'level-up' || view.last?.kind === 'impulse-level-up' || view.outcome === 'win') &&
          (reward.life > 0 || reward.impulse > 0) && (
            <p>Levelbelohnung: {reward.life ? '+1 Leben' : '+1 Impuls'} (bis zum Höchstwert).</p>
          )}
      </div>
      <section className="theslibbi-hand-area" aria-labelledby="theslibbi-hand-heading">
        <h3 id="theslibbi-hand-heading">Deine Handkarten</h3>
        {view.hand.length === 0 ? <p>Deine Hand ist leer.</p> : (
          <div className="theslibbi-hand" key={view.level}>
            {view.hand.map((value, index) => (
              <div className="theslibbi-hand-slot" key={value}>
                {index === 0 && !view.outcome ? (
                  <button type="button" className="theslibbi-play-card" aria-label={`Karte ${value} ausspielen`}
                    disabled={busy || !!view.vote} onClick={() => play(value)}>
                    <TheslibbiCard value={value} />
                  </button>
                ) : <TheslibbiCard value={value} />}
              </div>
            ))}
          </div>
        )}
      </section>
      {view.impulseHistory.length > 0 && (
        <section className="theslibbi-skipped" aria-labelledby="theslibbi-impulses-heading">
          <h3 id="theslibbi-impulses-heading">Durch Impulse abgelegte Karten</h3>
          {view.impulseHistory.map((entry, index) => (
            <div key={index}>
              <p>Level {entry.level}</p>
              <ul className="theslibbi-history" role="list">
                {entry.cards.map(({ card, seat }) => <li key={card}><strong>{card}</strong> · {seats[seat]?.player?.name}</li>)}
              </ul>
            </div>
          ))}
        </section>
      )}
      {view.mistakes.length > 0 && (
        <section className="theslibbi-skipped" aria-labelledby="theslibbi-skipped-heading">
          <h3 id="theslibbi-skipped-heading">Übersprungene Karten</h3>
          {view.mistakes.map((mistake) => (
            <div key={`${mistake.level}/${mistake.card}`}>
              <p>Level {mistake.level} · {seats[mistake.seat]?.player?.name} spielte {mistake.card} zu früh.</p>
              <ul className="theslibbi-history" role="list">
                {mistake.skipped.map(({ card, seat }) => <li key={card}><strong>{card}</strong> · {seats[seat]?.player?.name}</li>)}
              </ul>
            </div>
          ))}
        </section>
      )}
    </section>
  )
}
