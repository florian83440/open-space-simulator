import type { RoleId } from '@/data/roles'
import type { PcAppId } from '@/data/workstation'
import type { LotDef, PublishedSpec } from './project'
import { seededRng, shuffle } from './random'

// Mode Campagne (pur, portable serveur) : une mission est un script de tâches dans un ordre imposé,
// regroupées en actes (docs/campagne.md, qui contient les réponses : jamais affiché aux joueurs).
// - Une tâche « événement » se valide quand l'état du jeu la montre faite (`check`) : on fait le travail
//   dans les vrais outils (Outlook, Confluence, ateliers BA / PO…).
// - Une tâche « interactive » (`ui`) se fait dans la fenêtre de mission ou dans le mail concerné : on choisit,
//   on ordonne, on classe. Une seule réponse, notée sans jamais montrer la correction.
// La mission est validée quand toutes les tâches sont faites ; le score /100 se calcule par livrable.

export type MissionId = 'm1' | 'm2'

/** Mission en cours (choisie à l'accueil, avant le chargement du jeu) ; null = jeu libre. */
export const CAMPAIGN: { mission: MissionId | null } = { mission: null }
export const inCampaign = () => CAMPAIGN.mission !== null
export function setCampaign(m: MissionId | null) {
  CAMPAIGN.mission = m
}

/** Où se fait une tâche interactive. */
export type Where = 'pc' | 'meeting' | 'any'

/** Ce que le jeu montre aux scripts (instantané des stores, construit par stores/campaign.ts). */
export interface Ctx {
  role: RoleId
  /** Étape de l'intégration avec Claire. */
  welcomeStep: string
  /** Place où le joueur est assis. */
  seat: string | null
  /** Le mail dont le sujet contient `match` est-il lu dans la boîte de `role` ? */
  mailRead: (role: RoleId, match: string) => boolean
  /** Réunions créées par les joueurs pendant la mission. */
  events: readonly CtxEvent[]
  spec: (lot: string) => PublishedSpec | undefined
  story: (lot: string) => { score: number; estimation: number } | undefined
  /** Page Confluence publiée ? */
  page: (id: string) => boolean
  /** Réponse donnée à une tâche interactive (undefined si pas encore faite). */
  answer: (task: string) => unknown
}

export interface CtxEvent {
  type: string
  title: string
  day: number
  start: number
  duration: number
  room: string
  attendees: readonly RoleId[]
  repeat?: string
}

/** Une option à choisir ; `score` de 0 à 1 (interne), `reply` : ce que répond le personnage. */
export interface Opt {
  text: string
  score: number
  reply?: string
}

type Dyn<T> = T | ((c: Ctx) => T)
export const val = <T>(x: Dyn<T>, c: Ctx): T => (typeof x === 'function' ? (x as (c: Ctx) => T)(c) : x)

export interface Item {
  id: string
  label: string
  /** Points d'estimation (sélection du sprint). */
  points?: number
}

export type TaskUi =
  /** Un personnage parle ; on continue. */
  | { type: 'talk'; speaker: string; lines: string[] }
  /** Une réponse parmi plusieurs (mélangées). `mail` : affichée sous ce mail (sujet contenant le texte) dans Outlook. */
  | { type: 'choice'; speaker?: string; prompt: Dyn<string>; options: Dyn<Opt[]>; mail?: string }
  /** Plusieurs choix d'un coup (formulaire). */
  | { type: 'form'; prompt: string; fields: { label: string; options: Opt[] }[] }
  /** Poser `pick` questions parmi les options : la réponse du personnage s'affiche après chaque question. */
  | { type: 'questions'; speaker: string; prompt: string; pick: number; options: Opt[] }
  /** Remettre des éléments dans l'ordre. */
  | { type: 'order'; prompt: string; items: Dyn<Item[]>; score: (order: string[]) => number }
  /** Ranger chaque élément dans une catégorie. */
  | { type: 'classify'; prompt: string; classes: string[]; items: (Item & { answer: number })[] }
  /** Saisir un nombre. */
  | { type: 'number'; prompt: string; info: string[]; unit: string; score: (n: number) => number }
  /** Choisir des éléments (sélection du sprint) ; `react` : remarque d'un collègue sur la sélection en cours. */
  | { type: 'select'; prompt: Dyn<string>; items: Dyn<Item[]>; score: (ids: string[], c: Ctx) => number; react?: (total: number) => string | null }
  /** Cocher les lignes à retenir. */
  | { type: 'checks'; prompt: string; items: { text: string; good: boolean }[] }
  /** Daily animé par le SM : donner la parole à chacun, tenir le temps, compte rendu. */
  | { type: 'daily'; members: { role: RoleId; line: string }[]; interrupt: { after: RoleId; speaker: string; text: string; options: Opt[] }; report: { text: string; good: boolean }[] }
  /** Une action à confirmer (publier, démarrer). */
  | { type: 'confirm'; prompt: Dyn<string>; button: string }
  /** Bilan de fin de mission. */
  | { type: 'bilan' }

export interface CTask {
  id: string
  act: number
  /** Rôle qui fait la tâche ('all' : tous les joueurs de la mission). */
  role: RoleId | 'all'
  title: string
  /** Marche à suivre (la forme, jamais la réponse). */
  how: string[]
  where?: Where
  /** Outil où se passe la tâche (pour le guide). */
  app?: PcAppId
  /** Tâche « événement » : faite quand le jeu le montre. */
  check?: (c: Ctx) => boolean
  /** Qualité d'une tâche « événement » (0 à 1). */
  quality?: (c: Ctx) => number
  ui?: TaskUi
  /** Livrable noté auquel la tâche compte. */
  group?: string
  /** Tâche sautée selon le déroulé (ex. : rien à corriger). */
  skip?: (c: Ctx) => boolean
  /** Effet à déclencher une fois la tâche faite (stores/campaign.ts). */
  effect?: string
}

export interface Act {
  n: number
  title: string
  /** Moment du script : l'horloge y avance à l'entrée dans l'acte (jamais en arrière). */
  at?: (c: Ctx) => { day: number; minute: number }
  /** Effet à l'entrée dans l'acte (mails, tickets…). */
  effect?: string
}

export interface MissionDef {
  id: MissionId
  n: number
  title: string
  phase: string
  summary: string
  /** Rôles jouables, dans l'ordre (le premier commence en solo). */
  roles: RoleId[]
  /** Le lot de la campagne commence à cette étape ('besoin' : mail du client à l'arrivée). */
  lotStart?: 'besoin'
  /** Ce que dit Claire dans la salle d'intégration (remplace l'intégration du jeu libre). */
  briefing: { accueil: string[]; projet: string[] }
  acts: Act[]
  tasks: CTask[]
  groups: { id: string; label: string; points: number }[]
  /** Commentaires de Claire au bilan : sur la forme, jamais la réponse. */
  bilan: (groups: Record<string, number>, c: Ctx) => string[]
}

/** Résultat d'une tâche faite. */
export interface Done {
  score?: number
  answer?: unknown
}
export type Progress = Record<string, Done>

const isSkipped = (t: CTask, c: Ctx) => !!t.skip?.(c)

/** Tâche en cours : la première ni faite ni sautée. */
export function currentTask(m: MissionDef, p: Progress, c: Ctx): CTask | null {
  return m.tasks.find((t) => !p[t.id] && !isSkipped(t, c)) ?? null
}

/** État de chaque tâche pour l'affichage. */
export function taskStates(m: MissionDef, p: Progress, c: Ctx) {
  const cur = currentTask(m, p, c)
  return m.tasks.map((t) => ({ task: t, state: p[t.id] ? 'done' : isSkipped(t, c) ? 'skipped' : t === cur ? 'current' : 'locked' }) as const)
}

/**
 * Avance les tâches « événement » déjà faites dans le jeu, dans l'ordre (une tâche finie dans l'outil avant
 * son tour est validée dès qu'elle devient la tâche en cours). Renvoie les tâches validées.
 */
export function advance(m: MissionDef, p: Progress, c: Ctx): CTask[] {
  const out: CTask[] = []
  for (let t = currentTask(m, p, c); t && t.check && t.check(c); t = currentTask(m, p, c)) {
    p[t.id] = t.quality ? { score: clamp(t.quality(c)) } : {}
    out.push(t)
  }
  return out
}

const clamp = (x: number) => Math.max(0, Math.min(1, x))
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** Note (0 à 1) d'une réponse à une tâche interactive. */
export function scoreAnswer(ui: TaskUi, answer: unknown, c: Ctx): number | undefined {
  switch (ui.type) {
    case 'choice':
      return val(ui.options, c)[answer as number]?.score ?? 0
    case 'form':
      return mean(ui.fields.map((f, i) => f.options[(answer as number[])[i]!]?.score ?? 0))
    case 'questions': {
      const asked = answer as number[]
      return clamp(asked.reduce((a, i) => a + (ui.options[i]?.score ?? 0), 0) / bestOf(ui.options.map((o) => o.score), ui.pick))
    }
    case 'order':
      return clamp(ui.score(answer as string[]))
    case 'classify':
      return ui.items.filter((it, i) => (answer as number[])[i] === it.answer).length / ui.items.length
    case 'number':
      return clamp(ui.score(answer as number))
    case 'select':
      return clamp(ui.score(answer as string[], c))
    case 'checks':
      return checksScore(ui.items, answer as number[])
    case 'daily': {
      const a = answer as { choice: number; report: number[] }
      return mean([1, ui.interrupt.options[a.choice]?.score ?? 0, checksScore(ui.report, a.report)])
    }
    default:
      return undefined
  }
}

/** Somme des `k` meilleures notes (au moins 1 : une question utile suffit à ne pas diviser par 0). */
function bestOf(scores: number[], k: number) {
  return Math.max(1e-9, [...scores].sort((a, b) => b - a).slice(0, k).reduce((a, b) => a + Math.max(0, b), 0))
}

/** Lignes cochées : part des lignes bien traitées (cochée si à retenir, laissée sinon). */
export function checksScore(items: readonly { good: boolean }[], picked: readonly number[]) {
  return items.filter((it, i) => it.good === picked.includes(i)).length / items.length
}

/** Notes par livrable (0 à 1) : moyenne des tâches notées du livrable, une tâche manquante compte 0. */
export function groupScores(m: MissionDef, p: Progress, c: Ctx): Record<string, number> {
  const out: Record<string, number> = {}
  for (const g of m.groups) {
    const ts = m.tasks.filter((t) => t.group === g.id && !isSkipped(t, c))
    out[g.id] = mean(ts.map((t) => p[t.id]?.score ?? 0))
  }
  return out
}

/** Score sur 100. */
export function missionScore(m: MissionDef, p: Progress, c: Ctx): number {
  const g = groupScores(m, p, c)
  return Math.round(m.groups.reduce((a, x) => a + x.points * (g[x.id] ?? 0), 0))
}

/** ★ mission validée · ★★ ≥ 60 · ★★★ ≥ 85. */
export const stars = (complete: boolean, score: number) => (!complete ? 0 : score >= 85 ? 3 : score >= 60 ? 2 : 1)

/** Ordre d'affichage mélangé, stable pour une tâche donnée (la bonne réponse n'est jamais en premier exprès). */
export function shuffledIndexes(seed: string, n: number): number[] {
  const h = [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)
  return shuffle([...Array(n).keys()], seededRng(h))
}

// ── Relecture croisée de la spec (mission 1) ──────────────────────────────────────────────

export type SpecFlaw = 'manquante' | 'vague' | 'exemple' | 'hors'

/** Faiblesses réelles d'une spec publiée (le PO doit en signaler une, ou « rien » si elle est parfaite). */
export function specFlaws(lot: LotDef, spec: PublishedSpec): SpecFlaw[] {
  const out: SpecFlaw[] = []
  const covered = new Set(spec.regles.map((r) => r.rule).filter(Boolean))
  if (lot.rules.some((r) => !covered.has(r.id))) out.push('manquante')
  const quality = (text: string) => lot.rules.flatMap((r) => r.choices).find((c) => c.text === text)?.q
  if (spec.regles.some((r) => r.rule && quality(r.text) !== 'ok')) out.push('vague')
  if (spec.regles.some((r) => !r.rule)) out.push('hors')
  const bad = lot.rules.some((r, i) => {
    const v = spec.exemples[i]?.valeur.replace(/\s|€/g, '').replace(',', '.')
    return v === undefined || Math.abs(Number(v) - Number(r.exemple.attendu)) > 0.005
  })
  if (bad) out.push('exemple')
  return out
}
