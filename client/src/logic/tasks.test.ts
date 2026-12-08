import { describe, expect, it } from 'vitest'
import { bankTasks, findTask, ROLE_INTRO, TASKS, tutoTasks } from '@/data/tasks'
import { ROLES } from '@/data/roles'
import { guideFor, type GuideInput } from './guide'
import { seededRng } from './random'
import { emptyAnswer, isComplete, parseCompleter, pickNext, scoreTask, type Answer, type Task } from './tasks'

/** Réponse parfaite construite à partir de la solution interne. */
function perfect(t: Task): Answer {
  switch (t.kind) {
    case 'trier':
      return { kind: 'trier', placed: t.items.map(([, c]) => c) }
    case 'ordonner':
      return { kind: 'ordonner', order: t.items.map((_, i) => i) }
    case 'composer':
      return { kind: 'composer', slots: t.slots.map((_, s) => t.pieces.findIndex(([, x]) => x === s)) }
    case 'completer':
      return { kind: 'completer', picks: parseCompleter(t.text).blanks.map(() => 0) }
    case 'choisir':
      return { kind: 'choisir', checked: [...t.answers] }
    case 'trouver':
      return { kind: 'trouver', picked: t.answer }
    case 'stories':
      return { kind: 'stories', rows: t.valid.map((v) => [...v] as [number, number, number]) }
  }
}

const ALL = Object.values(TASKS).flat()

describe('banques de tâches', () => {
  it('chaque rôle a une présentation, 2 tâches tuto et une banque', () => {
    for (const r of ROLES) {
      expect(ROLE_INTRO[r.id].presentation.length).toBeGreaterThan(40)
      expect(tutoTasks(r.id)).toHaveLength(2)
      expect(bankTasks(r.id).length).toBeGreaterThanOrEqual(8)
    }
  })

  it('identifiants uniques', () => {
    const ids = ALL.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(findTask(ids[0]!)).toBe(ALL[0])
  })

  it('chaque tâche est cohérente : la réponse parfaite vaut 100 %', () => {
    for (const t of ALL) {
      const a = perfect(t)
      expect(isComplete(t, a), t.id).toBe(true)
      expect(scoreTask(t, a).score, t.id).toBe(1)
    }
  })

  it('les tâches « composer » ont un emplacement pour chaque pièce attendue', () => {
    for (const t of ALL) if (t.kind === 'composer') t.slots.forEach((_, s) => expect(t.pieces.some(([, x]) => x === s), t.id).toBe(true))
  })
})

describe('barème (score sans correction)', () => {
  const trier = ALL.find((t) => t.kind === 'trier')!
  it('réponse vierge : incomplète', () => {
    expect(isComplete(trier, emptyAnswer(trier))).toBe(false)
  })
  it('ordonner : jamais déjà dans l’ordre au départ, ordre inversé = 0', () => {
    const t = ALL.find((x) => x.kind === 'ordonner' && x.items.length >= 3)!
    const a = emptyAnswer(t, seededRng(3))
    expect(a.kind === 'ordonner' && a.order.every((v, i) => v === i)).toBe(false)
    const rev: Answer = { kind: 'ordonner', order: t.kind === 'ordonner' ? t.items.map((_, i) => i).reverse() : [] }
    expect(scoreTask(t, rev).score).toBe(0)
  })
  it('choix multiple : une mauvaise case annule une bonne', () => {
    const t = ALL.find((x) => x.kind === 'choisir' && x.answers.length === 3)!
    if (t.kind !== 'choisir') throw new Error()
    const wrong = t.options.findIndex((_, i) => !t.answers.includes(i))
    const r = scoreTask(t, { kind: 'choisir', checked: [t.answers[0]!, t.answers[1]!, wrong] })
    expect(r.score).toBeCloseTo(1 / 3)
  })
  it('le détail ne cite jamais une bonne réponse', () => {
    for (const t of ALL) {
      const d = scoreTask(t, perfect(t)).detail
      expect(d.length).toBeLessThan(40)
    }
  })
  it('points : tuto 5 max, sinon selon la difficulté', () => {
    const tuto = ALL.find((t) => t.tuto)!
    expect(scoreTask(tuto, perfect(tuto)).pts).toBe(5)
    const hard = ALL.find((t) => !t.tuto && t.difficulte === 3)!
    expect(scoreTask(hard, perfect(hard)).pts).toBe(20)
  })
})

describe('tirage', () => {
  const pool = bankTasks('dev')
  it('difficulté croissante, sans répétition', () => {
    const done = new Set<string>()
    let last: string | null = null
    let prevD = 0
    for (let i = 0; i < pool.length; i++) {
      const t: Task = pickNext(pool, done, last, seededRng(i))!
      expect(done.has(t.id)).toBe(false)
      expect(t.difficulte).toBeGreaterThanOrEqual(prevD)
      prevD = t.difficulte
      done.add(t.id)
      last = t.id
    }
    expect(done.size).toBe(pool.length)
  })
})

describe('guide « Que faire ? »', () => {
  const base: GuideInput = {
    role: 'dev', pcOpen: false, pcApp: null, prompt: { label: '', can: false }, introSeen: false,
    tutoDone: 0, tutoTotal: 2, task: null, complete: false, validated: false,
  }
  it('debout : s’installer à un poste', () => {
    expect(guideFor(base).objectif).toContain('poste')
    expect(guideFor({ ...base, prompt: { label: 'Poste occupé', can: false } }).action).toContain('occupé')
  })
  it('poste ouvert : ouvrir « Mon poste », puis la présentation', () => {
    expect(guideFor({ ...base, pcOpen: true }).objectif).toContain('Mon poste')
    expect(guideFor({ ...base, pcOpen: true, pcApp: 'work' }).objectif).toContain('rôle')
  })
  it('en tâche : aide sur la forme, puis valider, puis suivante', () => {
    const s = { ...base, pcOpen: true, pcApp: 'work', introSeen: true, task: { kind: 'trier' as const, tuto: true } }
    expect(guideFor(s).objectif).toBe('Tâche tuto 1/2')
    expect(guideFor({ ...s, complete: true }).action).toContain('Valider')
    expect(guideFor({ ...s, complete: true, validated: true }).action).toContain('suivante')
  })
})

describe('guide « Que faire ? » : travail du projet', () => {
  const base: GuideInput = {
    role: 'dev', pcOpen: true, pcApp: 'work', prompt: { label: '', can: false }, introSeen: true,
    tutoDone: 0, tutoTotal: 2, task: null, complete: false, validated: false,
    todo: { text: 'Coder fraisDePort() — TS-61', app: 'code', appName: 'VS Code' },
  }
  it('pointe vers l’outil du rôle, puis explique la forme', () => {
    expect(guideFor(base).objectif).toBe('Coder fraisDePort() — TS-61')
    expect(guideFor(base).action).toContain('Ouvre VS Code')
    expect(guideFor({ ...base, pcApp: 'code' }).action).toContain('bon outil')
    expect(guideFor({ ...base, pcApp: 'code' }).comment.join(' ')).toContain('php -r')
  })
  it('une urgence passe avant le projet, une mission ordinaire après', () => {
    const urgent = { kind: 'incident-admin' as const, text: 'Rétablir le réseau', place: 'en salle serveurs', urgent: true }
    const ad = { kind: 'ad' as const, text: 'Annuaire : arrivée', app: 'ad', appName: 'Active Directory' }
    const g = guideFor({ ...base, role: 'admin', missions: [urgent, ad] })
    expect(g.objectif).toBe('Urgent : Rétablir le réseau')
    expect(g.action).toContain('salle serveurs')
    expect(g.comment.length).toBeGreaterThan(2)
    expect(guideFor({ ...base, missions: [ad] }).objectif).toBe('Coder fraisDePort() — TS-61')
    const solo = guideFor({ ...base, role: 'admin', todo: null, missions: [ad] })
    expect(solo.objectif).toBe('Annuaire : arrivée')
    expect(solo.action).toContain('Ouvre Active Directory')
  })
  it('un exercice d’entraînement en cours passe avant une mission ordinaire', () => {
    const ad = { kind: 'ad' as const, text: 'Annuaire : arrivée', app: 'ad', appName: 'Active Directory' }
    const g = guideFor({ ...base, role: 'admin', todo: null, missions: [ad], task: { kind: 'trier', tuto: false } })
    expect(g.objectif).toBe('Réalise ta tâche')
  })
  it('sans travail en attente : regarder le projet, aller voir l’équipe', () => {
    const g = guideFor({ ...base, todo: null })
    expect(g.objectif).toContain('Rien en attente')
    expect(g.etapes.at(-1)!.t).toContain('projet')
  })
})
