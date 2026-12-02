import { describe, expect, it } from 'vitest'
import { NoRepeatDeck, seededRng, shuffle } from './random'
import { scoreBacklog, scoreStories } from './po'
import { PO_BACKLOG_SETS, PO_STORY_SETS } from '@/data/quests/po'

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

describe('mini-jeu PO', () => {
  const set = PO_STORY_SETS[0]!

  it('3 stories cohérentes → 30 pts, ordre indifférent', () => {
    const s = [
      { role: 'r3', action: 'a3', benefit: 'b3' },
      { role: 'r1', action: 'a1', benefit: 'b1' },
      { role: 'r2', action: 'a2', benefit: 'b2' },
    ]
    expect(scoreStories(s, set.valid)).toEqual({ ok: 3, pts: 30 })
  })

  it('les pièges et les doublons ne comptent pas', () => {
    const s = [
      { role: 'r1', action: 'a1', benefit: 'b1' },
      { role: 'r1', action: 'a1', benefit: 'b1' },
      { role: 'r4', action: 'a2', benefit: 'b2' },
    ]
    expect(scoreStories(s, set.valid)).toEqual({ ok: 1, pts: 10 })
  })

  it('backlog : ordre parfait → 20 pts, inversé → 0', () => {
    const b = PO_BACKLOG_SETS[0]!
    const v = (id: string) => b.items.find((x) => x.id === id)!.v
    const ids = b.items.map((x) => x.id)
    expect(scoreBacklog(ids, v)).toEqual({ good: 10, tot: 10, pts: 20 })
    expect(scoreBacklog([...ids].reverse(), v)).toEqual({ good: 0, tot: 10, pts: 0 })
  })
})
