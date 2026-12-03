// Chaîne CI/CD (pure, portable serveur) : un pipeline est une suite d'étapes dont l'état se déduit
// du temps écoulé depuis son lancement. Aucune minuterie : même entrée, même affichage.

export type JobStatus = 'en-attente' | 'en-cours' | 'succes' | 'echec' | 'manuel' | 'ignore'
export type StageId = 'build' | 'test' | 'qualite' | 'recette' | 'production'

export const STAGES: readonly { id: StageId; label: string }[] = [
  { id: 'build', label: 'Build' },
  { id: 'test', label: 'Tests' },
  { id: 'qualite', label: 'Qualité & sécurité' },
  { id: 'recette', label: 'Déploiement recette' },
  { id: 'production', label: 'Production' },
]

export interface JobDef {
  name: string
  stage: StageId
  /** Durée d'exécution (s). */
  duration: number
  /** Déclenché à la main (mise en production). */
  manual?: boolean
  /** Journal en cas de succès ; en cas d'échec, `failLog` est ajouté. */
  log: string[]
}

export interface JobRun {
  def: JobDef
  /** Résultat prévu (calculé au lancement : vrais tests, scan…). */
  ok: boolean
  failLog?: string[]
  /** Pour un job manuel : instant (s) où il a été déclenché, sinon null. */
  triggeredAt?: number | null
}

export interface Pipeline {
  id: number
  ref: string
  commit: { hash: string; message: string; author: string }
  /** Instant de lancement (s, horloge de jeu). */
  startedAt: number
  /** Libellé humain de l'heure de lancement. */
  at: string
  by: string
  jobs: JobRun[]
}

export interface JobView {
  def: JobDef
  status: JobStatus
  /** Secondes déjà exécutées (pour la barre et la durée affichée). */
  elapsed: number
  log: string[]
}

/** Jobs du pipeline TechShop. Seule la branche principale va jusqu'en production. */
export function jobDefs(ref: string): JobDef[] {
  const main = ref === 'main'
  const defs: JobDef[] = [
    {
      name: 'install', stage: 'build', duration: 6,
      log: ['$ npm ci', 'added 412 packages in 5.2s', '✔ dépendances installées depuis le cache'],
    },
    {
      name: 'build', stage: 'build', duration: 8,
      log: ['$ npm run build', 'vite v7 building for production…', '✓ 128 modules transformed', 'dist/index.html  0.6 kB', 'dist/assets/app.js  184 kB', '✔ artefact « dist/ » conservé 7 jours'],
    },
    {
      name: 'tests-unitaires', stage: 'test', duration: 7,
      log: ['$ npm test', ' RUN  tests/cart.test.js'],
    },
    {
      name: 'lint', stage: 'qualite', duration: 4,
      log: ['$ npm run lint', '✔ 0 erreur, 2 avertissements (variables inutilisées)'],
    },
    {
      name: 'audit-dependances', stage: 'qualite', duration: 5,
      log: ['$ npm audit --audit-level=high', 'found 0 high or critical vulnerabilities', '✔ aucune faille bloquante'],
    },
    {
      name: 'deploy-recette', stage: 'recette', duration: 9,
      log: [
        '$ docker build -t registry.techcorp.local/techshop:$CI_COMMIT_SHA .',
        '$ docker push registry.techcorp.local/techshop:$CI_COMMIT_SHA',
        '$ kubectl -n recette set image deploy/techshop app=…:$CI_COMMIT_SHA',
        'deployment "techshop" successfully rolled out',
        '$ curl -f https://recette.techshop.local/health → 200 OK',
        '✔ disponible sur https://recette.techshop.local',
      ],
    },
  ]
  if (main)
    defs.push({
      name: 'deploy-production', stage: 'production', duration: 12, manual: true,
      log: [
        '$ kubectl -n production set image deploy/techshop app=…:$CI_COMMIT_SHA',
        'Waiting for rollout: 1 of 3 updated replicas are available…',
        'Waiting for rollout: 2 of 3 updated replicas are available…',
        'deployment "techshop" successfully rolled out',
        '$ curl -f https://www.techshop.local/health → 200 OK',
        '✔ version en production',
      ],
    })
  return defs.filter((d) => main || d.stage !== 'production')
}

/**
 * État de chaque job à l'instant `now` : les étapes s'enchaînent, les jobs d'une même étape
 * tournent en parallèle ; un échec arrête la suite ; un job manuel attend son déclenchement.
 */
export function viewPipeline(p: Pipeline, now: number): JobView[] {
  const out: JobView[] = []
  let t = p.startedAt
  let blocked = false
  for (const st of STAGES) {
    const runs = p.jobs.filter((j) => j.def.stage === st.id)
    if (!runs.length) continue
    let stageEnd = t
    let stageFailed = false
    for (const r of runs) {
      if (blocked) {
        out.push({ def: r.def, status: 'ignore', elapsed: 0, log: ['Job non exécuté : une étape précédente a échoué ou n’est pas terminée.'] })
        continue
      }
      let start = t
      if (r.def.manual) {
        if (r.triggeredAt == null || now < t) {
          out.push({ def: r.def, status: now < t ? 'en-attente' : 'manuel', elapsed: 0, log: ['En attente d’un déclenchement manuel (mise en production).'] })
          stageEnd = Infinity
          continue
        }
        start = Math.max(t, r.triggeredAt)
      }
      const elapsed = Math.max(0, Math.min(r.def.duration, now - start))
      const end = start + r.def.duration
      stageEnd = Math.max(stageEnd, end)
      let status: JobStatus
      let log: string[]
      if (now < start) {
        status = 'en-attente'
        log = []
      } else if (now < end) {
        status = 'en-cours'
        const shown = Math.max(1, Math.floor((elapsed / r.def.duration) * r.def.log.length))
        log = r.def.log.slice(0, shown)
      } else {
        status = r.ok ? 'succes' : 'echec'
        log = r.ok ? r.def.log : [...r.def.log, ...(r.failLog ?? []), '✖ Job en échec (code de sortie 1)']
        if (!r.ok) stageFailed = true
      }
      out.push({ def: r.def, status, elapsed, log })
    }
    if (blocked) continue
    // L'étape suivante ne démarre qu'à la fin de celle-ci, et seulement si elle a réussi.
    if (stageFailed || now < stageEnd || stageEnd === Infinity) blocked = true
    t = stageEnd
  }
  return out
}

export type PipelineStatus = 'en-cours' | 'succes' | 'echec' | 'manuel' | 'en-attente'

/** Statut global, comme dans la liste des pipelines. */
export function pipelineStatus(views: readonly JobView[]): PipelineStatus {
  if (views.some((v) => v.status === 'echec')) return 'echec'
  if (views.some((v) => v.status === 'en-cours')) return 'en-cours'
  if (views.some((v) => v.status === 'manuel')) return 'manuel'
  if (views.some((v) => v.status === 'en-attente')) return 'en-cours'
  return 'succes'
}

/** Le job `stage` vient-il de réussir (déploiement terminé) ? */
export function stageSucceeded(views: readonly JobView[], stage: StageId): boolean {
  const s = views.filter((v) => v.def.stage === stage)
  return s.length > 0 && s.every((v) => v.status === 'succes')
}

/** Durée totale écoulée (s) jusqu'au dernier job terminé ou en cours. */
export function pipelineDuration(views: readonly JobView[]): number {
  return views.reduce((s, v) => s + v.elapsed, 0)
}

export function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  return m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`
}
