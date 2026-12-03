import { describe, expect, it } from 'vitest'
import { drinkCoffee, levelOf, lighten, memberStatus, progressColor, stepVitals, START_VITALS } from './hud'

describe('niveaux', () => {
  it('niveau 1 à 0 XP, puis +1 tous les 100 points', () => {
    expect(levelOf(0)).toEqual({ level: 1, xp: 0, xpMax: 100 })
    expect(levelOf(245)).toEqual({ level: 3, xp: 45, xpMax: 100 })
    expect(levelOf(-5).level).toBe(1)
  })
})

describe('statut des collègues', () => {
  const daily = [{ day: 0, start: 570, duration: 15, attendees: ['dev', 'qa'] as const }]
  it('en réunion pendant une réunion du calendrier', () => {
    expect(memberStatus('dev', 'dev', 0, 575, daily)).toBe('reunion')
    expect(memberStatus('dev', 'dev', 1, 575, daily)).not.toBe('reunion')
  })
  it('déterministe : même entrée, même statut', () => {
    const a = [0, 1, 2].map((d) => memberStatus('po', 'po', d, 640, []))
    const b = [0, 1, 2].map((d) => memberStatus('po', 'po', d, 640, []))
    expect(a).toEqual(b)
  })
  it('varie au fil de la journée', () => {
    const seen = new Set<string>()
    for (let m = 9 * 60; m < 18 * 60; m += 20) seen.add(memberStatus('qa', 'qa', 0, m, []))
    expect(seen.size).toBeGreaterThan(2)
  })
})

describe('énergie et stress', () => {
  it("l'énergie baisse au travail et remonte au repos", () => {
    const work = stepVitals(START_VITALS, 10, { resting: false, unread: 0, meetingSoon: false })
    expect(work.energy).toBeLessThan(START_VITALS.energy)
    const rest = stepVitals(work, 10, { resting: true, unread: 0, meetingSoon: false })
    expect(rest.energy).toBeGreaterThan(work.energy)
  })
  it('les mails non lus font monter le stress, progressivement', () => {
    const v = stepVitals(START_VITALS, 5, { resting: false, unread: 6, meetingSoon: false })
    expect(v.stress).toBe(25)
  })
  it('reste dans 0..100', () => {
    let v = { energy: 99, stress: 1 }
    for (let i = 0; i < 20; i++) v = drinkCoffee(v)
    expect(v.energy).toBe(100)
    expect(v.stress).toBeLessThanOrEqual(100)
  })
})

describe('divers', () => {
  it('éclaircit une couleur', () => {
    expect(lighten('#000000', 0.5)).toBe('#808080')
    expect(lighten('#ffffff', 0.3)).toBe('#ffffff')
  })
  it('couleur de progression', () => {
    expect(progressColor(0)).toBe('warn')
    expect(progressColor(0.3)).toBe('accent')
    expect(progressColor(0.75)).toBe('ok')
  })
})
