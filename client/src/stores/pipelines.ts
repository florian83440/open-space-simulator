import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { PANIER_SEED_CASES, REPO_FILES } from '@/data/apps/repo'
import { DEV_DATA, SCHEMA } from '@/data/project/database'
import { LOTS } from '@/data/project/lots'
import { checkQueries, sqlFile } from '@/logic/sql'
import { phpunitReport, type Report } from '@/logic/phpunit'
import { jobDefs, pipelineStatus, viewPipeline, type JobRun, type Pipeline } from '@/logic/pipelines'
import { qaCaseToPhp } from '@/logic/project'
import { lint, sourceFiles, type Files, type PhpCase } from '@/php/harness'
import { getPhp } from '@/php/active'
import { effects } from '@/net/effects'
import { isReplica } from '@/net/mode'
import { useClockStore } from './clock'
import { useCodeStore } from './code'
import { useGameStore } from './game'
import { useProjectStore } from './project'

export type EnvId = 'recette' | 'production'

export interface Deployment {
  env: EnvId
  pipelineId: number
  hash: string
  message: string
  at: string
  by: string
  kind: 'deploiement' | 'retour-arriere'
}

/** Rôles autorisés à déclencher une mise en production. */
export const PROD_DEPLOYERS = ['devops'] as const

/** Résultats réels d'un commit : syntaxe PHP de src/ et recettes de la QA. */
interface Checks {
  lint: { ok: boolean; lines: string[] }
  tests: Report
  /** Requêtes du DBA (sql/*.sql) exécutées sur la base de développement. */
  sql: { ok: boolean; lines: string[] }
}

function makeJobs(ref: string, c: Checks): JobRun[] {
  const testLines = c.tests.lines.map((l) => l.text)
  return jobDefs(ref).map((def) => {
    if (def.name === 'lint-php') return { def: { ...def, log: [...def.log, ...c.lint.lines] }, ok: c.lint.ok, failLog: [] }
    if (def.name === 'requetes-sql') return { def: { ...def, log: [...def.log, ...c.sql.lines] }, ok: c.sql.ok, failLog: [] }
    if (def.name === 'tests-recette')
      return { def: { ...def, log: c.tests.ok ? [...def.log.slice(0, 2), ...testLines] : def.log.slice(0, 2) }, ok: c.tests.ok, failLog: testLines }
    return { def, ok: true, triggeredAt: def.manual ? null : undefined }
  })
}

/** Historique d'avant la partie : la recette TS-44 de la QA échoue sur le commit du code promo. */
function seedChecks(failing: boolean): Checks {
  const remise = LOTS.find((l) => l.id === 'remise')!
  const cases = PANIER_SEED_CASES.map((c) => qaCaseToPhp(remise, c)).filter((c): c is PhpCase => !!c)
  const results = cases.map((c, i) => ({ id: c.id, ok: !(failing && i === 1), got: failing && i === 1 ? '19.44' : String(c.expected), error: null }))
  return {
    lint: { ok: true, lines: ['No syntax errors detected in src/Panier.php'] },
    tests: phpunitReport([{ className: 'PanierTest', cases, result: { load: null, cases: results, output: '' } }]),
    sql: { ok: true, lines: ['Aucune requête dans sql/ pour l’instant.'] },
  }
}

/**
 * Pipelines CI/CD de TechShop : chaque commit sur main lance un pipeline (php -l, recettes de la
 * QA réellement jouées en PHP, qualité, déploiement en recette) ; la mise en production est
 * déclenchée à la main par le DevOps, et le client vérifie alors chaque lot livré.
 */
export const usePipelinesStore = defineStore('pipelines', () => {
  const clock = useClockStore()
  const code = useCodeStore()
  const game = useGameStore()
  /** Instant courant (s) : celui de l'horloge de jeu. */
  const now = computed(() => clock.elapsed)

  const seed = (id: number, hash: string, message: string, author: string, at: string, ago: number, failing: boolean, prod: boolean): Pipeline => {
    const jobs = makeJobs('main', seedChecks(failing))
    const p: Pipeline = { id, ref: 'main', commit: { hash, message, author }, startedAt: -ago, at, by: author, jobs }
    const manual = jobs.find((j) => j.def.manual)
    if (manual && prod) manual.triggeredAt = -ago + 60
    return p
  }
  const pipelines = ref<Pipeline[]>([
    seed(409, 'a91c3e2', 'feat(panier): code promo PROMO10', 'Karim Benali', 'Ven. 17:42', 2.5 * 86400, true, false),
    seed(408, 'f04b7d9', 'feat(panier): total TTC du panier', 'Karim Benali', 'Ven. 11:13', 2.8 * 86400, false, true),
    seed(407, '33de510', 'test(panier): recette TS-44 (total avec remise)', 'Julie Roux', 'Jeu. 15:04', 3.7 * 86400, false, true),
    seed(406, '7b2a0c4', 'chore: initialisation du projet', 'Karim Benali', 'Mer. 10:28', 4.8 * 86400, false, true),
  ])
  /** Fichiers de chaque pipeline (pour relancer à l'identique et savoir ce qui part en production). */
  const sources = new Map<number, Files>([[409, { ...REPO_FILES }]])

  const deployments = ref<Deployment[]>([
    { env: 'recette', pipelineId: 408, hash: 'f04b7d9', message: 'feat(panier): total TTC du panier', at: 'Ven. 11:14', by: 'CI', kind: 'deploiement' },
    { env: 'production', pipelineId: 408, hash: 'f04b7d9', message: 'feat(panier): total TTC du panier', at: 'Ven. 14:02', by: 'Nathan Lopez', kind: 'deploiement' },
  ])
  const current = (env: EnvId) => [...deployments.value].reverse().find((d) => d.env === env) ?? null

  const sorted = computed(() => [...pipelines.value].sort((a, b) => b.id - a.id))
  const find = (id: number) => pipelines.value.find((p) => p.id === id)
  const views = (p: Pipeline) => viewPipeline(p, now.value)
  const status = (p: Pipeline) => pipelineStatus(views(p))

  const canDeployProd = computed(() => (PROD_DEPLOYERS as readonly string[]).includes(game.roleId))

  async function check(files: Files): Promise<Checks> {
    const lines: string[] = []
    let ok = true
    for (const f of sourceFiles(files)) {
      const err = await lint(getPhp(), files, f)
      if (err) {
        ok = false
        lines.push(`PHP ${err} in ${f}`, `Errors parsing ${f}`)
      } else lines.push(`No syntax errors detected in ${f}`)
    }
    const project = useProjectStore()
    const tests = phpunitReport(await project.runRecettes(files))
    const sql = await checkQueries(getPhp(), SCHEMA, DEV_DATA, files, LOTS)
    // Lots en cours dont la requête manque : averti, sans faire échouer le pipeline (les autres lots peuvent partir).
    for (const l of LOTS)
      if (l.sql && ['pret', 'valide'].includes(project.stages[l.id] ?? '') && !(sqlFile(l.key) in files))
        sql.lines.push(`⚠ ${sqlFile(l.key)} absent : requête du DBA attendue, ${l.key} ne partira pas en production sans elle.`)
    return { lint: { ok, lines }, tests, sql }
  }

  async function launch(ref: string, commit: Pipeline['commit'], files: Files, by: string) {
    const checks = await check(files)
    const id = Math.max(...pipelines.value.map((p) => p.id)) + 1
    sources.set(id, { ...files })
    pipelines.value.push({ id, ref, commit, startedAt: now.value, at: `${clock.dayLabel.slice(0, 3)}. ${clock.label}`, by, jobs: makeJobs(ref, checks) })
    return id
  }

  /** Lance un pipeline sur le dernier commit de la branche. */
  function run(ref = 'main') {
    const head = code.log[0]!
    const me = game.me.name
    return launch(ref, { hash: head.hash, message: head.message, author: head.author }, { ...code.committed }, me)
  }

  function retry(id: number) {
    const p = find(id)
    if (!p) return
    return launch(p.ref, p.commit, sources.get(id) ?? code.committed, game.me.name)
  }

  /** Déclenche la mise en production (job manuel) — DevOps uniquement. */
  function deployProd(id: number) {
    if (!canDeployProd.value) return false
    const job = find(id)?.jobs.find((j) => j.def.manual)
    if (!job || job.triggeredAt != null) return false
    job.triggeredAt = now.value
    return true
  }

  /**
   * Relais du collègue DevOps (pas une action de joueur) : met en production le dernier pipeline de main
   * s'il attend son job manuel. Faux si rien n'est prêt (pipeline en cours ou rouge).
   */
  function autoDeploy(by: string) {
    const last = sorted.value.find((p) => p.ref === 'main' && p.startedAt >= 0)
    if (!last || status(last) !== 'manuel') return false
    const job = last.jobs.find((j) => j.def.manual)
    if (!job || job.triggeredAt != null) return false
    job.triggeredAt = now.value
    last.by = by
    return true
  }

  /** Retour arrière immédiat de la production sur la version d'un pipeline déjà déployé. */
  function rollback(pipelineId: number) {
    if (!canDeployProd.value) return false
    const p = find(pipelineId)
    if (!p) return false
    deployments.value.push({
      env: 'production', pipelineId, hash: p.commit.hash, message: p.commit.message, at: `${clock.dayLabel.slice(0, 3)}. ${clock.label}`,
      by: game.me.name, kind: 'retour-arriere',
    })
    const files = sources.get(pipelineId)
    if (files) void useProjectStore().onProduction(files)
    return true
  }

  // CI : chaque nouveau commit sur main déclenche un pipeline.
  watch(
    () => code.log[0]?.hash,
    (h, prev) => {
      if (h && h !== prev && !isReplica()) {
        const head = code.log[0]!
        void launch('main', { hash: head.hash, message: head.message, author: head.author }, { ...code.committed }, head.author)
      }
    },
  )

  // Fin des déploiements et des pipelines : historique des environnements + notifications.
  const seen = new Map<string, string>()
  watch(now, () => {
    if (isReplica()) return
    for (const p of pipelines.value) {
      if (p.startedAt < 0) continue
      const v = views(p)
      for (const env of ['recette', 'production'] as const) {
        const job = v.find((j) => j.def.stage === env)
        const key = `${p.id}:${env}`
        if (job?.status === 'succes' && !seen.has(key)) {
          seen.set(key, 'ok')
          deployments.value.push({
            env, pipelineId: p.id, hash: p.commit.hash, message: p.commit.message,
            at: `${clock.dayLabel.slice(0, 3)}. ${clock.label}`, by: env === 'recette' ? 'CI' : p.by, kind: 'deploiement',
          })
          if (env === 'production') {
            effects.notify(null, null, `Pipeline #${p.id} : version ${p.commit.hash} en production`, 'git')
            const files = sources.get(p.id)
            if (files) void useProjectStore().onProduction(files)
          }
        }
      }
      const st = pipelineStatus(v)
      const key = `${p.id}:status`
      if ((st === 'echec' || st === 'manuel') && seen.get(key) !== st) {
        seen.set(key, st)
        effects.notify(null, ['devops', 'dev'], st === 'echec' ? `Pipeline #${p.id} en échec (${p.commit.hash})` : `Pipeline #${p.id} prêt pour la production`, 'git')
      }
    }
  })

  return { pipelineList: pipelines, pipelines: sorted, deployments, now, find, views, status, current, canDeployProd, run, retry, deployProd, rollback, autoDeploy }
})
