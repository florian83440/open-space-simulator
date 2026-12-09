import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LOTS } from '@/data/project/lots'
import { criteriaOptions, perfectSpecDraft, POINTS, stubSource } from '@/logic/project'
import { setScriptedStart } from '@/logic/relay'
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
  // On déroule un lot depuis la demande du client : sans les lots déjà avancés par les collègues.
  beforeEach(() => {
    setScriptedStart(false)
    setActivePinia(createPinia())
    setPhpRunner(nodePhp)
  })
  afterEach(() => setScriptedStart(true))

  it('chaque rôle fait avancer le lot ; le client juge la production', async () => {
    const game = useGameStore()
    const project = useProjectStore()
    const code = useCodeStore()
    const jira = useJiraStore()
    const docs = useDocsStore()
    const mail = useMailStore()

    // Départ : TS-44 (Courrier Sud) en cours, une demande du client par équipe chez son BA et son PO.
    expect(project.stages.remise).toBe('pret')
    expect(project.stages.livraison).toBe('besoin')
    expect(project.stages.codepostal).toBe('besoin')
    expect(project.stages.commande).toBe('attente')
    expect(lot.team).toBe('b')
    game.selectRole('ba')
    // Le BA de Courrier Sud ne reçoit pas la demande de Vol de Nuit…
    expect(mail.mails.some((m) => m.subject.includes('TS-61'))).toBe(false)
    expect(mail.mails.some((m) => m.subject.includes('TS-62'))).toBe(true)
    expect(project.todoFor('ba').map((t) => t.lot.key)).toEqual(['TS-62'])
    // … celui de Vol de Nuit, si.
    game.selectTeam('b')
    expect(mail.mails.some((m) => m.subject.includes('TS-61'))).toBe(true)
    expect(mail.mails.find((m) => m.subject.includes('TS-61'))?.body).toContain('Bonjour Manon')
    expect(project.todoFor('ba').map((t) => t.lot.key)).toEqual(['TS-61'])

    // BA : publie la spec → page Confluence, demande suivante débloquée.
    Object.assign(project.specDraft('livraison'), perfectSpecDraft(lot))
    expect(project.publishSpec('livraison')?.score).toBe(1)
    expect(project.stages.livraison).toBe('spec')
    expect(docs.find('spec-livraison')?.html).toContain('supérieur ou égal à 50,00 €')
    expect(project.stages.commande).toBe('besoin') // demande suivante de Vol de Nuit
    expect(project.stages.fidelite).toBe('attente') // Courrier Sud n'a pas encore publié sa spec
    expect(project.contrib.ba).toBe(POINTS.spec)
    expect(project.teamScore).toEqual({ a: 0, b: POINTS.spec })
    expect(docs.find('spec-livraison')?.author).toBe('Manon Lefort')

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
    expect(jira.find('TS-61')?.team).toBe('b')
    expect(jira.sprintOf('a').some((i) => i.key === 'TS-61')).toBe(false)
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

    // Sans la requête du DBA, le lot attend ; TS-44 (requête déjà faite), encore buggé, part en incident.
    // Le DevOps (pôle transverse) voit le score des deux équipes.
    game.selectRole('devops')
    const start = project.score
    await project.onProduction({ ...code.committed })
    expect(project.stages.livraison).toBe('valide')
    expect(project.stages.remise).toBe('incident')
    expect(project.score - start).toBe(POINTS.incident)

    // DBA : une écriture est refusée ; une requête presque juste (« <= 50 ») passe sur la base de dev
    // mais pas sur toutes les données du client ; la bonne est notée 100 % et versionnée.
    game.selectRole('dba')
    expect(project.todoFor('dba', 'b').map((t) => t.lot.id)).toContain('livraison')
    project.sqlDrafts.livraison = 'DELETE FROM commande'
    expect(await project.publishSql('livraison')).toBeNull()
    project.sqlDrafts.livraison = lot.sql!.mutants[0]!
    const almost = await project.publishSql('livraison')
    expect(almost!.score).toBeGreaterThan(0)
    expect(almost!.score).toBeLessThan(1)
    expect(project.sqlConforme('livraison')).toBe(false)
    project.sqlDrafts.livraison = lot.sql!.reference
    expect((await project.publishSql('livraison'))!.score).toBe(1)
    expect(code.committed['sql/TS-61.sql']).toContain('HAVING')
    expect(project.todoFor('dba', 'b')).toEqual([])

    // DevOps : remise en production, le lot recetté est livré.
    game.selectRole('devops')
    const before = project.score
    await project.onProduction({ ...code.committed })
    expect(project.stages.livraison).toBe('livre')
    expect(project.score - before).toBe(POINTS.livraison + POINTS.livraisonRecettee)
    expect(project.income).toBe(lot.valeur)
    expect(project.teamScore.a).toBe(POINTS.incident)
    expect(mail.mails.some((m) => m.subject === '[TS-44] Anomalie en production')).toBe(true)
  })

  it('une requête du DBA fausse sur les données du client part en incident, assignée au DBA', async () => {
    const game = useGameStore()
    const project = useProjectStore()
    const code = useCodeStore()
    const jira = useJiraStore()
    const remise = LOTS.find((l) => l.id === 'remise')!
    // Le Dev corrige TS-44 ; le DBA republie la requête des codes promo… sans filtrer les codes inactifs.
    code.edit(remise.code.file, `<?php\n${remise.reference}\n`)
    code.save(remise.code.file)
    code.commit('fix(TS-44): remise sur tout le panier', 'Karim Benali', 'Lun. 10:00')
    game.selectRole('dba')
    project.sqlDrafts.remise = remise.sql!.mutants[0]!
    await project.publishSql('remise')
    game.selectRole('devops')
    await project.onProduction({ ...code.committed })
    expect(project.stages.remise).toBe('incident')
    const bug = jira.find(project.bugs.remise!)
    expect(bug?.assignee).toBe('dba')
    expect(project.todoFor('dba', 'a').map((t) => t.lot.id)).toEqual(['remise'])
    expect(project.todoFor('dev', 'a').map((t) => t.lot.id)).not.toContain('remise')
    // Correction de la requête → livré, correctif crédité au DBA.
    project.sqlDrafts.remise = remise.sql!.reference
    await project.publishSql('remise')
    await project.onProduction({ ...code.committed })
    expect(project.stages.remise).toBe('livre')
    expect(project.contrib.dba).toBe(POINTS.correctif)
  })

  it('le terminal et le pipeline jouent les recettes publiées sur le code donné', async () => {
    const project = useProjectStore()
    const code = useCodeStore()
    const runs = await project.runRecettes(code.committed)
    expect(runs.map((r) => r.className)).toEqual(['PanierTest'])
    expect(runs[0]!.result.cases.map((c) => c.ok)).toEqual([true, false])
  })
})
