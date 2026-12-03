import { describe, expect, it } from 'vitest'
import { getRole } from '@/data/roles'
import { arrived, nextLine, seated, WELCOME_START, welcomeLines, type WelcomeState } from './welcome'

const dev = getRole('dev')

describe('accueil du premier jour', () => {
  it('déroule accueil → suivre, attend l’arrivée à l’écran, puis écran → poste → fini', () => {
    let s: WelcomeState = WELCOME_START
    for (let i = 0; i < welcomeLines('accueil', dev).length; i++) s = nextLine(s, dev)
    expect(s.step).toBe('suivre')
    expect(nextLine(s, dev)).toEqual(s) // il faut suivre Claire
    s = arrived(s)
    expect(s.step).toBe('ecran')
    for (let i = 0; i < welcomeLines('ecran', dev).length; i++) s = nextLine(s, dev)
    expect(s.step).toBe('poste')
    for (let i = 0; i < welcomeLines('poste', dev).length; i++) s = nextLine(s, dev)
    expect(s.step).toBe('fini')
  })
  it('s’asseoir termine l’accueil à tout moment', () => {
    expect(seated(WELCOME_START).step).toBe('fini')
  })
  it('parle du rôle du joueur', () => {
    expect(welcomeLines('accueil', dev).join(' ')).toContain('Développeur')
  })
})
