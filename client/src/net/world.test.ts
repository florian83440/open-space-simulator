import { describe, expect, it } from 'vitest'
import { LOTS } from '@/data/project/lots'
import { perfectSpecDraft } from '@/logic/project'
import { nodePhp } from '@/php/nodeRunner'
import type { ServerMsg } from './protocol'
import { World } from './world'

describe('monde d’une partie en ligne (serveur)', () => {
  it('exécute les actions au nom du joueur, contrôle les droits et n’envoie à chacun que sa boîte', async () => {
    const effects: string[] = []
    const world = new World(nodePhp, {
      points: (team, pts) => effects.push(`points:${team}:${pts}`),
      notify: (team, roles, text) => effects.push(`notify:${team}:${roles?.join('+')}:${text}`),
    })
    const ba = { role: 'ba' as const, team: 'b' as const }
    const lot = LOTS.find((l) => l.id === 'livraison')!

    // Le BA de Courrier Sud ne peut pas publier la spec d'un lot de Vol de Nuit, le PO non plus.
    await expect(world.call({ role: 'ba', team: 'a' }, 'project', 'publishSpec', ['livraison'])).rejects.toThrow(/équipe/)
    await expect(world.call({ role: 'po', team: 'b' }, 'project', 'publishSpec', ['livraison'])).rejects.toThrow(/rôle/)
    expect(() => world.setDraft({ role: 'qa', team: 'b' }, 'project', 'specDrafts', 'livraison', {})).toThrow()
    await expect(world.call(ba, 'project', 'onProduction', [{}])).rejects.toThrow(/inconnue/)

    world.setDraft(ba, 'project', 'specDrafts', 'livraison', perfectSpecDraft(lot))
    const spec = (await world.call(ba, 'project', 'publishSpec', ['livraison'])) as { score: number }
    expect(spec.score).toBe(1)
    expect(effects.some((e) => e.startsWith('points:b:20'))).toBe(true)
    expect(effects.some((e) => e.startsWith('notify:b:po+qa+dev'))).toBe(true)

    const changes = world.flush()
    const stages = changes.find((c) => c.store === 'project' && c.key === 'stages')
    expect((stages?.value as Record<string, string>).livraison).toBe('spec')

    // Le nouveau mail du client (lot suivant de Vol de Nuit) n'est envoyé qu'aux boîtes concernées.
    const boxesFor = (msgs: ServerMsg[]) =>
      Object.keys((msgs.find((m) => m.t === 'state' && m.key === 'boxes') as { entries?: object } | undefined)?.entries ?? {})
    expect(boxesFor(World.messagesFor(changes, { role: 'ba', team: 'b' }))).toEqual(['ba:b'])
    expect(boxesFor(World.messagesFor(changes, { role: 'ba', team: 'a' }))).toEqual([])
    expect(World.messagesFor(world.flush(), ba)).toEqual([])

    // Instantané d'un joueur : sa boîte seulement, mais tout l'état du projet.
    const snapPo = world.snapshotFor({ role: 'po', team: 'b' })
    expect(Object.keys(snapPo.mail!.boxes as object)).toEqual(['po:b'])
    expect((snapPo.project!.specs as Record<string, unknown>).livraison).toBeTruthy()
    expect(world.stats().stages.livraison).toBe('spec')
  }, 60_000)
})
