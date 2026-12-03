import { describe, expect, it } from 'vitest'
import { NoRepeatDeck, seededRng, shuffle } from './random'

describe('random', () => {
  it('seededRng est reproductible', () => {
    const a = seededRng(42)
    const b = seededRng(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('shuffle garde les mêmes éléments', () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRng(1)).sort()).toEqual([1, 2, 3, 4, 5])
  })

  it('NoRepeatDeck passe par tous les scénarios avant de répéter', () => {
    const deck = new NoRepeatDeck(6, seededRng(7))
    const seen = new Set([deck.current])
    for (let i = 0; i < 5; i++) seen.add(deck.next())
    expect(seen.size).toBe(6)
  })

  it('NoRepeatDeck ne tire jamais deux fois de suite le même', () => {
    const deck = new NoRepeatDeck(4, seededRng(3))
    let prev = deck.current
    for (let i = 0; i < 40; i++) {
      const n = deck.next()
      expect(n).not.toBe(prev)
      prev = n
    }
  })

  it('NoRepeatDeck de taille 1 reste stable', () => {
    const deck = new NoRepeatDeck(1)
    expect(deck.next()).toBe(0)
  })
})

