// Logique de l'ATH (pure, portable serveur) : niveaux d'XP, statut des collègues, énergie / stress.

import type { RoleId } from '@/data/roles'
import { occursOn, type Repeat } from './recurrence'

/* ---------- Niveaux ---------- */

/** XP nécessaire pour passer un niveau (constante : lisible pour les étudiants). */
export const XP_PER_LEVEL = 100

export interface Level {
  level: number
  xp: number
  xpMax: number
}

/** Niveau 1 à 0 XP, +1 niveau tous les XP_PER_LEVEL points de tâches. */
export function levelOf(points: number): Level {
  const p = Math.max(0, Math.floor(points))
  return { level: Math.floor(p / XP_PER_LEVEL) + 1, xp: p % XP_PER_LEVEL, xpMax: XP_PER_LEVEL }
}

/* ---------- Statut des collègues ---------- */

export type MemberStatus = 'dispo' | 'reunion' | 'concentre' | 'pause' | 'absent'

export const STATUS_LABEL: Record<MemberStatus, string> = {
  dispo: 'Dispo',
  reunion: 'En réunion',
  concentre: 'Concentré·e',
  pause: 'Pause café',
  absent: 'Absent·e',
}

export interface MeetingSlot {
  day: number
  repeat?: Repeat
  start: number
  duration: number
  attendees: readonly RoleId[]
}

/** Hachage entier stable (FNV-1a) → [0, 1). */
function hash01(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

/** Durée d'un créneau d'activité d'un collègue (minutes). */
const SLOT = 20

/**
 * Statut d'un collègue à une heure donnée : en réunion d'après le calendrier, sinon un tirage
 * déterministe par créneau de 20 min (même résultat pour tous les joueurs, réglable par graine).
 */
export function memberStatus(
  id: string,
  role: RoleId | undefined,
  day: number,
  minutes: number,
  meetings: readonly MeetingSlot[],
  seed = 0,
): MemberStatus {
  if (role && meetings.some((e) => occursOn(e, day) && e.attendees.includes(role) && minutes >= e.start && minutes < e.start + e.duration))
    return 'reunion'
  const r = hash01(`${seed}:${id}:${day}:${Math.floor(minutes / SLOT)}`)
  // Pause déjeuner : beaucoup sont sortis.
  if (minutes >= 12 * 60 && minutes < 13 * 60 + 30) return r < 0.55 ? 'absent' : r < 0.75 ? 'pause' : 'dispo'
  if (r < 0.45) return 'concentre'
  if (r < 0.8) return 'dispo'
  if (r < 0.95) return 'pause'
  return 'absent'
}

/* ---------- Énergie et stress ---------- */

export interface Vitals {
  /** 0..100 */
  energy: number
  /** 0..100 */
  stress: number
}

export const START_VITALS: Vitals = { energy: 80, stress: 20 }

export interface VitalsContext {
  /** Assis sur un canapé, un tabouret, en cabine : on récupère. */
  resting: boolean
  /** Mails non lus. */
  unread: number
  /** Une réunion où l'on est invité commence dans moins de 10 min. */
  meetingSoon: boolean
}

const clamp = (v: number) => Math.max(0, Math.min(100, v))

/** Fait évoluer énergie et stress sur `dt` minutes de jeu. */
export function stepVitals(v: Vitals, dt: number, ctx: VitalsContext): Vitals {
  const energy = clamp(v.energy + (ctx.resting ? 2 : -0.4) * dt)
  // Le stress tend vers une cible qui dépend de la charge (mails, réunion imminente, fatigue).
  const target = clamp(15 + Math.min(ctx.unread, 8) * 5 + (ctx.meetingSoon ? 15 : 0) + (energy < 30 ? 15 : 0) - (ctx.resting ? 15 : 0))
  const rate = ctx.resting ? 2 : 1
  const delta = Math.max(-rate * dt, Math.min(rate * dt, target - v.stress))
  return { energy, stress: clamp(v.stress + delta) }
}

/** Effet d'un café : regain d'énergie, un peu de stress. */
export function drinkCoffee(v: Vitals): Vitals {
  return { energy: clamp(v.energy + 25), stress: clamp(v.stress + 3) }
}

/* ---------- Divers ---------- */

/** Éclaircit une couleur #rrggbb (mélange avec du blanc), pour les avatars sur fond sombre. */
export function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c + (255 - c) * k)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix)
  return `#${((1 << 24) | (r! << 16) | (g! << 8) | b!).toString(16).slice(1)}`
}

/** Couleur d'une jauge de progression (0 : à démarrer, en cours, bientôt fini). */
export function progressColor(p: number): 'warn' | 'accent' | 'ok' {
  if (p <= 0) return 'warn'
  return p >= 0.6 ? 'ok' : 'accent'
}
