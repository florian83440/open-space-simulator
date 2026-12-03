import { describe, expect, it } from 'vitest'
import { COLLEAGUES } from '@/data/colleagues'
import { QUESTIONS, questionsFor } from '@/data/questions'
import { ROLES } from '@/data/roles'
import { seededRng } from './random'
import { colleagueLine, pickQuestion, showQuestion } from './visits'

describe('banque de questions des collègues', () => {
  it('au moins 8 questions par rôle, identifiants uniques, choix distincts', () => {
    for (const r of ROLES) expect(questionsFor(r.id).length).toBeGreaterThanOrEqual(8)
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) {
      expect(q.choices.length).toBeGreaterThanOrEqual(3)
      expect(new Set(q.choices).size).toBe(q.choices.length)
    }
  })
  it('tire sans répétition, puis recommence un tour sans reprendre la dernière', () => {
    const bank = questionsFor('qa')
    const rng = seededRng(1)
    const asked: string[] = []
    for (let i = 0; i < bank.length; i++) asked.push(pickQuestion(bank, asked, rng)!.id)
    expect(new Set(asked).size).toBe(bank.length)
    expect(pickQuestion(bank, asked, rng)!.id).not.toBe(asked.at(-1))
  })
  it('mélange les choix en gardant la trace de la bonne réponse', () => {
    for (const q of QUESTIONS) {
      const s = showQuestion(q, seededRng(q.id.length))
      expect(s.choices[s.ok]).toBe(q.choices[0])
      expect([...s.choices].sort()).toEqual([...q.choices].sort())
    }
  })
})

describe('collègues', () => {
  it('chaque collègue a un poste unique et des répliques', () => {
    expect(new Set(COLLEAGUES.map((c) => c.seat)).size).toBe(COLLEAGUES.length)
    expect(new Set(COLLEAGUES.map((c) => c.shirt)).size).toBe(COLLEAGUES.length)
    for (const c of COLLEAGUES) expect(c.lines.length).toBeGreaterThan(2)
  })
  it('parle de la situation une fois sur deux, sinon de son métier', () => {
    const c = COLLEAGUES[0]!
    expect(colleagueLine(c, 1, null)).toBe(c.lines[1])
    expect(colleagueLine(c, 1, 'incident')).toBe(c.lines[1])
    expect(c.lines).not.toContain(colleagueLine(c, 0, 'incident'))
  })
})

describe('ambiance sonore', async () => {
  const { mixFor } = await import('@/audio/ambience')
  it('la salle serveurs ronfle, l’open space murmure, l’écran baisse le volume', () => {
    expect(mixFor('Salle serveurs', false).servers).toBe(1)
    expect(mixFor('Salle serveurs', false).murmur).toBe(0)
    expect(mixFor('Open space', false).typing).toBeGreaterThan(0)
    expect(mixFor('Open space', true).murmur).toBeLessThan(mixFor('Open space', false).murmur)
  })
})
