import { describe, expect, it } from 'vitest'
import { LOTS } from '@/data/project/lots'
import { phpCall, runSuite } from '@/php/harness'
import { nodePhp } from '@/php/nodeRunner'
import {
  acceptanceCases, buildSpec, buildStory, criteriaOptions, emptySpec, mutantFiles, parseValue, perfectSpecDraft, qaCaseToPhp,
  referenceFiles, specComplete, stubSource, testFileSource,
} from './project'

describe('lots du projet (vérifiés en PHP)', () => {
  for (const lot of LOTS) {
    // Chaque lot est vérifié sur la référence de tous les lots d'origine, son fichier dans sa propre version.
    const ref = referenceFiles(LOTS, lot)
    describe(`${lot.key} ${lot.titre}`, () => {
      it('la référence passe les tests du client et les exemples de la spec', async () => {
        const acc = await runSuite(nodePhp, ref, acceptanceCases(lot))
        expect(acc.load).toBeNull()
        expect(acc.cases.filter((c) => !c.ok)).toEqual([])
        const ex = await runSuite(
          nodePhp,
          ref,
          lot.rules.map((r) => ({ id: r.id, expr: phpCall(lot.code.fn, r.exemple.args), expected: r.exemple.attendu })),
        )
        expect(ex.cases.filter((c) => !c.ok)).toEqual([])
      })

      it('chaque mutant est détecté par les tests du client', async () => {
        for (const m of lot.mutants) {
          const r = await runSuite(nodePhp, mutantFiles(LOTS, lot, m), acceptanceCases(lot))
          expect(r.load).toBeNull()
          expect(r.cases.some((c) => !c.ok), m).toBe(true)
        }
      })

      it.skipIf(!!lot.evolves)('le squelette échoue et ne casse pas les autres fichiers', async () => {
        const files = { ...ref, [lot.code.file]: stubSource(lot) }
        const r = await runSuite(nodePhp, files, acceptanceCases(lot))
        expect(r.load).toBeNull()
        expect(r.cases.every((c) => !c.ok && c.error?.includes('À implémenter'))).toBe(true)
      })

      it.runIf(!!lot.evolves)('évolution : même contrat que le lot d’origine, et le code d’avant échoue aux tests du client', async () => {
        const parent = LOTS.find((l) => l.id === lot.evolves)!
        expect(parent, lot.evolves).toBeTruthy()
        expect(parent.evolves).toBeUndefined()
        expect(lot.code).toEqual(parent.code)
        expect(lot.team).toBe(parent.team)
        const r = await runSuite(nodePhp, referenceFiles(LOTS), acceptanceCases(lot))
        expect(r.load).toBeNull()
        expect(r.cases.some((c) => !c.ok)).toBe(true)
      })

      it('une spec parfaite vaut 100 % et la story juste aussi', () => {
        const d = perfectSpecDraft(lot)
        expect(specComplete(lot, d)).toBe(true)
        const spec = buildSpec(lot, d)
        expect(spec.score).toBe(1)
        const opts = criteriaOptions(lot, spec)
        const story = buildStory(lot, spec, {
          role: lot.story.roles[0]!, action: lot.story.actions[0]!, benefice: lot.story.benefices[0]!,
          criteres: opts.map((o, i) => (o.good ? i : -1)).filter((i) => i >= 0), estimation: lot.complexite,
        })
        expect(story.score).toBe(1)
      })
    })
  }
})

describe('notation sans correction', () => {
  const lot = LOTS.find((l) => l.id === 'livraison')!

  it('une spec bâclée a un score bas, une règle oubliée disparaît de la spec', () => {
    const d = perfectSpecDraft(lot)
    d.classes[1] = 'contexte' // la règle des 50 € passe en contexte
    d.formulations[2] = 'r2:1' // formulation vague
    d.exemples[0] = '4.90'
    const spec = buildSpec(lot, d)
    expect(spec.score).toBeLessThan(0.75)
    expect(spec.regles.some((r) => r.text.includes('50,00 €') && r.text.includes('supérieur ou égal'))).toBe(false)
  })

  it('un brouillon vide n’est pas publiable', () => {
    expect(specComplete(lot, emptySpec(lot))).toBe(false)
  })

  it('les saisies de la QA deviennent des appels PHP', () => {
    const cmd = LOTS.find((l) => l.id === 'commande')!
    expect(parseValue('lignes', '20x2; 4,5 x 1')).toEqual({ ok: true, value: [{ prix: 20, qte: 2 }, { prix: 4.5, qte: 1 }] })
    expect(parseValue('int', '2.5').ok).toBe(false)
    expect(qaCaseToPhp(cmd, { id: 'c1', args: ['20x2', 'PROMO10'], expected: '48,10' })).toEqual({
      id: 'c1', expr: "totalCommande([['prix' => 20, 'qte' => 2]], 'PROMO10')", expected: 48.1,
    })
    expect(qaCaseToPhp(cmd, { id: 'c1', args: ['vingt', ''], expected: '1' })).toBeNull()
    expect(testFileSource(cmd, [{ id: 'c1', args: ['20x2', ''], expected: '52.9' }], 'Julie Roux')).toContain(
      "$this->assertEquals(52.9, totalCommande([['prix' => 20, 'qte' => 2]], ''));",
    )
  })
})
