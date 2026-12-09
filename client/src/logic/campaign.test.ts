import { describe, expect, it } from 'vitest'
import { LOTS } from '@/data/project/lots'
import { MISSIONS } from '@/data/campaign/missions'
import { checksScore, scoreAnswer, shuffledIndexes, specFlaws, stars, type Ctx } from './campaign'
import { buildSpec, perfectSpecDraft, RAW_FORMULATION } from './project'

const lot = LOTS.find((l) => l.id === 'etudiant')!
const ctx = {} as Ctx

describe('moteur de la campagne', () => {
  it('relecture croisée : une spec parfaite n’a aucun défaut, chaque défaut se repère', () => {
    expect(specFlaws(lot, buildSpec(lot, perfectSpecDraft(lot)))).toEqual([])
    const d = perfectSpecDraft(lot)
    d.formulations[2] = RAW_FORMULATION // R2 laissée floue (« vérifier qu'ils sont étudiants »)
    expect(specFlaws(lot, buildSpec(lot, d))).toEqual(['vague'])
    const e = perfectSpecDraft(lot)
    e.exemples[2] = '360'
    expect(specFlaws(lot, buildSpec(lot, e))).toEqual(['exemple'])
    const f = perfectSpecDraft(lot)
    f.classes[3] = 'contexte' // le plafond n'est plus une règle
    expect(specFlaws(lot, buildSpec(lot, f))).toEqual(['manquante'])
    const h = perfectSpecDraft(lot)
    h.classes[7] = 'regle' // la remise enseignants écrite comme règle
    expect(specFlaws(lot, buildSpec(lot, h))).toContain('hors')
  })

  it('notes : questions (une hors sujet coûte), cases à cocher, étoiles', () => {
    const ui = MISSIONS[0]!.tasks.find((t) => t.id === '2.2')!.ui!
    expect(scoreAnswer(ui, [0, 1, 2], ctx)).toBe(1)
    expect(scoreAnswer(ui, [0, 1, 3], ctx)).toBeCloseTo(0.5)
    expect(scoreAnswer(ui, [3, 5, 4], ctx)).toBe(0)
    expect(checksScore([{ good: true }, { good: false }], [0])).toBe(1)
    expect(checksScore([{ good: true }, { good: false }], [1])).toBe(0)
    expect([stars(false, 100), stars(true, 30), stars(true, 60), stars(true, 85)]).toEqual([0, 1, 2, 3])
  })

  it('les options sont mélangées de façon stable, et chaque mission vaut 100 points', () => {
    expect(shuffledIndexes('1.2', 3)).toEqual(shuffledIndexes('1.2', 3))
    expect([...shuffledIndexes('1.2', 3)].sort()).toEqual([0, 1, 2])
    for (const m of MISSIONS) {
      expect(m.groups.reduce((a, g) => a + g.points, 0)).toBe(100)
      // Chaque livrable a au moins une tâche notée, chaque id est unique.
      for (const g of m.groups) expect(m.tasks.some((t) => t.group === g.id)).toBe(true)
      expect(new Set(m.tasks.map((t) => t.id)).size).toBe(m.tasks.length)
      expect(m.tasks.at(-1)?.ui?.type).toBe('bilan')
    }
  })
})
