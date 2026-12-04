import { describe, expect, it } from 'vitest'
import { getRole, ROLES } from '@/data/roles'
import { leftDesk, LOT_CHAIN, mayUseOnboardingDesk, nextLine, partners, seated, SUPPORT_CHAIN, WELCOME_START, welcomeLines, type WelcomeState } from './welcome'

const dev = getRole('dev')

const readAll = (s: WelcomeState) => {
  for (let i = 0; i < welcomeLines(s.step, dev).length; i++) s = nextLine(s, dev)
  return s
}

describe('intégration du premier jour', () => {
  it('déroule accueil → projet → poste, attend l’assise, puis la fermeture du poste, puis départ → fini', () => {
    let s = readAll(WELCOME_START)
    expect(s.step).toBe('projet')
    s = readAll(s)
    expect(s.step).toBe('poste')
    expect(nextLine(s, dev)).toEqual(s) // il faut s'asseoir
    s = seated(s)
    expect(s.step).toBe('decouverte')
    expect(nextLine(s, dev)).toEqual(s) // il faut refermer le poste
    s = leftDesk(s)
    expect(s.step).toBe('depart')
    s = readAll(s)
    expect(s.step).toBe('fini')
  })
  it('le poste de la salle ne se prend qu’après les explications', () => {
    expect(mayUseOnboardingDesk(WELCOME_START)).toBe(false)
    expect(mayUseOnboardingDesk({ step: 'projet', line: 2 })).toBe(false)
    expect(mayUseOnboardingDesk({ step: 'poste', line: 0 })).toBe(true)
    expect(seated(WELCOME_START)).toEqual(WELCOME_START)
    expect(leftDesk(WELCOME_START)).toEqual(WELCOME_START)
  })
  it('parle du rôle, de sa place dans la chaîne et de l’espace du joueur', () => {
    expect(welcomeLines('accueil', dev).join(' ')).toContain('Développeur')
    expect(welcomeLines('projet', dev).join(' ')).toContain('fonction PHP')
    expect(welcomeLines('depart', dev, 'b').join(' ')).toContain('Vol de Nuit')
  })
  it('chaque rôle est sur le tableau : une étape de la chaîne ou en appui', () => {
    for (const r of ROLES) {
      const onChain = LOT_CHAIN.some((s) => s.who.includes(r.id)) || SUPPORT_CHAIN.includes(r.id)
      expect(onChain, r.id).toBe(true)
      expect(welcomeLines('projet', r).every((l) => l.length > 0), r.id).toBe(true)
      expect(partners(r.id), r.id).not.toBe('')
    }
  })
})
