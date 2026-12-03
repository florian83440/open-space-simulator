import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { REPO_FILES } from '@/data/apps/repo'
import { personForRole } from '@/data/people'
import { runCartTests, runCartTestsIsolated, type TestResult } from '@/logic/cartTests'
import { jobDefs, pipelineStatus, viewPipeline, type JobRun, type Pipeline } from '@/logic/pipelines'
import { useClockStore } from './clock'
import { useCodeStore } from './code'
import { useGameStore } from './game'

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

const CART = 'src/cart.js'

/** Journal du job de tests à partir des vrais résultats de tests/cart.test.js. */
function testJob(results: TestResult[]): Pick<JobRun, 'ok' | 'failLog'> & { passLog: string[] } {
  const ok = results.every((r) => r.ok)
  const lines = results.map((r) => `   ${r.ok ? '✓' : '×'} ${r.name}${r.ok ? '' : `\n     → ${r.message}`}`)
  const sum = ` Tests  ${results.filter((r) => r.ok).length} passed, ${results.filter((r) => !r.ok).length} failed (${results.length})`
  return { ok, failLog: [...lines, sum], passLog: [...lines, sum] }
}

function makeJobs(ref: string, tests: TestResult[]): JobRun[] {
  const t = testJob(tests)
  return jobDefs(ref).map((def) =>
    def.name === 'tests-unitaires'
      ? { def: { ...def, log: t.ok ? [...def.log, ...t.passLog] : def.log }, ok: t.ok, failLog: t.failLog }
      : { def, ok: true, triggeredAt: def.manual ? null : undefined },
  )
}

/**
 * Pipelines CI/CD de TechShop : chaque commit sur main lance un pipeline (build, vrais tests,
 * qualité, déploiement en recette) ; la mise en production est déclenchée à la main par le DevOps.
 */
export const usePipelinesStore = defineStore('pipelines', () => {
  const clock = useClockStore()
  const code = useCodeStore()
  const game = useGameStore()
  /** Instant courant (s) : celui de l'horloge de jeu. */
  const now = computed(() => clock.elapsed)

  // Historique : la version de vendredi 11 h est en production ; le commit de vendredi soir
  // (code promo) casse les tests — c'est le bug TS-44 que le Dev doit corriger.
  const initialTests = runCartTests(REPO_FILES[CART] ?? '')
  const ok2 = [{ name: 'panier > calcule le total TTC sans remise', ok: true, message: '' }, { name: 'panier > applique 10 % avec PROMO10', ok: true, message: '' }]
  const ok1 = ok2.slice(0, 1)
  const seed = (id: number, hash: string, message: string, author: string, at: string, ago: number, tests: TestResult[], prod: boolean): Pipeline => {
    const jobs = makeJobs('main', tests)
    const p: Pipeline = { id, ref: 'main', commit: { hash, message, author }, startedAt: -ago, at, by: author, jobs }
    const manual = jobs.find((j) => j.def.manual)
    if (manual && prod) manual.triggeredAt = -ago + 60
    return p
  }
  const pipelines = ref<Pipeline[]>([
    seed(409, 'a91c3e2', 'feat(panier): code promo PROMO10', 'Karim Benali', 'Ven. 17:42', 2.5 * 86400, initialTests, false),
    seed(408, 'f04b7d9', 'feat(api): sauvegarde du panier côté serveur', 'Karim Benali', 'Ven. 11:13', 2.8 * 86400, ok2, true),
    seed(407, '33de510', 'test(panier): total TTC avec remise', 'Julie Roux', 'Jeu. 15:04', 3.7 * 86400, ok2, true),
    seed(406, '7b2a0c4', 'chore: initialisation du projet', 'Karim Benali', 'Mer. 10:28', 4.8 * 86400, ok1, true),
  ])
  /** Sources testées par pipeline (pour relancer à l'identique). */
  const sources = new Map<number, string>([[409, REPO_FILES[CART] ?? '']])

  const deployments = ref<Deployment[]>([
    { env: 'recette', pipelineId: 408, hash: 'f04b7d9', message: 'feat(api): sauvegarde du panier côté serveur', at: 'Ven. 11:14', by: 'CI', kind: 'deploiement' },
    { env: 'production', pipelineId: 408, hash: 'f04b7d9', message: 'feat(api): sauvegarde du panier côté serveur', at: 'Ven. 14:02', by: 'Nathan Lopez', kind: 'deploiement' },
  ])
  const current = (env: EnvId) => [...deployments.value].reverse().find((d) => d.env === env) ?? null

  const sorted = computed(() => [...pipelines.value].sort((a, b) => b.id - a.id))
  const find = (id: number) => pipelines.value.find((p) => p.id === id)
  const views = (p: Pipeline) => viewPipeline(p, now.value)
  const status = (p: Pipeline) => pipelineStatus(views(p))

  const canDeployProd = computed(() => (PROD_DEPLOYERS as readonly string[]).includes(game.roleId))

  async function launch(ref: string, commit: Pipeline['commit'], source: string, by: string) {
    const tests = await runCartTestsIsolated(source)
    const id = Math.max(...pipelines.value.map((p) => p.id)) + 1
    sources.set(id, source)
    pipelines.value.push({ id, ref, commit, startedAt: now.value, at: `${clock.dayLabel.slice(0, 3)}. ${clock.label}`, by, jobs: makeJobs(ref, tests) })
    return id
  }

  /** Lance un pipeline sur le dernier commit de la branche. */
  function run(ref = 'main') {
    const head = code.log[0]!
    const me = personForRole(game.roleId).name
    return launch(ref, { hash: head.hash, message: head.message, author: head.author }, code.committed[CART] ?? '', me)
  }

  function retry(id: number) {
    const p = find(id)
    if (!p) return
    return launch(p.ref, p.commit, sources.get(id) ?? code.committed[CART] ?? '', personForRole(game.roleId).name)
  }

  /** Déclenche la mise en production (job manuel) — DevOps uniquement. */
  function deployProd(id: number) {
    if (!canDeployProd.value) return false
    const job = find(id)?.jobs.find((j) => j.def.manual)
    if (!job || job.triggeredAt != null) return false
    job.triggeredAt = now.value
    return true
  }

  /** Retour arrière immédiat de la production sur la version d'un pipeline déjà déployé. */
  function rollback(pipelineId: number) {
    if (!canDeployProd.value) return false
    const p = find(pipelineId)
    if (!p) return false
    deployments.value.push({
      env: 'production', pipelineId, hash: p.commit.hash, message: p.commit.message, at: `${clock.dayLabel.slice(0, 3)}. ${clock.label}`,
      by: personForRole(game.roleId).name, kind: 'retour-arriere',
    })
    return true
  }

  // CI : chaque nouveau commit sur main déclenche un pipeline.
  watch(
    () => code.log[0]?.hash,
    (h, prev) => {
      if (h && h !== prev) {
        const head = code.log[0]!
        void launch('main', { hash: head.hash, message: head.message, author: head.author }, code.committed[CART] ?? '', head.author)
      }
    },
  )

  // Fin des déploiements et des pipelines : historique des environnements + notifications.
  const seen = new Map<string, string>()
  watch(now, () => {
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
          if (env === 'production') game.toast(`Pipeline #${p.id} : version ${p.commit.hash} en production`, 'git')
        }
      }
      const st = pipelineStatus(v)
      const key = `${p.id}:status`
      if ((st === 'echec' || st === 'manuel') && seen.get(key) !== st) {
        seen.set(key, st)
        if (game.roleId === 'devops' || game.roleId === 'dev')
          game.toast(st === 'echec' ? `Pipeline #${p.id} en échec (${p.commit.hash})` : `Pipeline #${p.id} prêt pour la production`, 'git')
      }
    }
  })

  return { pipelines: sorted, deployments, now, find, views, status, current, canDeployProd, run, retry, deployProd, rollback }
})
