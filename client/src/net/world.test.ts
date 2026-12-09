import { describe, expect, it } from 'vitest'
import { setScriptedStart } from '@/logic/relay'
import { LOTS } from '@/data/project/lots'
import { perfectSpecDraft } from '@/logic/project'
import { nodePhp } from '@/php/nodeRunner'
import type { ServerMsg } from './protocol'
import { World } from './world'
import { newSession } from '@/logic/network/cli'
import { allRestored } from '@/logic/network/floor'
import { setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useClockStore } from '@/stores/clock'
import { attackDef } from '@/logic/attacks'
import type { AttackRun } from '@/stores/attack'

describe('monde d’une partie en ligne (serveur)', () => {
  it('exécute les actions au nom du joueur, contrôle les droits et n’envoie à chacun que sa boîte', async () => {
    const effects: string[] = []
    setScriptedStart(false) // TS-61 part de la demande du client
    const world = new World(nodePhp, {
      points: (team, pts) => effects.push(`points:${team}:${pts}`),
      notify: (team, roles, text) => effects.push(`notify:${team}:${roles?.join('+')}:${text}`),
      rolePoints: (role, pts) => effects.push(`role:${role}:${pts}`),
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
    setScriptedStart(true)
  }, 60_000)

  it('incident réseau : déclenché par l’enseignant, escaladé par le support, réparé et clos par l’Admin', async () => {
    const effects: string[] = []
    const world = new World(nodePhp, {
      points: () => {},
      notify: (_t, roles, text) => effects.push(`notify:${roles?.join('+')}:${text}`),
      rolePoints: (role, pts) => effects.push(`role:${role}:${pts}`),
    })
    world.system('trigger', 'port-shutdown')
    const inc = world.stats().incident!
    expect(inc.cible).toMatch(/Îlot/)
    expect(effects.some((e) => e.startsWith('notify:support'))).toBe(true)
    const support = { role: 'support' as const, team: 'a' as const }
    const admin = { role: 'admin' as const, team: 'a' as const }
    await expect(world.call(support, 'incident', 'cli', ['enable', newSession()])).rejects.toThrow(/rôle/)
    await expect(world.call(admin, 'incident', 'escalate', ['ilot', 'x'])).rejects.toThrow(/rôle/)
    expect(await world.call(support, 'incident', 'escalate', ['ilot', 'Tous les postes de l’îlot en 169.254'])).toBeGreaterThan(0)
    const i = Number(/Îlot (\d)/.exec(inc.cible)![1]) - 1
    let ses = newSession()
    for (const l of ['enable', 'conf t', `interface gi0/${i + 1}`, 'no shutdown', 'end', 'write memory'])
      ses = ((await world.call(admin, 'incident', 'cli', [l, ses])) as { session: typeof ses }).session
    const snap = world.snapshotFor(admin)
    expect(allRestored(snap.incident!.sw as never)).toBe(true)
    const r = (await world.call(admin, 'incident', 'close', ['no shutdown sur le port de l’îlot'])) as { ok: number; total: number }
    expect(r).toMatchObject({ ok: 4, total: 4 })
    expect(effects.some((e) => e.startsWith('role:admin:'))).toBe(true)
    expect(world.stats().incident).toBeNull()
    expect(world.stats().incidents[0]!.closedBy).toBeTruthy()
  }, 60_000)

  it('cyberattaque : lancée par l’enseignant, alerte dans le SIEM, close une fois par l’analyste', async () => {
    const effects: string[] = []
    const world = new World(nodePhp, {
      points: () => {},
      notify: (_t, roles, text) => effects.push(`notify:${roles?.join('+')}:${text}`),
      rolePoints: (role, pts) => effects.push(`role:${role}:${pts}`),
    })
    world.attack('trigger', 'sqli')
    expect(world.stats().attack?.alerted).toBe(false)
    const cyber = { role: 'cyber' as const, team: 'a' as const }
    const run = world.snapshotFor(cyber).attack!.current as AttackRun
    const answer = { kind: 'sqli', ip: run.ind.ip, user: run.ind.user, host: run.ind.host, actions: attackDef('sqli')!.expected.map((g) => g[0]) }
    // Pas de réponse avant l'alerte, et seulement par l'analyste.
    expect(await world.call(cyber, 'attack', 'respond', [answer, 'rapport'])).toBeNull()
    setActivePinia(world.pinia)
    useClockStore().advance(120)
    await nextTick()
    expect(world.stats().attack?.alerted).toBe(true)
    expect(effects.some((e) => e.startsWith('notify:cyber'))).toBe(true)
    await expect(world.call({ role: 'admin', team: 'a' }, 'attack', 'respond', [answer, 'x'])).rejects.toThrow(/rôle/)
    const r = (await world.call(cyber, 'attack', 'respond', [answer, 'Injection SQL bloquée'])) as { ok: number; total: number }
    expect(r.ok).toBe(r.total)
    expect(effects.some((e) => e.startsWith('role:cyber:40'))).toBe(true)
    expect(world.stats().attack).toBeNull()
    expect(world.stats().attacks[0]!.detail).toMatch(/points de contrôle/)
  }, 60_000)
})
