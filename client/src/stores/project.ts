import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { PANIER_SEED_CASES } from '@/data/apps/repo'
import { personForRole } from '@/data/people'
import { ACCEPT_DATA, DEV_DATA, SCHEMA } from '@/data/project/database'
import { LOTS } from '@/data/project/lots'
import { missionById } from '@/data/campaign/missions'
import { CAMPAIGN, inCampaign } from '@/logic/campaign'
import { ROLES, type RoleId } from '@/data/roles'
import { concerns, isTeamRole, TEAM_IDS, ZONES, type TeamId } from '@/data/teams'
import type { PcAppId } from '@/data/workstation'
import type { SuiteRun } from '@/logic/phpunit'
import {
  acceptanceCases, buildSpec, buildStory, emptySpec, emptyStory, exampleCases, fileBase, formatValue, implemented, incomePerMinute, lotSource, mutantFiles,
  perfectSpecDraft, perfectStoryDraft, POINTS, progressOf, qaCaseToPhp, recetteScore, referenceFiles, specComplete, specHtml, stageInfo, storyComplete,
  storyDescription, stubSource, testFile, testFileSource, type LotDef, type PublishedSpec, type PublishedStory, type QaCase,
  type SpecDraft, type Stage, type StoryDraft,
} from '@/logic/project'
import { blockerKey, blockerOf, relayDue, relayLeft, RELAY_TEXT, RELAY_TODO, SCRIPTED, type Blocker } from '@/logic/relay'
import { isSelectOnly, runSql as execSql, scoreQuery, sqlFile, sqlFileSource, type SqlResult } from '@/logic/sql'
import { runSuite, type Files, type PhpCase, type SuiteResult } from '@/php/harness'
import { getPhp } from '@/php/active'
import { effects } from '@/net/effects'
import { isReplica } from '@/net/mode'
import { useClockStore } from './clock'
import { useCodeStore } from './code'
import { useDocsStore } from './docs'
import { useGameStore } from './game'
import { useJiraStore } from './jira'
import { useMailStore } from './mail'
import { usePipelinesStore } from './pipelines'

export interface FeedItem {
  at: string
  text: string
  pts: number
  role: RoleId | null
  /** Équipe concernée (le fil de chaque équipe ne montre que le sien). */
  team: TeamId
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

/** Requête publiée par le DBA pour un lot (le score se mesure sans montrer la référence). */
export interface SqlPublication {
  query: string
  score: number
  ok: number
  total: number
  at: string
}

/** Jeux de données joués à la publication et en production : la base de dev + ceux du client (internes). */
const SQL_DATASETS = [DEV_DATA, ...ACCEPT_DATA]

/** Ce qu'un rôle a à faire sur le projet (guide, ATH, « Mon poste »). */
export interface TodoItem {
  lot: LotDef
  text: string
  app: PcAppId
}

/** Minimum de cas dans une recette pour pouvoir la valider. */
export const MIN_CASES = 3

const byId = (id: string) => LOTS.find((l) => l.id === id)!
/** Lots en jeu : ceux du jeu libre, ou seulement celui de la campagne pendant une mission. */
const inPlay = (l: LotDef) => (inCampaign() ? !!l.campaign : !l.campaign)
const lotsOf = (team: TeamId) => LOTS.filter((l) => l.team === team && inPlay(l))
const perTeam = <T>(v: () => T) => Object.fromEntries(TEAM_IDS.map((t) => [t, v()])) as Record<TeamId, T>
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/**
 * Projet TechShop, réalisé par deux équipes : l'état de chaque lot dans la chaîne et les points qu'il
 * rapporte à l'équipe qui le porte. Les vues (score, fil, à faire) sont celles de l'équipe du joueur ;
 * le pôle transverse voit les deux.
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

  const stages = ref<Record<string, Stage>>(Object.fromEntries(LOTS.map((l) => [l.id, l.preDone && inPlay(l) ? 'pret' : 'attente'])))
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
  /** Requête du DBA : brouillon, dernier résultat sur la base de dev, version publiée. */
  const sqlDrafts = ref<Record<string, string>>({})
  const sqlRuns = ref<Record<string, SqlResult>>({})
  const sqlPublished = ref<Record<string, SqlPublication>>({})
  const sqlBusy = ref(false)
  /** Évolutions : contenu du fichier du lot quand l'évolution est entrée dans le sprint (pour savoir si le Dev l'a modifié). */
  const baselines = ref<Record<string, string>>({})

  /** Le Dev a-t-il écrit (ou, pour une évolution, modifié) le code du lot ? */
  const isImplemented = (lot: LotDef, files: Files) => implemented(lot, files, baselines.value[lot.id])
  /** Évolution qui remplace le lot dans le sprint : ses règles prennent la place des anciennes. */
  const evolutionOf = (id: string) => LOTS.find((l) => l.evolves === id && ['pret', 'valide', 'livre', 'incident'].includes(stages.value[l.id] ?? ''))
  const superseded = (id: string) => !!evolutionOf(id)

  const teamScore = ref(perTeam(() => 0))
  const teamRevenue = ref(perTeam(() => 0))
  /** Points apportés par chaque rôle de chaque équipe (clé `rôle:équipe`, ou rôle seul pour le pôle transverse). */
  const contribByKey = ref<Record<string, number>>({})
  const allFeed = ref<FeedItem[]>([])
  const contribKey = (role: RoleId, team: TeamId) => (isTeamRole(role) ? `${role}:${team}` : role)
  /** Ce qui concerne le joueur : son équipe, ou les deux s'il est au pôle transverse. */
  const myTeams = computed(() => TEAM_IDS.filter((t) => game.concernsMe(t)))
  const sumMine = (r: Record<TeamId, number>) => myTeams.value.reduce((n, t) => n + r[t], 0)
  const score = computed(() => sumMine(teamScore.value))
  const revenue = computed(() => sumMine(teamRevenue.value))
  /** Apport de chaque rôle dans l'équipe du joueur. */
  const contrib = computed(
    () => Object.fromEntries(ROLES.map((r) => [r.id, contribByKey.value[contribKey(r.id, game.teamId)] ?? 0])) as Record<RoleId, number>,
  )
  const feed = computed(() => allFeed.value.filter((f) => game.concernsMe(f.team)))

  const now = () => `${clock.dayLabel.slice(0, 3)}. ${clock.label}`
  const nameOf = (role: RoleId, team: TeamId) => personForRole(role, team).name

  function log(team: TeamId, text: string, pts: number, role: RoleId | null) {
    allFeed.value.unshift({ at: now(), text, pts, role, team })
    if (allFeed.value.length > 120) allFeed.value.pop()
  }

  function award(role: RoleId | null, pts: number, text: string, team: TeamId) {
    teamScore.value[team] += pts
    if (role) {
      const k = contribKey(role, team)
      contribByKey.value[k] = (contribByKey.value[k] ?? 0) + pts
    }
    effects.points(team, pts)
    log(team, text, pts, role)
  }

  function notify(team: TeamId, roles: readonly RoleId[], text: string, icon: 'info' | 'tasks' | 'git' | 'board' = 'tasks') {
    effects.notify(team, roles, text, icon)
  }

  // ── Demandes du client ──────────────────────────────────────────────────────────────────

  function requestMail(lot: LotDef) {
    const lines = lot.mail.sentences.map((s) => s.text).join('\n')
    const parent = lot.evolves ? byId(lot.evolves) : null
    mail.deliver({
      from: 'client', to: ['ba', 'po'], team: lot.team, important: true,
      subject: `[${lot.key}] ${lot.mail.subject}`,
      body: parent
        ? `Bonjour ${personForRole('ba', lot.team).name.split(' ')[0]},\n\n« ${parent.titre} » (${parent.key}) tourne en production. Nous souhaitons le faire évoluer (« ${lot.titre} ») :\n\n${lines}\n\nCe qui marche aujourd’hui doit continuer à marcher. Merci de nous envoyer la spec de l’évolution dès qu’elle est prête.\n\nCordialement,\nMarc Lefèvre\nResponsable digital — TechShop`
        : `Bonjour ${personForRole('ba', lot.team).name.split(' ')[0]},\n\nVoici notre demande pour le lot « ${lot.titre} » :\n\n${lines}\n\nMerci de nous envoyer la spec dès qu’elle est prête.\n\nCordialement,\nMarc Lefèvre\nResponsable digital — TechShop`,
    })
  }

  /**
   * Le client envoie à l'équipe sa demande suivante (un lot à la fois, dans l'ordre du projet). Une
   * évolution n'arrive qu'une fois son lot d'origine en production.
   */
  function unlockNext(team: TeamId) {
    if (lotsOf(team).some((l) => stages.value[l.id] === 'besoin')) return
    const next = lotsOf(team).find((l) => stages.value[l.id] === 'attente' && (!l.evolves || stages.value[l.evolves] === 'livre'))
    if (!next) return
    stages.value[next.id] = 'besoin'
    requestMail(next)
    log(team, `Nouvelle demande du client pour ${ZONES[team].nom} : ${next.titre}`, 0, null)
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
    return specDone(lot, buildSpec(lot, d), false)
  }

  /** Spec publiée, par le BA joueur (points) ou par son collègue en relais (`pnj`, sans points). */
  function specDone(lot: LotDef, spec: PublishedSpec, pnj: boolean) {
    specs.value[lot.id] = spec
    writeSpecPage(lot, spec, nameOf('ba', lot.team))
    stages.value[lot.id] = 'spec'
    if (!pnj) award('ba', Math.round(POINTS.spec * spec.score), `Spec publiée : ${lot.titre}`, lot.team)
    notify(lot.team, ['po', 'qa', 'dev', 'dba'], `Spec publiée dans Confluence : ${lot.titre}`, 'info')
    unlockNext(lot.team)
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
    return enterSprint(lot, buildStory(lot, spec, d), false)
  }

  /** La story entre dans le sprint : ticket Jira, squelette du code. Points au PO joueur seulement. */
  function enterSprint(lot: LotDef, story: PublishedStory, pnj: boolean) {
    const id = lot.id
    stories.value[id] = story
    jira.add({
      key: lot.key, type: 'story', summary: lot.titre, description: storyDescription(lot, story), status: 'todo',
      priority: lot.valeur >= 4 ? 'highest' : lot.valeur >= 3 ? 'high' : 'medium', assignee: 'dev', reporter: 'po',
      points: story.estimation, epic: null, sprint: true, labels: ['lot', lot.epic.toLowerCase()], team: lot.team,
    })
    // Squelette pour les premiers lots ; ensuite le Dev crée le fichier lui-même. Une évolution part du code existant.
    if (lot.evolves) baselines.value[id] = lotSource(lot, code.committed)
    else if (lot.scaffold !== false && !(lot.code.file in code.committed))
      code.commitFiles({ [lot.code.file]: stubSource(lot) }, `chore(${lot.key}): squelette de ${lot.code.fn}()`, `${nameOf('po', lot.team)} (via Jira)`, now())
    stages.value[id] = 'pret'
    if (!pnj) award('po', Math.round(POINTS.story * story.score), `Story prête : ${lot.titre}`, lot.team)
    notify(lot.team, ['dev', 'qa', 'sm'], `${lot.key} entre dans le sprint : ${lot.titre}`, 'board')
    return story
  }

  // ── QA : recette ────────────────────────────────────────────────────────────────────────

  const canTest = (id: string) => ['spec', 'pret', 'valide', 'livre', 'incident'].includes(stages.value[id] ?? '')

  let caseSeq = 0
  const newCaseId = () => `c${++caseSeq}-${Math.random().toString(36).slice(2, 6)}`

  /** Tableau de cas d'un lot. Celui d'une évolution part de la recette du lot d'origine (non-régression). */
  function suite(id: string) {
    const parent = byId(id).evolves
    return (suites.value[id] ??= parent && published.value[parent] ? clone(published.value[parent]).map((c) => ({ ...c, id: newCaseId() })) : [])
  }

  function addCase(id: string) {
    // Identifiant unique même si deux QA ajoutent des cas en même temps (partie en ligne).
    suite(id).push({ id: newCaseId(), args: byId(id).code.params.map(() => ''), expected: '' })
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
    const author = nameOf('qa', lot.team)
    return code.commitFiles({ [testFile(lot)]: testFileSource(lot, valid, author) }, `test(${lot.key}): recette de ${lot.code.fn}() (${valid.length} cas)`, author, now())
  }

  /** Dernière exécution sur le dernier commit, sans échec. */
  const lastRunGreen = (id: string) => {
    const r = qaRuns.value[id]
    return !!r && r.hash === code.log[0]?.hash && !r.result.load && r.result.cases.length > 0 && r.result.cases.every((c) => c.ok)
  }

  function canValidate(id: string) {
    return ['pret', 'incident'].includes(stages.value[id] ?? '') && !testsDirty(id) && phpCases(id).length >= MIN_CASES && lastRunGreen(id) && isImplemented(byId(id), code.committed)
  }

  /**
   * Valide la recette : on mesure (sans le montrer) si les cas sont conformes au besoin du client
   * et s'ils détectent des défauts réalistes. Le score est affiché, jamais le détail.
   */
  async function validate(id: string) {
    if (!canValidate(id)) return null
    return validateRecette(id, false)
  }

  /** Recette validée et notée (sans montrer le détail) ; le relais d'un collègue ne rapporte pas de points. */
  async function validateRecette(id: string, pnj: boolean) {
    const lot = byId(id)
    const cases = phpCases(id)
    qaBusy.value[id] = true
    try {
      const ref = await runSuite(getPhp(), referenceFiles(LOTS, lot), cases)
      const conformes = ref.cases.filter((c) => c.ok).length
      let killed = 0
      for (const m of lot.mutants) {
        const r = await runSuite(getPhp(), mutantFiles(LOTS, lot, m), cases)
        if (r.load || r.cases.some((c) => !c.ok)) killed++
      }
      const s = recetteScore(killed, lot.mutants.length, conformes, cases.length)
      const first = !validations.value[id]
      validations.value[id] = { source: lotSource(lot, code.committed), hash: code.log[0]!.hash, score: s, killed, mutants: lot.mutants.length, conformes, total: cases.length }
      stages.value[id] = 'valide'
      jira.setStatus(lot.key, 'review')
      if (first && !pnj) award('qa', Math.round(POINTS.recette * s), `Recette validée : ${lot.titre}`, lot.team)
      else log(lot.team, `Recette revalidée : ${lot.titre}`, 0, 'qa')
      notify(lot.team, ['devops', 'po'], `Recette validée : ${lot.titre} — prêt pour la production`, 'tasks')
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
      team: lot.team, type: 'bug', summary: `Recette ${lot.key} : ${failed.length} cas en échec sur ${lot.code.fn}()`, priority: 'high', reporter: 'qa',
      description: `Recette jouée sur le commit ${run.hash} (${run.at}).\n\nCas en échec :\n${lines.join('\n')}\n\nVoir la spec : SPEC — ${lot.titre}.`,
    })
    jira.update(issue.key, { assignee: 'dev', sprint: true, labels: ['recette'] })
    bugs.value[id] = issue.key
    award('qa', POINTS.bug, `Anomalie ${issue.key} déclarée sur ${lot.titre}`, lot.team)
    notify(lot.team, ['dev'], `Nouvelle anomalie ${issue.key} sur ${lot.titre}`, 'board')
    return issue.key
  }

  /** Une anomalie se referme quand le Dev a corrigé et que la recette repasse au vert. */
  watch(
    () => Object.keys(qaRuns.value).map((id) => `${id}:${lastRunGreen(id)}`).join(),
    () => {
      if (isReplica()) return
      for (const id of Object.keys(bugs.value)) {
        if (lastRunGreen(id) && stages.value[id] !== 'incident') {
          jira.setStatus(bugs.value[id]!, 'done')
          delete bugs.value[id]
        }
      }
    },
  )

  // ── DBA : requête de données du lot ─────────────────────────────────────────────────────

  /** Le DBA peut travailler sur la requête dès que la spec est publiée. */
  const canQuery = (id: string) => !!byId(id).sql && ['spec', 'pret', 'valide', 'livre', 'incident'].includes(stages.value[id] ?? '')

  /** Exécute une requête sur une copie neuve de la base de dev (rien n'est conservé d'un essai à l'autre). */
  async function runSql(query: string, id?: string) {
    sqlBusy.value = true
    try {
      const r = await execSql(getPhp(), SCHEMA, DEV_DATA, query)
      if (id) sqlRuns.value[id] = r
      return r
    } finally {
      sqlBusy.value = false
    }
  }

  /**
   * Publie la requête du lot (une lecture seule) : versionnée dans sql/, notée sur la base de dev et
   * sur les données du client. Points à la première publication ; on peut republier sans points.
   */
  async function publishSql(id: string) {
    return publishQuery(id, false)
  }

  async function publishQuery(id: string, pnj: boolean) {
    const lot = byId(id)
    const query = sqlDrafts.value[id] ?? ''
    if (!lot.sql || !canQuery(id) || !isSelectOnly(query)) return null
    sqlBusy.value = true
    try {
      const s = await scoreQuery(getPhp(), SCHEMA, SQL_DATASETS, lot.sql, query)
      const first = !sqlPublished.value[id]
      sqlPublished.value[id] = { query, ...s, at: now() }
      const author = nameOf('dba', lot.team)
      code.commitFiles({ [sqlFile(lot.key)]: sqlFileSource(lot.key, lot.titre, lot.sql, query, author) }, `feat(${lot.key}): requête SQL « ${lot.titre} »`, author, now())
      if (first && !pnj) award('dba', Math.round(POINTS.sql * s.score), `Requête SQL publiée : ${lot.titre}`, lot.team)
      else log(lot.team, `Requête SQL republiée : ${lot.titre}`, 0, 'dba')
      notify(lot.team, ['dev', 'qa'], `Requête SQL publiée pour ${lot.key} : ${lot.titre}`, 'git')
      return sqlPublished.value[id]
    } finally {
      sqlBusy.value = false
    }
  }

  /** La requête publiée rend-elle le bon résultat sur toutes les données (celles du client comprises) ? */
  const sqlConforme = (id: string) => {
    const p = sqlPublished.value[id]
    return !byId(id).sql || (!!p && p.ok === p.total)
  }

  // ── Recettes jouées par le terminal et le pipeline ──────────────────────────────────────

  /** Toutes les recettes publiées présentes dans `files`, jouées sur ce code. */
  async function runRecettes(files: Files): Promise<SuiteRun[]> {
    const out: SuiteRun[] = []
    for (const lot of LOTS) {
      const cases = published.value[lot.id]
      // Un lot remplacé par son évolution : sa recette est reprise (et mise à jour) par celle de l'évolution.
      if (!cases?.length || !(testFile(lot) in files) || superseded(lot.id)) continue
      const php = phpCases(lot.id, cases)
      out.push({ className: `${fileBase(lot)}Test`, cases: php, result: await runSuite(getPhp(), files, php) })
    }
    return out
  }

  // ── Production (déclenchée par le pipeline du DevOps) ──────────────────────────────────

  /** Qui doit corriger l'anomalie de production d'un lot (le Dev pour le code, le DBA pour la requête). */
  const lastIncident = ref<Record<string, RoleId>>({})
  /** Code du lot au moment de l'anomalie de production (pour savoir s'il a été corrigé depuis). */
  const incidentSource = ref<Record<string, string>>({})

  /** Le code est bon mais les données ne le sont pas : la requête du DBA ne répond pas à la demande. */
  function sqlIncident(lot: LotDef) {
    lastIncident.value[lot.id] = 'dba'
    const p = sqlPublished.value[lot.id]!
    mail.deliver({
      from: 'client', to: ['po', 'dba', 'dev', 'devops'], team: lot.team, important: true, subject: `[${lot.key}] Données incorrectes en production`,
      body: `Bonjour,\n\nDepuis la dernière mise en production, « ${lot.titre} » affiche des données fausses : sur nos propres données, la liste obtenue n’est pas celle que nous attendons (${p.total - p.ok} vérification(s) sur ${p.total} en échec).\n\nRappel du besoin : ${lot.sql!.besoin}\n\nMerci de corriger rapidement.\n\nMarc Lefèvre`,
    })
    if (!bugs.value[lot.id]) {
      const issue = jira.create({
        team: lot.team, type: 'bug', summary: `Production : données de « ${lot.titre} » incorrectes (signalé par le client)`, priority: 'highest', reporter: 'po',
        description: `La requête ${sqlFile(lot.key)} ne rend pas le bon résultat sur les données du client (${p.ok}/${p.total} jeux conformes).\nBesoin : ${lot.sql!.besoin}\n\nRelire le besoin, penser aux cas limites (NULL, statuts, seuils, clients sans commande), republier la requête puis remettre en production.`,
      })
      jira.update(issue.key, { assignee: 'dba', sprint: true, labels: ['production', 'sql'] })
      bugs.value[lot.id] = issue.key
    }
    jira.setStatus(lot.key, 'progress')
    notify(lot.team, ['dba', 'devops', 'po'], `Données incorrectes en production : ${lot.titre}`, 'info')
  }

  /** Le client utilise la version en production : ses propres tests décident si le lot est livré. */
  async function onProduction(files: Files) {
    for (const lot of LOTS) {
      const st = stages.value[lot.id]!
      // Un lot remplacé par son évolution n'est plus vérifié sur ses anciennes règles.
      if (!['pret', 'valide', 'livre', 'incident'].includes(st) || superseded(lot.id) || !isImplemented(lot, files)) continue
      // Sans requête du DBA, la fonctionnalité n'a pas ses données : le lot attend.
      if (lot.sql && !sqlPublished.value[lot.id]) {
        if (st !== 'livre' && st !== 'incident') log(lot.team, `${lot.titre} : en attente de la requête SQL du DBA`, 0, null)
        continue
      }
      const r = await runSuite(getPhp(), files, acceptanceCases(lot))
      const codeOk = !r.load && r.cases.every((c) => c.ok)
      const sqlOk = sqlConforme(lot.id)
      const ok = codeOk && sqlOk
      if (ok) {
        if (st === 'livre') continue
        if (st === 'incident') award(lastIncident.value[lot.id] ?? 'dev', POINTS.correctif, `Anomalie de production corrigée : ${lot.titre}`, lot.team)
        else if (!everDelivered.value[lot.id]) {
          award('devops', POINTS.livraison, `En production : ${lot.titre}`, lot.team)
          if (validations.value[lot.id]?.source === lotSource(lot, files)) award('qa', POINTS.livraisonRecettee, `Livré tel que recetté : ${lot.titre}`, lot.team)
        }
        everDelivered.value[lot.id] = true
        stages.value[lot.id] = 'livre'
        jira.setStatus(lot.key, 'done')
        if (bugs.value[lot.id]) {
          jira.setStatus(bugs.value[lot.id]!, 'done')
          delete bugs.value[lot.id]
        }
        // Une évolution peut maintenant être demandée sur ce lot.
        unlockNext(lot.team)
        mail.deliver({
          from: 'client', to: ['po', 'ba', 'dev', 'qa', 'devops'], team: lot.team, subject: `[${lot.key}] Bien reçu en production`,
          body: `Bonjour,\n\nNous avons vérifié « ${lot.titre} » en production : tout est conforme à notre demande. Merci à toute l’équipe !\n\nMarc Lefèvre`,
        })
      } else {
        if (st === 'incident') continue
        stages.value[lot.id] = 'incident'
        incidentSource.value[lot.id] = lotSource(lot, code.committed)
        award('devops', POINTS.incident, `Anomalie en production : ${lot.titre}`, lot.team)
        if (codeOk) {
          sqlIncident(lot)
          continue
        }
        lastIncident.value[lot.id] = 'dev'
        const bad = r.cases.filter((c) => !c.ok).length
        const ex = r.cases.find((c) => !c.ok)
        const call = acceptanceCases(lot).find((c) => c.id === ex?.id)?.expr ?? ''
        mail.deliver({
          from: 'client', to: ['po', 'ba', 'dev', 'qa', 'devops'], team: lot.team, important: true, subject: `[${lot.key}] Anomalie en production`,
          body: `Bonjour,\n\nDepuis la dernière mise en production, « ${lot.titre} » ne respecte pas notre demande : ${bad} situation(s) sur ${r.cases.length} que nous avons vérifiées donnent un mauvais résultat.\n\nPar exemple, ${call} renvoie ${ex?.error ?? ex?.got}, ce n’est pas ce que dit notre demande.\n\nMerci de corriger rapidement.\n\nMarc Lefèvre`,
        })
        if (!bugs.value[lot.id]) {
          const issue = jira.create({
            team: lot.team, type: 'bug', summary: `Production : « ${lot.titre} » non conforme (signalé par le client)`, priority: 'highest', reporter: 'po',
            description: `Le client signale ${bad} situation(s) en erreur sur ${r.cases.length} vérifiées.\nExemple : ${call} → ${ex?.error ?? ex?.got}.\n\nRelire la spec, corriger, faire repasser la recette puis remettre en production.`,
          })
          jira.update(issue.key, { assignee: 'dev', sprint: true, labels: ['production'] })
          bugs.value[lot.id] = issue.key
        }
        jira.setStatus(lot.key, 'progress')
        notify(lot.team, ['dev', 'qa', 'devops', 'po'], `Anomalie en production : ${lot.titre}`, 'info')
      }
    }
  }

  // ── Chiffre d'affaires : les lots en production rapportent en continu ───────────────────

  const incomeOf = (team: TeamId) => incomePerMinute(lotsOf(team), stages.value)
  /** Revenus, avancement et livraisons vus par le joueur (son équipe, ou tout le projet au pôle transverse). */
  const myLots = computed(() => LOTS.filter((l) => inPlay(l) && game.concernsMe(l.team)))
  const income = computed(() => incomePerMinute(myLots.value, stages.value))
  const progress = computed(() => progressOf(myLots.value, stages.value))
  const delivered = computed(() => myLots.value.filter((l) => stages.value[l.id] === 'livre').length)
  const acc = perTeam(() => 0)
  watch(
    () => clock.elapsed,
    (t, prev) => {
      if (prev === undefined || t <= prev || isReplica()) return
      for (const team of TEAM_IDS) {
        acc[team] += (incomeOf(team) / 60) * (t - prev)
        const whole = Math.floor(acc[team])
        if (whole <= 0) continue
        acc[team] -= whole
        teamRevenue.value[team] += whole
        teamScore.value[team] += whole
        effects.points(team, whole)
      }
    },
  )

  // ── Relais des collègues : personne ne reste bloqué par un rôle qui n'avance pas ────────

  /**
   * Rôles tenus par un joueur (clé `rôle:équipe`, ou rôle seul au pôle). En solo : le joueur ; en ligne,
   * le serveur la tient à jour (`setPresence`).
   */
  const presence = ref<Record<string, boolean>>({})
  let presenceManaged = false
  function setPresence(seats: readonly { role: RoleId; team: TeamId }[]) {
    presenceManaged = true
    presence.value = Object.fromEntries(seats.map((x) => [contribKey(x.role, x.team), true]))
  }
  watch(
    () => [game.roleId, game.teamId],
    () => {
      if (!presenceManaged) presence.value = { [contribKey(game.roleId, game.teamId)]: true }
    },
    { immediate: true },
  )
  const isPresent = (role: RoleId, team: TeamId) => !!presence.value[contribKey(role, team)]

  /** Qui fait attendre le lot en ce moment. */
  function blocker(lot: LotDef): Blocker | null {
    return blockerOf({
      stage: stages.value[lot.id]!,
      implemented: isImplemented(lot, code.committed),
      bugOpen: !!bugs.value[lot.id] && stages.value[lot.id] === 'pret',
      needsSql: !!lot.sql,
      sqlOk: sqlConforme(lot.id) && (!lot.sql || !!sqlPublished.value[lot.id]),
      incidentRole: lastIncident.value[lot.id],
      fixedSinceIncident: !!incidentSource.value[lot.id] && lotSource(lot, code.committed) !== incidentSource.value[lot.id],
    })
  }

  /** Depuis quand (secondes réelles) le lot attend le même rôle pour la même étape. */
  const waiting = ref<Record<string, { key: string; since: number; warned?: boolean }>>({})
  const relaying = new Set<string>()

  /** Pour l'interface : qui bloque le lot, son collègue, et le temps restant avant qu'il s'en charge. */
  function relayInfo(id: string) {
    const lot = byId(id)
    const b = blocker(lot)
    const w = waiting.value[id]
    if (!b || !w || w.key !== blockerKey(b)) return null
    return { ...b, colleague: nameOf(b.role, lot.team), left: relayLeft(clock.realSeconds - w.since, isPresent(b.role, lot.team)), todo: RELAY_TODO[b.step] }
  }

  /** Le collègue PNJ fait l'étape qui bloque le lot. */
  async function relay(lot: LotDef, b: Blocker) {
    const who = nameOf(b.role, lot.team)
    switch (b.step) {
      case 'spec':
        specDone(lot, buildSpec(lot, perfectSpecDraft(lot)), true)
        break
      case 'story':
        enterSprint(lot, buildStory(lot, specs.value[lot.id]!, perfectStoryDraft(lot, specs.value[lot.id]!)), true)
        break
      case 'code': {
        const files = referenceFiles(LOTS, lot)
        if (lotSource(lot, code.committed) === files[lot.code.file]) {
          // Le code est déjà le bon : l'anomalie venait de la recette, la QA la reprend.
          if (bugs.value[lot.id]) {
            jira.setStatus(bugs.value[lot.id]!, 'done')
            delete bugs.value[lot.id]
          }
          return
        }
        code.commitFiles({ [lot.code.file]: files[lot.code.file]! }, `${lot.evolves ? 'feat' : 'fix'}(${lot.key}): ${lot.code.fn}() (relais)`, who, now())
        break
      }
      case 'sql':
        if (!lot.sql) return
        sqlDrafts.value[lot.id] = lot.sql.reference
        await publishQuery(lot.id, true)
        break
      case 'recette': {
        const cases = exampleCases(lot)
        // La recette du joueur est gardée si elle existe ; sinon celle du collègue (exemples de la spec).
        if (!published.value[lot.id]?.length) {
          suites.value[lot.id] = clone(cases)
          published.value[lot.id] = clone(cases)
          code.commitFiles({ [testFile(lot)]: testFileSource(lot, cases, who) }, `test(${lot.key}): recette de ${lot.code.fn}() (relais)`, who, now())
        }
        await runQa(lot.id)
        // Rouge alors que le code est celui attendu : c'est la recette qui se trompe, le collègue la refait.
        if (!lastRunGreen(lot.id) && lotSource(lot, code.committed) === referenceFiles(LOTS, lot)[lot.code.file]) {
          suites.value[lot.id] = clone(cases)
          published.value[lot.id] = clone(cases)
          code.commitFiles({ [testFile(lot)]: testFileSource(lot, cases, who) }, `test(${lot.key}): recette corrigée (relais)`, who, now())
          await runQa(lot.id)
        }
        if (lastRunGreen(lot.id)) await validateRecette(lot.id, true)
        else if (!bugs.value[lot.id]) reportBug(lot.id)
        break
      }
      case 'prod':
        if (!usePipelinesStore().autoDeploy(`${who} (relais)`)) return
        break
    }
    log(lot.team, `${who} (collègue) a ${RELAY_TEXT[b.step]} : ${lot.titre}`, 0, null)
  }

  /** Toutes les 2 s : chaque lot qui attend trop longtemps est relayé (serveur, ou jeu en solo). */
  watch(
    () => Math.floor(clock.realSeconds / 2),
    () => {
      // En campagne, le script décide de qui fait quoi : pas de relais.
      if (isReplica() || inCampaign()) return
      const t = clock.realSeconds
      for (const lot of LOTS) {
        const b = blocker(lot)
        const key = blockerKey(b)
        const w = waiting.value[lot.id]
        if (!b) {
          if (w) delete waiting.value[lot.id]
          continue
        }
        if (!w || w.key !== key) {
          waiting.value[lot.id] = { key, since: t }
          continue
        }
        if (relaying.has(lot.id)) continue
        const present = isPresent(b.role, lot.team)
        const due = relayDue(t - w.since, present)
        if (due === 'warn' && !w.warned) {
          w.warned = true
          notify(lot.team, [b.role], `${lot.key} t’attend : sans nouvelle d’ici 1 min, ${nameOf(b.role, lot.team).split(' ')[0]} s’occupera de ${RELAY_TODO[b.step]}.`, 'tasks')
        } else if (due === 'act') {
          relaying.add(lot.id)
          // On repart de zéro : si le relais n'a rien pu faire (pipeline pas prêt), on retentera plus tard.
          waiting.value[lot.id] = { key, since: t }
          void relay(lot, b).finally(() => relaying.delete(lot.id))
        }
      }
    },
  )

  // ── Ce que chaque rôle a à faire ────────────────────────────────────────────────────────

  /** À faire pour un rôle : les lots de l'équipe du joueur (les deux au pôle transverse). */
  function todoFor(role: RoleId, team: TeamId = game.teamId): TodoItem[] {
    const out: TodoItem[] = []
    for (const lot of LOTS) {
      if (!inPlay(lot) || !concerns(role, team, lot.team)) continue
      const st = stages.value[lot.id]!
      if (role === 'ba' && st === 'besoin') out.push({ lot, text: `Écrire la spec « ${lot.titre} »`, app: 'work' })
      if (role === 'po' && st === 'spec') out.push({ lot, text: `Préparer la story « ${lot.titre} »`, app: 'work' })
      if (role === 'dev' && (st === 'pret' || (st === 'incident' && lastIncident.value[lot.id] !== 'dba')))
        out.push({ lot, text: `${st === 'incident' ? 'Corriger' : lot.preDone ? 'Corriger le bug de' : lot.evolves ? 'Faire évoluer' : lot.scaffold === false && !(lot.code.file in code.committed) ? `Créer ${lot.code.file} :` : 'Coder'} ${lot.code.fn}() — ${lot.key}`, app: 'code' })
      if (role === 'qa' && ['spec', 'pret', 'incident'].includes(st))
        out.push({ lot, text: `${published.value[lot.id]?.length ? 'Faire passer' : 'Écrire'} la recette « ${lot.titre} »`, app: 'tests' })
      if (role === 'dba' && lot.sql && ['spec', 'pret', 'valide', 'incident'].includes(st) && (!sqlPublished.value[lot.id] || (st === 'incident' && lastIncident.value[lot.id] === 'dba')))
        out.push({ lot, text: `${sqlPublished.value[lot.id] ? 'Corriger' : 'Écrire'} la requête « ${lot.titre} »`, app: 'sql' })
      if (role === 'devops' && st === 'valide') out.push({ lot, text: `Mettre en production « ${lot.titre} »`, app: 'pipelines' })
    }
    return out
  }

  // ── Lot déjà engagé avant l'arrivée des joueurs (TS-44) + premières demandes ───────────

  for (const lot of LOTS.filter((l) => l.preDone && inPlay(l))) {
    const spec = buildSpec(lot, perfectSpecDraft(lot))
    specs.value[lot.id] = spec
    writeSpecPage(lot, spec, nameOf('ba', lot.team))
    stories.value[lot.id] = { text: '', criteres: spec.regles.map((r) => r.text), estimation: lot.complexite, score: 1 }
    suites.value[lot.id] = clone(PANIER_SEED_CASES)
    published.value[lot.id] = clone(PANIER_SEED_CASES)
    // La requête de ce lot a été écrite avant ton arrivée par le DBA de l'équipe.
    if (lot.sql) sqlPublished.value[lot.id] = { query: lot.sql.reference, score: 1, ok: SQL_DATASETS.length, total: SQL_DATASETS.length, at: '' }
  }
  // Lots déjà avancés par les collègues avant l'arrivée des joueurs : chaque rôle a du travail tout de suite.
  for (const lot of LOTS.filter((l) => l.startAt && SCRIPTED.start && inPlay(l))) {
    const spec = buildSpec(lot, perfectSpecDraft(lot))
    specs.value[lot.id] = spec
    writeSpecPage(lot, spec, nameOf('ba', lot.team))
    stages.value[lot.id] = 'spec'
    if (lot.startAt === 'pret') enterSprint(lot, buildStory(lot, spec, perfectStoryDraft(lot, spec)), true)
  }
  // En campagne, le lot n'arrive que si la mission commence par la demande du client.
  if (!CAMPAIGN.mission || missionById(CAMPAIGN.mission)?.lotStart === 'besoin') for (const team of TEAM_IDS) unlockNext(team)

  return {
    lots: LOTS.filter(inPlay), myLots, stages, specDrafts, specs, storyDrafts, stories, suites, published, qaRuns, qaBusy, validations, bugs,
    score, revenue, contrib, feed, income, progress, delivered, teamScore, teamRevenue, allFeed, incomeOf, lotsOf,
    byId, stageInfo, specDraft, publishSpec, storyDraft, publishStory, canTest, suite, addCase, removeCase, phpCases, testsDirty,
    baselines, isImplemented, superseded, evolutionOf,
    lastIncident, sqlDrafts, sqlRuns, sqlPublished, sqlBusy, canQuery, runSql, publishSql, sqlConforme,
    runQa, publishTests, lastRunGreen, canValidate, validate, reportBug, runRecettes, onProduction, todoFor,
    incidentSource, presence, setPresence, waiting, relayInfo,
  }
})
