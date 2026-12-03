import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { PANIER_SEED_CASES } from '@/data/apps/repo'
import { personForRole } from '@/data/people'
import { LOTS } from '@/data/project/lots'
import { ROLES, type RoleId } from '@/data/roles'
import type { PcAppId } from '@/data/workstation'
import type { SuiteRun } from '@/logic/phpunit'
import {
  acceptanceCases, buildSpec, buildStory, emptySpec, emptyStory, fileBase, formatValue, implemented, incomePerMinute, mutantFiles,
  perfectSpecDraft, POINTS, progressOf, qaCaseToPhp, recetteScore, referenceFiles, specComplete, specHtml, stageInfo, storyComplete,
  storyDescription, stubSource, testFile, testFileSource, type LotDef, type PublishedSpec, type PublishedStory, type QaCase,
  type SpecDraft, type Stage, type StoryDraft,
} from '@/logic/project'
import { runSuite, type Files, type PhpCase, type SuiteResult } from '@/php/harness'
import { getPhp } from '@/php/active'
import { useClockStore } from './clock'
import { useCodeStore } from './code'
import { useDocsStore } from './docs'
import { useGameStore } from './game'
import { useJiraStore } from './jira'
import { useMailStore } from './mail'

export interface FeedItem {
  at: string
  text: string
  pts: number
  role: RoleId | null
}

export interface QaRun {
  result: SuiteResult
  cases: PhpCase[]
  /** Commit testé. */
  hash: string
  at: string
}

export interface Validation {
  /** Contenu du fichier du lot validé : sert à savoir si la version livrée est celle recettée. */
  source: string
  hash: string
  score: number
  killed: number
  mutants: number
  conformes: number
  total: number
}

/** Ce qu'un rôle a à faire sur le projet (guide, ATH, « Mon poste »). */
export interface TodoItem {
  lot: LotDef
  text: string
  app: PcAppId
}

/** Minimum de cas dans une recette pour pouvoir la valider. */
export const MIN_CASES = 3

const byId = (id: string) => LOTS.find((l) => l.id === id)!
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/**
 * Projet de l'équipe : l'état de chaque lot dans la chaîne et les points qu'il rapporte.
 * Tout passe par des actions nommées (publishSpec, publishStory, validate…) pour pouvoir les
 * envoyer telles quelles au serveur autoritatif en V4.
 */
export const useProjectStore = defineStore('project', () => {
  const game = useGameStore()
  const clock = useClockStore()
  const code = useCodeStore()
  const docs = useDocsStore()
  const jira = useJiraStore()
  const mail = useMailStore()

  const stages = ref<Record<string, Stage>>(Object.fromEntries(LOTS.map((l) => [l.id, l.preDone ? 'pret' : 'attente'])))
  const specDrafts = ref<Record<string, SpecDraft>>({})
  const specs = ref<Record<string, PublishedSpec>>({})
  const storyDrafts = ref<Record<string, StoryDraft>>({})
  const stories = ref<Record<string, PublishedStory>>({})
  /** Tableau de cas de la QA (brouillon) et version publiée dans le dépôt. */
  const suites = ref<Record<string, QaCase[]>>({})
  const published = ref<Record<string, QaCase[]>>({})
  const qaRuns = ref<Record<string, QaRun>>({})
  const qaBusy = ref<Record<string, boolean>>({})
  const validations = ref<Record<string, Validation>>({})
  /** Anomalie Jira ouverte par lot. */
  const bugs = ref<Record<string, string>>({})
  const everDelivered = ref<Record<string, boolean>>({})

  const score = ref(0)
  const revenue = ref(0)
  const contrib = ref(Object.fromEntries(ROLES.map((r) => [r.id, 0])) as Record<RoleId, number>)
  const feed = ref<FeedItem[]>([])

  const now = () => `${clock.dayLabel.slice(0, 3)}. ${clock.label}`
  const nameOf = (role: RoleId) => personForRole(role).name

  function award(role: RoleId | null, pts: number, text: string) {
    score.value += pts
    if (role) contrib.value[role] += pts
    game.addPoints(pts)
    feed.value.unshift({ at: now(), text, pts, role })
    if (feed.value.length > 60) feed.value.pop()
  }

  function notify(roles: readonly RoleId[], text: string, icon: 'info' | 'tasks' | 'git' | 'board' = 'tasks') {
    if (roles.includes(game.roleId)) game.toast(text, icon)
  }

  // ── Demandes du client ──────────────────────────────────────────────────────────────────

  function requestMail(lot: LotDef) {
    const lines = lot.mail.sentences.map((s) => s.text).join('\n')
    mail.deliver({
      from: 'client', to: ['ba', 'po'], important: true,
      subject: `[${lot.key}] ${lot.mail.subject}`,
      body: `Bonjour Léa,\n\nVoici notre demande pour le lot « ${lot.titre} » :\n\n${lines}\n\nMerci de nous envoyer la spec dès qu’elle est prête.\n\nCordialement,\nMarc Lefèvre\nResponsable digital — TechShop`,
    })
  }

  /** Le client envoie la demande suivante (un lot à la fois, dans l'ordre du projet). */
  function unlockNext() {
    const next = LOTS.find((l) => stages.value[l.id] === 'attente')
    if (!next) return
    stages.value[next.id] = 'besoin'
    requestMail(next)
    feed.value.unshift({ at: now(), text: `Nouvelle demande du client : ${next.titre}`, pts: 0, role: null })
  }

  // ── BA : spec ───────────────────────────────────────────────────────────────────────────

  function specDraft(id: string) {
    return (specDrafts.value[id] ??= emptySpec(byId(id)))
  }

  function writeSpecPage(lot: LotDef, spec: PublishedSpec, author: string) {
    docs.upsert({ id: `spec-${lot.id}`, title: `SPEC — ${lot.titre}`, parent: 'specs', author, updatedAt: now(), html: specHtml(lot, spec, author) })
  }

  function publishSpec(id: string) {
    const lot = byId(id)
    const d = specDrafts.value[id]
    if (stages.value[id] !== 'besoin' || !d || !specComplete(lot, d)) return null
    const spec = buildSpec(lot, d)
    specs.value[id] = spec
    writeSpecPage(lot, spec, nameOf('ba'))
    stages.value[id] = 'spec'
    award('ba', Math.round(POINTS.spec * spec.score), `Spec publiée : ${lot.titre}`)
    notify(['po', 'qa', 'dev'], `Spec publiée dans Confluence : ${lot.titre}`, 'info')
    unlockNext()
    return spec
  }

  // ── PO : story prête ────────────────────────────────────────────────────────────────────

  function storyDraft(id: string) {
    return (storyDrafts.value[id] ??= emptyStory())
  }

  function publishStory(id: string) {
    const lot = byId(id)
    const d = storyDrafts.value[id]
    const spec = specs.value[id]
    if (stages.value[id] !== 'spec' || !d || !spec || !storyComplete(d)) return null
    const story = buildStory(lot, spec, d)
    stories.value[id] = story
    jira.add({
      key: lot.key, type: 'story', summary: lot.titre, description: storyDescription(lot, story), status: 'todo',
      priority: lot.valeur >= 4 ? 'highest' : lot.valeur >= 3 ? 'high' : 'medium', assignee: 'dev', reporter: 'po',
      points: story.estimation, epic: null, sprint: true, labels: ['lot', lot.epic.toLowerCase()],
    })
    if (!(lot.code.file in code.committed))
      code.commitFiles({ [lot.code.file]: stubSource(lot) }, `chore(${lot.key}): squelette de ${lot.code.fn}()`, `${nameOf('po')} (via Jira)`, now())
    stages.value[id] = 'pret'
    award('po', Math.round(POINTS.story * story.score), `Story prête : ${lot.titre}`)
    notify(['dev', 'qa', 'sm'], `${lot.key} entre dans le sprint : ${lot.titre}`, 'board')
    return story
  }

  // ── QA : recette ────────────────────────────────────────────────────────────────────────

  const canTest = (id: string) => ['spec', 'pret', 'valide', 'livre', 'incident'].includes(stages.value[id] ?? '')

  function suite(id: string) {
    return (suites.value[id] ??= [])
  }

  let caseSeq = 0
  function addCase(id: string) {
    suite(id).push({ id: `c${++caseSeq}`, args: byId(id).code.params.map(() => ''), expected: '' })
  }
  function removeCase(id: string, caseId: string) {
    suites.value[id] = suite(id).filter((c) => c.id !== caseId)
  }

  /** Cas valides (saisies correctes) traduits en PHP. */
  function phpCases(id: string, cases = suite(id)): PhpCase[] {
    const lot = byId(id)
    return cases.map((c) => qaCaseToPhp(lot, c)).filter((c): c is PhpCase => !!c)
  }

  const testsDirty = (id: string) => JSON.stringify(suite(id)) !== JSON.stringify(published.value[id] ?? [])

  /** Joue le tableau de la QA sur le code commité sur main. */
  async function runQa(id: string) {
    const cases = phpCases(id)
    qaBusy.value[id] = true
    const hash = code.log[0]!.hash
    try {
      const result = await runSuite(getPhp(), code.committed, cases)
      qaRuns.value[id] = { result, cases, hash, at: now() }
      return qaRuns.value[id]
    } finally {
      qaBusy.value[id] = false
    }
  }

  /** Versionne la recette dans le dépôt (tests/XxxTest.php) : le pipeline la jouera. */
  function publishTests(id: string) {
    const lot = byId(id)
    const valid = suite(id).filter((c) => qaCaseToPhp(lot, c))
    if (!valid.length) return null
    suites.value[id] = clone(valid)
    published.value[id] = clone(valid)
    const author = nameOf('qa')
    return code.commitFiles({ [testFile(lot)]: testFileSource(lot, valid, author) }, `test(${lot.key}): recette de ${lot.code.fn}() (${valid.length} cas)`, author, now())
  }

  /** Dernière exécution sur le dernier commit, sans échec. */
  const lastRunGreen = (id: string) => {
    const r = qaRuns.value[id]
    return !!r && r.hash === code.log[0]?.hash && !r.result.load && r.result.cases.length > 0 && r.result.cases.every((c) => c.ok)
  }

  function canValidate(id: string) {
    return ['pret', 'incident'].includes(stages.value[id] ?? '') && !testsDirty(id) && phpCases(id).length >= MIN_CASES && lastRunGreen(id) && implemented(byId(id), code.committed)
  }

  /**
   * Valide la recette : on mesure (sans le montrer) si les cas sont conformes au besoin du client
   * et s'ils détectent des défauts réalistes. Le score est affiché, jamais le détail.
   */
  async function validate(id: string) {
    if (!canValidate(id)) return null
    const lot = byId(id)
    const cases = phpCases(id)
    qaBusy.value[id] = true
    try {
      const ref = await runSuite(getPhp(), referenceFiles(LOTS), cases)
      const conformes = ref.cases.filter((c) => c.ok).length
      let killed = 0
      for (const m of lot.mutants) {
        const r = await runSuite(getPhp(), mutantFiles(LOTS, lot, m), cases)
        if (r.load || r.cases.some((c) => !c.ok)) killed++
      }
      const s = recetteScore(killed, lot.mutants.length, conformes, cases.length)
      const first = !validations.value[id]
      validations.value[id] = { source: code.committed[lot.code.file]!, hash: code.log[0]!.hash, score: s, killed, mutants: lot.mutants.length, conformes, total: cases.length }
      stages.value[id] = 'valide'
      jira.setStatus(lot.key, 'review')
      if (first) award('qa', Math.round(POINTS.recette * s), `Recette validée : ${lot.titre}`)
      else feed.value.unshift({ at: now(), text: `Recette revalidée : ${lot.titre}`, pts: 0, role: 'qa' })
      notify(['devops', 'po'], `Recette validée : ${lot.titre} — prêt pour la production`, 'tasks')
      return validations.value[id]
    } finally {
      qaBusy.value[id] = false
    }
  }

  /** Déclare une anomalie au Dev à partir des cas en échec de la dernière exécution. */
  function reportBug(id: string) {
    const lot = byId(id)
    const run = qaRuns.value[id]
    if (!run || bugs.value[id]) return null
    const failed = run.result.cases.filter((c) => !c.ok)
    if (!failed.length) return null
    const lines = failed.map((r) => {
      const c = run.cases.find((x) => x.id === r.id)
      const exp = c ? formatValue(lot.code.returns, c.expected) : '?'
      return `- ${c?.expr ?? r.id} : attendu ${exp}, obtenu ${r.error ?? r.got}`
    })
    const issue = jira.create({
      type: 'bug', summary: `Recette ${lot.key} : ${failed.length} cas en échec sur ${lot.code.fn}()`, priority: 'high', reporter: 'qa',
      description: `Recette jouée sur le commit ${run.hash} (${run.at}).\n\nCas en échec :\n${lines.join('\n')}\n\nVoir la spec : SPEC — ${lot.titre}.`,
    })
    jira.update(issue.key, { assignee: 'dev', sprint: true, labels: ['recette'] })
    bugs.value[id] = issue.key
    award('qa', POINTS.bug, `Anomalie ${issue.key} déclarée sur ${lot.titre}`)
    notify(['dev'], `Nouvelle anomalie ${issue.key} sur ${lot.titre}`, 'board')
    return issue.key
  }

  /** Une anomalie se referme quand le Dev a corrigé et que la recette repasse au vert. */
  watch(
    () => Object.keys(qaRuns.value).map((id) => `${id}:${lastRunGreen(id)}`).join(),
    () => {
      for (const id of Object.keys(bugs.value)) {
        if (lastRunGreen(id) && stages.value[id] !== 'incident') {
          jira.setStatus(bugs.value[id]!, 'done')
          delete bugs.value[id]
        }
      }
    },
  )

  // ── Recettes jouées par le terminal et le pipeline ──────────────────────────────────────

  /** Toutes les recettes publiées présentes dans `files`, jouées sur ce code. */
  async function runRecettes(files: Files): Promise<SuiteRun[]> {
    const out: SuiteRun[] = []
    for (const lot of LOTS) {
      const cases = published.value[lot.id]
      if (!cases?.length || !(testFile(lot) in files)) continue
      const php = phpCases(lot.id, cases)
      out.push({ className: `${fileBase(lot)}Test`, cases: php, result: await runSuite(getPhp(), files, php) })
    }
    return out
  }

  // ── Production (déclenchée par le pipeline du DevOps) ──────────────────────────────────

  /** Le client utilise la version en production : ses propres tests décident si le lot est livré. */
  async function onProduction(files: Files) {
    for (const lot of LOTS) {
      const st = stages.value[lot.id]!
      if (!['pret', 'valide', 'livre', 'incident'].includes(st) || !implemented(lot, files)) continue
      const r = await runSuite(getPhp(), files, acceptanceCases(lot))
      const ok = !r.load && r.cases.every((c) => c.ok)
      if (ok) {
        if (st === 'livre') continue
        if (st === 'incident') award('dev', POINTS.correctif, `Anomalie de production corrigée : ${lot.titre}`)
        else if (!everDelivered.value[lot.id]) {
          award('devops', POINTS.livraison, `En production : ${lot.titre}`)
          if (validations.value[lot.id]?.source === files[lot.code.file]) award('qa', POINTS.livraisonRecettee, `Livré tel que recetté : ${lot.titre}`)
        }
        everDelivered.value[lot.id] = true
        stages.value[lot.id] = 'livre'
        jira.setStatus(lot.key, 'done')
        if (bugs.value[lot.id]) {
          jira.setStatus(bugs.value[lot.id]!, 'done')
          delete bugs.value[lot.id]
        }
        mail.deliver({
          from: 'client', to: ['po', 'ba', 'dev', 'qa', 'devops'], subject: `[${lot.key}] Bien reçu en production`,
          body: `Bonjour,\n\nNous avons vérifié « ${lot.titre} » en production : tout est conforme à notre demande. Merci à toute l’équipe !\n\nMarc Lefèvre`,
        })
      } else {
        if (st === 'incident') continue
        stages.value[lot.id] = 'incident'
        award('devops', POINTS.incident, `Anomalie en production : ${lot.titre}`)
        const bad = r.cases.filter((c) => !c.ok).length
        const ex = r.cases.find((c) => !c.ok)
        const call = acceptanceCases(lot).find((c) => c.id === ex?.id)?.expr ?? ''
        mail.deliver({
          from: 'client', to: ['po', 'ba', 'dev', 'qa', 'devops'], important: true, subject: `[${lot.key}] Anomalie en production`,
          body: `Bonjour,\n\nDepuis la dernière mise en production, « ${lot.titre} » ne respecte pas notre demande : ${bad} situation(s) sur ${r.cases.length} que nous avons vérifiées donnent un mauvais résultat.\n\nPar exemple, ${call} renvoie ${ex?.error ?? ex?.got}, ce n’est pas ce que dit notre demande.\n\nMerci de corriger rapidement.\n\nMarc Lefèvre`,
        })
        if (!bugs.value[lot.id]) {
          const issue = jira.create({
            type: 'bug', summary: `Production : « ${lot.titre} » non conforme (signalé par le client)`, priority: 'highest', reporter: 'po',
            description: `Le client signale ${bad} situation(s) en erreur sur ${r.cases.length} vérifiées.\nExemple : ${call} → ${ex?.error ?? ex?.got}.\n\nRelire la spec, corriger, faire repasser la recette puis remettre en production.`,
          })
          jira.update(issue.key, { assignee: 'dev', sprint: true, labels: ['production'] })
          bugs.value[lot.id] = issue.key
        }
        jira.setStatus(lot.key, 'progress')
        notify(['dev', 'qa', 'devops', 'po'], `Anomalie en production : ${lot.titre}`, 'info')
      }
    }
  }

  // ── Chiffre d'affaires : les lots en production rapportent en continu ───────────────────

  const income = computed(() => incomePerMinute(LOTS, stages.value))
  const progress = computed(() => progressOf(LOTS, stages.value))
  const delivered = computed(() => LOTS.filter((l) => stages.value[l.id] === 'livre').length)
  let acc = 0
  watch(
    () => clock.elapsed,
    (t, prev) => {
      if (prev === undefined || t <= prev) return
      acc += (income.value / 60) * (t - prev)
      const whole = Math.floor(acc)
      if (whole > 0) {
        acc -= whole
        revenue.value += whole
        score.value += whole
        game.addPoints(whole)
      }
    },
  )

  // ── Ce que chaque rôle a à faire ────────────────────────────────────────────────────────

  function todoFor(role: RoleId): TodoItem[] {
    const out: TodoItem[] = []
    for (const lot of LOTS) {
      const st = stages.value[lot.id]!
      if (role === 'ba' && st === 'besoin') out.push({ lot, text: `Écrire la spec « ${lot.titre} »`, app: 'work' })
      if (role === 'po' && st === 'spec') out.push({ lot, text: `Préparer la story « ${lot.titre} »`, app: 'work' })
      if (role === 'dev' && (st === 'pret' || st === 'incident'))
        out.push({ lot, text: `${st === 'incident' ? 'Corriger' : 'Coder'} ${lot.code.fn}() — ${lot.key}`, app: 'code' })
      if (role === 'qa' && ['spec', 'pret', 'incident'].includes(st))
        out.push({ lot, text: `${published.value[lot.id]?.length ? 'Faire passer' : 'Écrire'} la recette « ${lot.titre} »`, app: 'tests' })
      if (role === 'devops' && st === 'valide') out.push({ lot, text: `Mettre en production « ${lot.titre} »`, app: 'pipelines' })
    }
    return out
  }

  // ── Lot déjà engagé avant l'arrivée des joueurs (TS-44) + premières demandes ───────────

  for (const lot of LOTS.filter((l) => l.preDone)) {
    const spec = buildSpec(lot, perfectSpecDraft(lot))
    specs.value[lot.id] = spec
    writeSpecPage(lot, spec, nameOf('ba'))
    stories.value[lot.id] = { text: '', criteres: spec.regles.map((r) => r.text), estimation: lot.complexite, score: 1 }
    suites.value[lot.id] = clone(PANIER_SEED_CASES)
    published.value[lot.id] = clone(PANIER_SEED_CASES)
  }
  unlockNext()
  unlockNext()

  return {
    lots: LOTS, stages, specDrafts, specs, storyDrafts, stories, suites, published, qaRuns, qaBusy, validations, bugs,
    score, revenue, contrib, feed, income, progress, delivered,
    byId, stageInfo, specDraft, publishSpec, storyDraft, publishStory, canTest, suite, addCase, removeCase, phpCases, testsDirty,
    runQa, publishTests, lastRunGreen, canValidate, validate, reportBug, runRecettes, onProduction, todoFor,
  }
})
