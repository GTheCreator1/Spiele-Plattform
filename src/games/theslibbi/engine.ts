import { shuffleCards } from '../../../shared/random.ts'
import type { RandomIndex } from '../../../shared/random.ts'

const levelCounts = new Map([[2, 12], [3, 10], [4, 8]])
export const theslibbiSeats: readonly number[] = [...levelCounts.keys()]
export const theslibbiMaxLevel = Math.max(...levelCounts.values())
export const theslibbiDeckSize = 100
export const theslibbiMaxLives = 5
export const theslibbiMaxImpulses = 3
export function theslibbiReward(level: number) {
  return { life: [3, 6, 9].includes(level) ? 1 : 0, impulse: [2, 5, 8].includes(level) ? 1 : 0 }
}
const deck = Array.from({ length: theslibbiDeckSize }, (_, index) => index + 1)

type LastAction =
  | { seat: number; kind: 'played' | 'mistake' }
  | { seat: number; kind: 'level-up'; card: number }
  | { seat: number; kind: 'impulse' | 'impulse-level-up' }
type SkippedCard = { seat: number; card: number }
export type TheslibbiMistake = { level: number; seat: number; card: number; skipped: SkippedCard[] }
export type TheslibbiImpulse = { level: number; cards: SkippedCard[] }
export type TheslibbiVote = { id: number; approvals: number[] }
export type TheslibbiVoteChoice = 'propose' | 'approve' | 'reject'
type RoundStatus = {
  level: number
  levelCount: number
  lives: number
  impulses: number
  vote: TheslibbiVote | null
  voteActions: number
  impulseHistory: TheslibbiImpulse[]
  played: number[]
  mistakes: TheslibbiMistake[]
  version: number
  last: LastAction | null
  outcome: 'win' | 'loss' | null
}
export type TheslibbiState = RoundStatus & { hands: number[][] }
export type TheslibbiView = RoundStatus & { seat: number; hand: number[]; handCounts: number[] }

export function theslibbiLevelCount(players: number) {
  return levelCounts.get(players)
}

function dealHands(players: number, level: number, index?: RandomIndex) {
  const shuffled = shuffleCards(deck, index)
  return Array.from({ length: players }, (_, seat) =>
    shuffled.slice(seat * level, (seat + 1) * level).sort((first, second) => first - second),
  )
}

export function newTheslibbi(players: number, index?: RandomIndex): TheslibbiState {
  const levelCount = theslibbiLevelCount(players)
  if (levelCount === undefined) throw new RangeError('THESLIBBI ist für zwei bis vier Personen.')
  return {
    level: 1, levelCount, hands: dealHands(players, 1, index), lives: players, played: [],
    impulses: 1, vote: null, voteActions: 0, impulseHistory: [],
    mistakes: [], version: 0, last: null, outcome: null,
  }
}

export function playTheslibbi(state: TheslibbiState, seat: number, card: number, nextDealIndex?: RandomIndex): TheslibbiState {
  if (state.outcome) throw new Error('Die Sortierrunde ist beendet.')
  if (state.vote) throw new Error('Zuerst über den Impuls abstimmen.')
  if (state.hands[seat]?.[0] !== card) throw new Error('Du kannst nur deine kleinste Handkarte ausspielen.')

  const skipped: SkippedCard[] = []
  const hands = state.hands.map((hand, owner) => {
    if (owner === seat) return hand.slice(1)
    return hand.filter((held) => {
      if (held >= card) return true
      skipped.push({ seat: owner, card: held })
      return false
    })
  })
  skipped.sort((first, second) => first.card - second.card)

  const mistaken = skipped.length > 0
  const lives = state.lives - Number(mistaken)
  const mistakes = mistaken ? [...state.mistakes, { level: state.level, seat, card, skipped }] : state.mistakes
  const next: TheslibbiState = {
    ...state, hands, lives, mistakes, version: state.version + 1,
    played: [...state.played, ...skipped.map((entry) => entry.card), card],
    last: { seat, kind: mistaken ? 'mistake' : 'played' },
  }
  return finishAction(next, seat, card, nextDealIndex)
}

function finishAction(next: TheslibbiState, seat: number, card: number | null, nextDealIndex?: RandomIndex): TheslibbiState {
  if (next.lives === 0) return { ...next, outcome: 'loss' }
  if (!next.hands.every((hand) => hand.length === 0)) return next

  const reward = theslibbiReward(next.level)
  const rewarded = {
    ...next,
    lives: Math.min(theslibbiMaxLives, next.lives + reward.life),
    impulses: Math.min(theslibbiMaxImpulses, next.impulses + reward.impulse),
  }
  if (next.level === next.levelCount) return { ...rewarded, outcome: 'win' }
  const level = next.level + 1
  return {
    ...rewarded, level, hands: dealHands(next.hands.length, level, nextDealIndex), played: [],
    last: card === null ? { seat, kind: 'impulse-level-up' } : { seat, kind: 'level-up', card },
  }
}

export function voteTheslibbi(state: TheslibbiState, seat: number, choice: TheslibbiVoteChoice, voteId: number,
  nextDealIndex?: RandomIndex): TheslibbiState {
  if (state.outcome || !state.hands[seat]) throw new Error('Die Sortierrunde ist beendet oder der Sitz ist ungültig.')
  const changed = { ...state, version: state.version + 1, voteActions: state.voteActions + 1 }
  if (choice === 'propose') {
    if (state.vote || state.impulses === 0 || voteId !== state.version) throw new Error('Kein neuer Impuls möglich.')
    return { ...changed, vote: { id: changed.version, approvals: [seat] } }
  }
  if (!state.vote || state.vote.id !== voteId) throw new Error('Diese Abstimmung ist nicht mehr aktiv.')
  if (choice === 'reject') return { ...changed, vote: null }
  if (state.vote.approvals.includes(seat)) throw new Error('Du hast bereits zugestimmt.')
  const approvals = [...state.vote.approvals, seat].sort((a, b) => a - b)
  if (approvals.length !== state.hands.length) return { ...changed, vote: { id: voteId, approvals } }

  const cards = state.hands.flatMap((hand, owner) => hand.length ? [{ seat: owner, card: hand[0]! }] : [])
    .sort((a, b) => a.card - b.card)
  return finishAction({
    ...changed, vote: null, impulses: state.impulses - 1,
    hands: state.hands.map((hand) => hand.slice(1)),
    impulseHistory: [...state.impulseHistory, { level: state.level, cards }],
    last: { seat, kind: 'impulse' },
  }, seat, null, nextDealIndex)
}

export function viewTheslibbi(state: TheslibbiState, seat: number): TheslibbiView {
  const { level, levelCount, played, lives, impulses, vote, voteActions, impulseHistory, mistakes, version, last, outcome, hands } = state
  return {
    seat, level, levelCount,
    played: [...played], lives, impulses, voteActions, version, last: last && { ...last }, outcome,
    vote: vote && { ...vote, approvals: [...vote.approvals] },
    impulseHistory: impulseHistory.map((entry) => ({ level: entry.level, cards: entry.cards.map((card) => ({ ...card })) })),
    mistakes: mistakes.map((mistake) => ({ ...mistake, skipped: mistake.skipped.map((card) => ({ ...card })) })),
    hand: [...(hands[seat] ?? [])], handCounts: hands.map((hand) => hand.length),
  }
}
