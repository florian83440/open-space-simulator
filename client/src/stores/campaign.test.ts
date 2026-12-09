import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { LOTS } from '@/data/project/lots'
import { setCampaign, type MissionId } from '@/logic/campaign'
import { perfectSpecDraft, perfectStoryDraft, RAW_FORMULATION } from '@/logic/project'
import { ROOMS, useCalendarStore } from './calendar'
import { useCampaignStore } from './campaign'
import { useClockStore } from './clock'
import { useDocsStore } from './docs'
import { useGameStore } from './game'
import { useGlpiStore } from './glpi'
import { useJiraStore } from './jira'
import { useMailStore } from './mail'
import { useProjectStore } from './project'
import { useWelcomeStore } from './welcome'
import type { RoleId } from '@/data/roles'

const lot = LOTS.find((l) => l.id === 'etudiant')!
const tick = () => nextTick()

function start(m: MissionId) {
  setCampaign(m)
  setActivePinia(createPinia())
  const project = useProjectStore()
  const camp = useCampaignStore()
  return { camp, project, game: useGameStore(), welcome: useWelcomeStore(), mail: useMailStore(), calendar: useCalendarStore(), clock: useClockStore() }
}

/** Joue l'intégration de Claire jusqu'à la place dans l'open space. */
async function briefing(s: ReturnType<typeof start>) {
  while (s.welcome.state.step !== 'poste') s.welcome.next()
  s.welcome.seat()
  s.welcome.leave()
  while (s.welcome.active) s.welcome.next()
  s.game.seat = { kind: 'desk', place: 'Courrier Sud' }
  await tick()
}

/** Ouvre (lit) le mail dont le sujet contient `match`, dans la boîte du rôle. */
async function read(s: ReturnType<typeof start>, role: RoleId, match: string) {
  s.game.selectRole(role)
  await tick()
  const m = s.mail.mails.find((x) => x.subject.includes(match))
  expect(m, `mail « ${match} » chez ${role}`).toBeTruthy()
  s.mail.markRead(m!.id)
  await tick()
}

async function answer(s: ReturnType<typeof start>, role: RoleId, id: string, a?: unknown) {
  s.game.selectRole(role)
  await tick()
  expect(s.camp.current?.id).toBe(id)
  s.camp.submit(id, a)
  await tick()
}

describe('campagne', () => {
  beforeEach(() => setCampaign(null))
  afterEach(() => setCampaign(null))

  it('jeu libre : le lot de la campagne n’existe pas, la mission est inactive', () => {
    setActivePinia(createPinia())
    const project = useProjectStore()
    expect(project.lots.some((l) => l.campaign)).toBe(false)
    expect(project.stages.etudiant).toBe('attente')
    expect(useCampaignStore().active).toBe(false)
  })

  it('mission 1 (BA + PO) jouée parfaitement : 100 / 100, trois étoiles', async () => {
    const s = start('m1')
    expect(s.project.lots.map((l) => l.key)).toEqual(['TS-70'])
    expect(s.project.stages.etudiant).toBe('besoin')
    expect(s.clock.paused).not.toBeNull()
    expect(s.camp.current?.id).toBe('0.1')

    await briefing(s)
    expect(s.camp.current?.id).toBe('1.1')
    expect(s.camp.otherRole).toBe('ba') // en solo, on commence… le jeu le propose
    await read(s, 'ba', '[TS-70]')
    // La réponse au client se fait sous le mail (Outlook).
    expect(s.camp.replyTaskFor('[TS-70] Une offre pour la rentrée')?.id).toBe('1.2')
    await answer(s, 'ba', '1.2', 0)
    await read(s, 'po', '[TS-70]')
    s.calendar.add({ title: 'Atelier client — Remise étudiante', type: 'cadrage', day: 1, start: 600, duration: 60, room: ROOMS[0], attendees: ['ba', 'po'], organizer: 'po', team: 'a' })
    await tick()

    // Acte 2 : l'horloge saute au matin de l'atelier, 5 min avant.
    expect(s.camp.current?.id).toBe('2.1')
    expect([s.clock.day, s.clock.minutes]).toEqual([1, 595])
    s.game.seat = { kind: 'meeting', place: 'Salle de réunion 1' }
    await tick()
    await answer(s, 'ba', '2.2', [0, 1, 2])
    await answer(s, 'po', '2.3', [0, 1])
    await answer(s, 'ba', '2.4')
    expect(useDocsStore().find('cr-atelier-ts70')?.html).toContain('30 €')

    // Acte 3 : la spec dans l'atelier du BA, puis la relecture du PO.
    Object.assign(s.project.specDraft('etudiant'), perfectSpecDraft(lot))
    s.project.publishSpec('etudiant')
    await tick()
    expect(s.camp.current?.id).toBe('3.5')
    await answer(s, 'po', '3.5', 4) // « rien à signaler » : la spec est parfaite

    await answer(s, 'po', '4.0')
    Object.assign(s.project.storyDraft('etudiant'), perfectStoryDraft(lot, s.project.specs.etudiant!))
    s.project.publishStory('etudiant')
    await tick()
    await answer(s, 'po', '4.2', ['TS-70', 'TS-62', 'TS-64', 'TS-72', 'TS-73', 'TS-74'])

    // Acte 5 : Marc relance le PO, qui répond sous son mail.
    expect([s.clock.day, s.clock.minutes]).toEqual([2, 840])
    await read(s, 'po', 'où en est-on')
    await answer(s, 'po', '5.1', 0)
    expect(s.camp.current?.id).toBe('5.2')
    await answer(s, 'po', '5.2')
    expect(s.camp.complete).toBe(true)
    expect(s.camp.score).toBe(100)
    expect(s.camp.results.m1).toMatchObject({ score: 100, stars: 3, estimation: 5 })
  })

  it('mission 1 bâclée : validée mais avec un score bas, sans jamais dire la bonne réponse', async () => {
    const s = start('m1')
    await briefing(s)
    await read(s, 'ba', '[TS-70]')
    await answer(s, 'ba', '1.2', 2)
    await read(s, 'po', '[TS-70]')
    s.calendar.add({ title: 'Atelier', type: 'autre', day: 3, start: 900, duration: 60, room: 'Visio', attendees: ['ba'], organizer: 'po', team: 'a' })
    await tick()
    s.game.seat = { kind: 'meeting', place: 'Salle de réunion 1' }
    await tick()
    await answer(s, 'ba', '2.2', [3, 5, 4])
    await answer(s, 'po', '2.3', [3, 4])
    await answer(s, 'ba', '2.4')
    const d = s.project.specDraft('etudiant')
    d.classes = lot.mail.sentences.map(() => 'regle')
    d.formulations = Object.fromEntries(lot.mail.sentences.map((_, i) => [i, RAW_FORMULATION]))
    d.exemples = lot.rules.map(() => '1')
    s.project.publishSpec('etudiant')
    await tick()
    await answer(s, 'po', '3.5', 4) // « rien à signaler » alors que la spec a des défauts
    await answer(s, 'po', '4.0')
    Object.assign(s.project.storyDraft('etudiant'), { role: lot.story.roles[1], action: lot.story.actions[1], benefice: lot.story.benefices[1], criteres: [0], estimation: 1 })
    s.project.publishStory('etudiant')
    await tick()
    await answer(s, 'po', '4.2', ['TS-74', 'TS-73', 'TS-72', 'TS-64', 'TS-62', 'TS-70'])
    await read(s, 'po', 'où en est-on')
    await answer(s, 'po', '5.1', 2)
    await answer(s, 'po', '5.2')
    expect(s.camp.complete).toBe(true)
    expect(s.camp.score).toBeLessThan(40)
    expect(s.camp.results.m1?.stars).toBe(1)
  })

  it('mission 2 (SM + PO) jouée parfaitement : 100 / 100, sprint démarré, obstacle levé', async () => {
    const s = start('m2')
    expect(s.project.stages.etudiant).toBe('attente')
    expect(useJiraStore().find('TS-71')?.sprint).toBe(false)
    // Plus de sprint planning du jeu libre dans l'agenda : c'est le SM qui l'organise.
    expect(s.calendar.events.some((e) => e.type === 'planning')).toBe(false)
    await briefing(s)
    await read(s, 'sm', 'Sprint 12')
    s.calendar.add({ title: 'Daily', type: 'daily', repeat: 'daily', day: 0, start: 570, duration: 15, room: ROOMS[1], attendees: ['ba', 'po', 'sm', 'dev', 'dba', 'qa'], organizer: 'sm', team: 'a' })
    await tick()
    s.calendar.add({ title: 'Sprint planning', type: 'planning', day: 0, start: 630, duration: 90, room: ROOMS[0], attendees: ['po', 'sm', 'dev', 'dba', 'qa'], organizer: 'sm', team: 'a' })
    await tick()
    await answer(s, 'po', '1.4', [0, 0, 0, 0, 0, 1, 1])
    await answer(s, 'po', '1.5', ['TS-71', 'TS-70', 'TS-62', 'TS-64', 'TS-72', 'TS-73', 'TS-74'])

    expect([s.clock.day, s.clock.minutes]).toEqual([0, 625])
    s.game.seat = { kind: 'meeting', place: 'Salle de réunion 1' }
    await tick()
    await answer(s, 'sm', '2.2', 18)
    await answer(s, 'po', '2.3', 0)
    await answer(s, 'po', '2.4', ['TS-71', 'TS-70', 'TS-62', 'TS-64'])
    await answer(s, 'sm', '2.5')
    expect(useJiraStore().sprintOf('a').map((i) => i.key)).toEqual(expect.arrayContaining(['TS-71', 'TS-70', 'TS-62', 'TS-64']))

    // Daily le mardi, à l'heure choisie par le SM.
    expect([s.clock.day, s.clock.minutes]).toEqual([1, 570])
    await answer(s, 'sm', '3.1', { order: ['dev', 'dba', 'qa', 'ba', 'po'], choice: 1, report: [0, 1, 2] })
    await answer(s, 'sm', '4.1', [0, 0])
    const ticket = useGlpiStore().tickets.find((t) => t.title.includes('Karim'))
    expect(ticket?.status).toBe('solved')
    await answer(s, 'sm', '4.2')
    await answer(s, 'po', '4.3', 0)
    await read(s, 'sm', 'Remise enseignants vite fait')
    await answer(s, 'sm', '4.5', 0)
    await read(s, 'po', 'TR : Remise enseignants')
    await answer(s, 'po', '4.6', 0)
    expect(s.clock.day).toBe(4)
    await answer(s, 'sm', '5.1', 0) // sprint à la capacité, obstacle levé vite : on tient l'objectif
    await answer(s, 'sm', '5.3', [0, 1, 2, 3, 3])
    await answer(s, 'sm', '5.4', 0)
    expect(useDocsStore().find('retro-sprint12')?.html).toContain('Julie et Léa')
    await answer(s, 'sm', '5.5')
    expect(s.camp.complete).toBe(true)
    expect(s.camp.score).toBe(100)
  })

  it('mission 2 : un sprint surchargé rend « oui, on tient » faux au point d’avancement', async () => {
    const s = start('m2')
    await briefing(s)
    await read(s, 'sm', 'Sprint 12')
    s.calendar.add({ title: 'Daily', type: 'daily', day: 0, start: 600, duration: 60, room: ROOMS[1], attendees: ['dev'], organizer: 'sm', team: 'a' })
    await tick()
    s.calendar.add({ title: 'Planning', type: 'planning', day: 0, start: 630, duration: 60, room: ROOMS[0], attendees: ['po'], organizer: 'sm', team: 'a' })
    await tick()
    await answer(s, 'po', '1.4', [0, 0, 0, 0, 0, 0, 0])
    await answer(s, 'po', '1.5', ['TS-70', 'TS-62', 'TS-64', 'TS-72', 'TS-73', 'TS-74', 'TS-71'])
    s.game.seat = { kind: 'meeting', place: 'Salle de réunion 1' }
    await tick()
    await answer(s, 'sm', '2.2', 30)
    await answer(s, 'po', '2.3', 2)
    await answer(s, 'po', '2.4', ['TS-70', 'TS-62', 'TS-64', 'TS-72', 'TS-73', 'TS-71'])
    await answer(s, 'sm', '2.5')
    await answer(s, 'sm', '3.1', { order: ['dev', 'dba', 'qa', 'ba', 'po'], choice: 0, report: [3, 4] })
    await answer(s, 'sm', '4.1', [1, 2])
    expect(useGlpiStore().tickets.find((t) => t.title.includes('Karim'))?.group).toBe('support')
    await answer(s, 'sm', '4.2')
    await answer(s, 'po', '4.3', 1)
    await read(s, 'sm', 'Remise enseignants vite fait')
    await answer(s, 'sm', '4.5', 1)
    await read(s, 'po', 'TR : Remise enseignants')
    await answer(s, 'po', '4.6', 2)
    await answer(s, 'sm', '5.1', 0)
    expect(s.camp.progress['5.1']?.score).toBe(0)
    await answer(s, 'sm', '5.3', [3, 3, 3, 0, 0])
    await answer(s, 'sm', '5.4', 2)
    await answer(s, 'sm', '5.5')
    expect(s.camp.score).toBeLessThan(40)
  })
})
