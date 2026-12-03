import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { LOTS } from '@/data/project/lots'
import { criteriaOptions, perfectSpecDraft, POINTS, stubSource } from '@/logic/project'
import { setPhpRunner } from '@/php/active'
import { nodePhp } from '@/php/nodeRunner'
import { useCodeStore } from './code'
import { useDocsStore } from './docs'
import { useGameStore } from './game'
import { useJiraStore } from './jira'
import { useMailStore } from './mail'
import { useProjectStore } from './project'

const lot = LOTS.find((l) => l.id === 'livraison')!

describe('chaîne complète d’un lot (BA → PO → Dev + QA → DevOps), en vrai PHP', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setPhpRunner(nodePhp)
  })

  it('chaque rôle fait avancer le lot ; le client juge la production', async () => {
    const game = useGameStore()
    const project = useProjectStore()
    const code = useCodeStore()
    const jira = useJiraStore()
    const docs = useDocsStore()
    const mail = useMailStore()

    // Départ : TS-44 en cours, deux demandes du client chez le BA et le PO.
    expect(project.stages.remise).toBe('pret')
    expect(project.stages.livraison).toBe('besoin')
    expect(project.stages.codepostal).toBe('besoin')
    expect(project.stages.commande).toBe('attente')
    game.selectRole('ba')
    expect(mail.mails.some((m) => m.subject.includes('TS-61'))).toBe(true)

    // BA : publie la spec → page Confluence, demande suivante débloquée.
    Object.assign(project.specDraft('livraison'), perfectSpecDraft(lot))
    expect(project.publishSpec('livraison')?.score).toBe(1)
    expect(project.stages.livraison).toBe('spec')
    expect(docs.find('spec-livraison')?.html).toContain('supérieur ou égal à 50,00 €')
    expect(project.stages.commande).toBe('besoin')
    expect(project.contrib.ba).toBe(POINTS.spec)

    // PO : story prête → ticket Jira dans le sprint + squelette dans le dépôt.
    game.selectRole('po')
    const d = project.storyDraft('livraison')
    const opts = criteriaOptions(lot, project.specs.livraison!)
    Object.assign(d, {
      role: lot.story.roles[0], action: lot.story.actions[0], benefice: lot.story.benefices[0],
      criteres: opts.flatMap((o, i) => (o.good ? [i] : [])), estimation: lot.complexite,
    })
    expect(project.publishStory('livraison')?.score).toBe(1)
    expect(project.stages.livraison).toBe('pret')
    expect(jira.find('TS-61')?.sprint).toBe(true)
    expect(code.committed['src/Livraison.php']).toBe(stubSource(lot))

    // QA : écrit et publie sa recette pendant que le Dev code.
    game.selectRole('qa')
    const rows: [string, string][] = [['49,99', '4,90'], ['50', '0'], ['0', '0'], ['20', '4.9']]
    for (const [a, e] of rows) {
      project.addCase('livraison')
      const c = project.suite('livraison').at(-1)!
      c.args[0] = a
      c.expected = e
    }
    project.publishTests('livraison')
    expect(code.committed['tests/LivraisonTest.php']).toContain('fraisDePort(49.99)')
    await project.runQa('livraison')
    expect(project.qaRuns.livraison!.result.cases.every((c) => !c.ok)).toBe(true) // squelette
    expect(project.canValidate('livraison')).toBe(false)
    const bug = project.reportBug('livraison')!
    expect(jira.find(bug)?.assignee).toBe('dev')

    // Dev : écrit la fonction et la commite.
    game.selectRole('dev')
    code.edit(lot.code.file, `<?php\n${lot.reference}\n`)
    code.save(lot.code.file)
    expect(code.commit('feat(livraison): frais de port', 'Karim Benali', 'Lun. 10:00')).toBe(true)

    // QA : la recette passe → anomalie fermée, recette validée.
    game.selectRole('qa')
    await project.runQa('livraison')
    expect(project.lastRunGreen('livraison')).toBe(true)
    expect(jira.find(bug)?.status).toBe('done')
    const v = await project.validate('livraison')
    expect(v?.score).toBeGreaterThan(0.5)
    expect(project.stages.livraison).toBe('valide')

    // DevOps : mise en production. Le lot recetté est livré ; TS-44, encore buggé, part en incident.
    const before = project.score
    await project.onProduction({ ...code.committed })
    expect(project.stages.livraison).toBe('livre')
    expect(project.stages.remise).toBe('incident')
    expect(project.score - before).toBe(POINTS.livraison + POINTS.livraisonRecettee + POINTS.incident)
    expect(project.income).toBe(lot.valeur)
    game.selectRole('devops')
    expect(mail.mails.some((m) => m.subject === '[TS-44] Anomalie en production')).toBe(true)
  })

  it('le terminal et le pipeline jouent les recettes publiées sur le code donné', async () => {
    const project = useProjectStore()
    const code = useCodeStore()
    const runs = await project.runRecettes(code.committed)
    expect(runs.map((r) => r.className)).toEqual(['PanierTest'])
    expect(runs[0]!.result.cases.map((c) => c.ok)).toEqual([true, false])
  })
})
