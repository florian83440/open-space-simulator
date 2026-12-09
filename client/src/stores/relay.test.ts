import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { setPhpRunner } from '@/php/active'
import { nodePhp } from '@/php/nodeRunner'
import { RELAY_DELAY } from '@/logic/relay'
import { useClockStore } from './clock'
import { useCodeStore } from './code'
import { useGameStore } from './game'
import { useProjectStore } from './project'

/** Avance l'horloge réelle et laisse tourner la surveillance des lots (toutes les 2 s). */
async function wait(seconds: number) {
  const clock = useClockStore()
  for (let s = 0; s < seconds; s += 2) {
    clock.advance(2)
    await nextTick()
  }
}

describe('départ scripté et relais des collègues', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setPhpRunner(nodePhp)
  })

  it('chaque rôle d’équipe a du travail dès la première minute', () => {
    const project = useProjectStore()
    expect(project.stages).toMatchObject({ remise: 'pret', livraison: 'pret', codepostal: 'spec', commande: 'spec', fidelite: 'besoin', stock: 'besoin' })
    for (const team of ['a', 'b'] as const)
      for (const role of ['ba', 'po', 'dev', 'qa'] as const) expect(project.todoFor(role, team).length, `${role}:${team}`).toBeGreaterThan(0)
  })

  it('un rôle sans joueur est relayé vite, celui du joueur lui laisse le temps', async () => {
    const game = useGameStore()
    game.selectRole('dev')
    game.selectTeam('a')
    const project = useProjectStore()
    const code = useCodeStore()

    // Pas de PO dans l'équipe : son collègue envoie la story de TS-62 au sprint.
    await wait(4)
    expect(project.relayInfo('codepostal')).toMatchObject({ role: 'po', step: 'story' })
    await wait(RELAY_DELAY.absent + 2)
    expect(project.stages.codepostal).toBe('pret')
    expect(project.contrib.po ?? 0).toBe(0) // le travail du PNJ ne rapporte pas de points

    // Le code attend le Dev, qui est là : il a 5 minutes avant que son collègue ne s'en charge.
    await wait(4)
    const info = project.relayInfo('codepostal')!
    expect(info).toMatchObject({ role: 'dev', step: 'code' })
    expect(info.left).toBeGreaterThan(RELAY_DELAY.present - 10)
    await wait(RELAY_DELAY.absent + 2)
    expect(project.isImplemented(project.byId('codepostal'), code.committed)).toBe(false)
    await wait(RELAY_DELAY.present)
    await vi.waitFor(() => expect(project.isImplemented(project.byId('codepostal'), code.committed)).toBe(true))

    // La QA, absente, fait passer la recette des exemples de la spec sur le code du collègue.
    await wait(RELAY_DELAY.absent + 6)
    await vi.waitFor(() => expect(['valide', 'livre']).toContain(project.stages.codepostal), { timeout: 30_000 })
  }, 120_000)
})
