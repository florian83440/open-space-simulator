// Moteur de tâches métier (gabarit commun à tous les rôles, cf. docs/parcours-roles.md).
// Logique pure (ni Vue ni Babylon) : portable côté serveur en V4.
// Le retour est toujours un SCORE : on ne révèle jamais quelle réponse était la bonne.

import type { RoleId } from '@/data/roles'
import { shuffle, type Rng } from './random'

export type TaskKind = 'trier' | 'ordonner' | 'composer' | 'completer' | 'choisir' | 'trouver' | 'stories'

interface TaskBase {
  id: string
  role: RoleId
  titre: string
  /** Consigne courte, qui ne guide pas le fond. */
  consigne: string
  /** Document de travail affiché au-dessus (mail client, logs, extrait de spec…). */
  support?: string
  /** Support en police à chasse fixe (code, logs). */
  mono?: boolean
  difficulte: number
  tuto?: boolean
}

/** Ranger chaque étiquette dans la bonne colonne. `items[i][1]` = indice de colonne attendu. */
export interface TrierTask extends TaskBase {
  kind: 'trier'
  cats: string[]
  items: [string, number][]
}
/** Remettre dans l'ordre. `items` est donné dans l'ordre attendu (affiché mélangé). */
export interface OrdonnerTask extends TaskBase {
  kind: 'ordonner'
  items: string[]
  /** Libellés des extrémités (« plus prioritaire » / « moins prioritaire »). */
  ends?: [string, string]
}
/** Remplir des emplacements avec des pièces. `pieces[i][1]` = emplacement attendu ou null (piège). */
export interface ComposerTask extends TaskBase {
  kind: 'composer'
  slots: string[]
  pieces: [string, number | null][]
}
/** Texte à trous : `{{bonne|piège|piège}}` (la 1ʳᵉ option est la bonne, affichage mélangé). */
export interface CompleterTask extends TaskBase {
  kind: 'completer'
  text: string
}
/** Choix unique ou multiple (si plusieurs bonnes réponses). */
export interface ChoisirTask extends TaskBase {
  kind: 'choisir'
  options: string[]
  answers: number[]
}
/** Trouver LA ligne fautive (une seule tentative). */
export interface TrouverTask extends TaskBase {
  kind: 'trouver'
  lines: string[]
  answer: number
}
/** Atelier user stories du PO : 3 stories cohérentes à composer (pièges inclus). */
export interface StoriesTask extends TaskBase {
  kind: 'stories'
  brief: string
  columns: { role: string[]; action: string[]; benefit: string[] }
  /** Triplets [rôle, action, bénéfice] d'indices formant une story cohérente. */
  valid: [number, number, number][]
}

export type Task = TrierTask | OrdonnerTask | ComposerTask | CompleterTask | ChoisirTask | TrouverTask | StoriesTask

// ---------------------------------------------------------------------------------------------
// Texte à trous

export interface Blank {
  options: string[]
}
export type TextPart = string | { blank: number }

export function parseCompleter(text: string): { parts: TextPart[]; blanks: Blank[] } {
  const parts: TextPart[] = []
  const blanks: Blank[] = []
  const re = /\{\{([^}]+)\}\}/g
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push({ blank: blanks.length })
    blanks.push({ options: m[1]!.split('|').map((s) => s.trim()) })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return { parts, blanks }
}

// ---------------------------------------------------------------------------------------------
// Réponse du joueur (état de travail) — une forme par type de tâche

export type Answer =
  | { kind: 'trier'; placed: (number | null)[] }
  | { kind: 'ordonner'; order: number[] }
  | { kind: 'composer'; slots: (number | null)[] }
  | { kind: 'completer'; picks: (number | null)[] }
  | { kind: 'choisir'; checked: number[] }
  | { kind: 'trouver'; picked: number | null }
  | { kind: 'stories'; rows: [number | null, number | null, number | null][] }

/** Réponse vierge ; l'ordre de départ des tâches « ordonner » est mélangé (jamais déjà juste). */
export function emptyAnswer(task: Task, rng: Rng = Math.random): Answer {
  switch (task.kind) {
    case 'trier':
      return { kind: 'trier', placed: task.items.map(() => null) }
    case 'ordonner': {
      const ids = task.items.map((_, i) => i)
      let order = shuffle(ids, rng)
      for (let k = 0; k < 5 && order.every((v, i) => v === i); k++) order = shuffle(ids, rng)
      return { kind: 'ordonner', order }
    }
    case 'composer':
      return { kind: 'composer', slots: task.slots.map(() => null) }
    case 'completer':
      return { kind: 'completer', picks: parseCompleter(task.text).blanks.map(() => null) }
    case 'choisir':
      return { kind: 'choisir', checked: [] }
    case 'trouver':
      return { kind: 'trouver', picked: null }
    case 'stories':
      return { kind: 'stories', rows: [0, 1, 2].map(() => [null, null, null] as [null, null, null]) }
  }
}

/** La réponse est-elle complète (bouton Valider actif) ? */
export function isComplete(task: Task, a: Answer): boolean {
  switch (a.kind) {
    case 'trier':
      return a.placed.every((p) => p !== null)
    case 'ordonner':
      return true
    case 'composer':
      return a.slots.every((s) => s !== null)
    case 'completer':
      return a.picks.every((p) => p !== null)
    case 'choisir':
      return task.kind === 'choisir' && (task.answers.length > 1 ? a.checked.length > 0 : a.checked.length === 1)
    case 'trouver':
      return a.picked !== null
    case 'stories':
      return a.rows.every((r) => r.every((x) => x !== null))
  }
}

// ---------------------------------------------------------------------------------------------
// Barème

export interface TaskResult {
  /** 0..1 */
  score: number
  /** Libellé chiffré, sans correction (« 3 / 4 »). */
  detail: string
  pts: number
}

/** Points maximum d'une tâche : petites récompenses pour le tuto, puis selon la difficulté. */
export function maxPoints(task: Task): number {
  return task.tuto ? 5 : 10 + 5 * (task.difficulte - 1)
}

function ratio(good: number, tot: number, unit: string): { score: number; detail: string } {
  return { score: tot ? good / tot : 0, detail: `${good} / ${tot} ${unit}` }
}

export function scoreTask(task: Task, a: Answer): TaskResult {
  let r: { score: number; detail: string }
  if (task.kind === 'trier' && a.kind === 'trier') {
    const good = task.items.filter(([, cat], i) => a.placed[i] === cat).length
    r = ratio(good, task.items.length, 'bien rangées')
  } else if (task.kind === 'ordonner' && a.kind === 'ordonner') {
    // Paires (i < j) dans le bon ordre relatif : ordre partiellement juste = score partiel.
    let good = 0
    let tot = 0
    for (let i = 0; i < a.order.length; i++)
      for (let j = i + 1; j < a.order.length; j++) {
        tot++
        if (a.order[i]! < a.order[j]!) good++
      }
    r = { score: tot ? good / tot : 0, detail: `ordre juste à ${Math.round((tot ? good / tot : 0) * 100)} %` }
  } else if (task.kind === 'composer' && a.kind === 'composer') {
    const good = a.slots.filter((p, s) => p !== null && task.pieces[p]![1] === s).length
    r = ratio(good, task.slots.length, 'bien placées')
  } else if (task.kind === 'completer' && a.kind === 'completer') {
    const good = a.picks.filter((p) => p === 0).length
    r = ratio(good, a.picks.length, 'trous justes')
  } else if (task.kind === 'choisir' && a.kind === 'choisir') {
    if (task.answers.length === 1) {
      const ok = a.checked[0] === task.answers[0]
      r = { score: ok ? 1 : 0, detail: ok ? 'bonne réponse' : 'réponse incorrecte' }
    } else {
      const hits = a.checked.filter((c) => task.answers.includes(c)).length
      const wrong = a.checked.length - hits
      const score = Math.max(0, (hits - wrong) / task.answers.length)
      r = { score, detail: `réussite ${Math.round(score * 100)} %` }
    }
  } else if (task.kind === 'trouver' && a.kind === 'trouver') {
    const ok = a.picked === task.answer
    r = { score: ok ? 1 : 0, detail: ok ? 'bonne ligne' : "ce n'était pas la bonne ligne" }
  } else if (task.kind === 'stories' && a.kind === 'stories') {
    const used = new Set<number>()
    let ok = 0
    for (const row of a.rows) {
      const k = task.valid.findIndex((v, i) => !used.has(i) && v[0] === row[0] && v[1] === row[1] && v[2] === row[2])
      if (k >= 0) {
        used.add(k)
        ok++
      }
    }
    r = ratio(ok, a.rows.length, 'stories cohérentes')
  } else {
    throw new Error(`Réponse ${a.kind} incompatible avec la tâche ${task.kind}`)
  }
  return { ...r, pts: Math.round(r.score * maxPoints(task)) }
}

// ---------------------------------------------------------------------------------------------
// Tirage : sans répétition, difficulté croissante

/**
 * Prochaine tâche d'un rôle : parmi celles pas encore faites, la difficulté la plus basse, au hasard
 * dans ce palier. Quand tout est fait, on recommence (sans reprendre la dernière tâche).
 */
export function pickNext<T extends { id: string; difficulte: number }>(pool: readonly T[], done: ReadonlySet<string>, last: string | null, rng: Rng = Math.random): T | null {
  if (!pool.length) return null
  let left = pool.filter((t) => !done.has(t.id))
  if (!left.length) left = pool.filter((t) => t.id !== last)
  if (!left.length) left = [...pool]
  const min = Math.min(...left.map((t) => t.difficulte))
  const tier = left.filter((t) => t.difficulte === min)
  return tier[Math.floor(rng() * tier.length)]!
}
