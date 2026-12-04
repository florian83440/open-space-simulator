// Pannes réseau de l'open space (logique pure, portable serveur) : une erreur de configuration
// réaliste sur SW-OPEN-01 coupe un îlot ou une zone. Le Support (N1-2) diagnostique au poste et
// escalade ; l'Admin (N3) corrige à la console du switch. Retours = scores, jamais la correction.

import { MANAGERS } from '@/data/colleagues'
import { ZONES, type ZoneId } from '@/data/teams'
import { seededRng, stableShuffle } from '../random'
import { allRestored, islandName, islandsOf, islandZone, ISLAND_COUNT, ZONE_VLAN } from './floor'
import { clone, isSaved, UPLINK, type SwitchState } from './switch'

export type PanneTarget = { kind: 'ilot'; i: number } | { kind: 'zone'; z: ZoneId }

/** Ce qu'une panne a modifié : le reste de la configuration ne doit pas bouger pendant le dépannage. */
export interface Touched {
  ports: number[]
  vlans: number[]
  patch: number[]
}

export interface PanneDef {
  id: string
  /** Cause (pour l'enseignant uniquement : jamais montrée aux étudiants). */
  titre: string
  scope: PanneTarget['kind']
  setup: (s: SwitchState, t: PanneTarget) => Touched
}

const ilot = (t: PanneTarget) => (t.kind === 'ilot' ? t.i : 0)
const zone = (t: PanneTarget): ZoneId => (t.kind === 'zone' ? t.z : islandZone(ilot(t)))
const otherVlan = (z: ZoneId) => ZONE_VLAN[z === 'a' ? 'b' : z === 'b' ? 'transverse' : 'a']

export const PANNES: readonly PanneDef[] = [
  {
    id: 'port-shutdown', scope: 'ilot', titre: 'Port de l’îlot désactivé (shutdown) par erreur',
    setup: (s, t) => {
      s.running.ports[ilot(t)]!.shutdown = true
      return { ports: [ilot(t) + 1], vlans: [], patch: [] }
    },
  },
  {
    id: 'mauvais-vlan', scope: 'ilot', titre: 'Port de l’îlot passé dans le VLAN d’une autre équipe',
    setup: (s, t) => {
      s.running.ports[ilot(t)]!.vlan = otherVlan(zone(t))
      return { ports: [ilot(t) + 1], vlans: [], patch: [] }
    },
  },
  {
    id: 'port-trunk', scope: 'ilot', titre: 'Port d’accès de l’îlot configuré en trunk',
    setup: (s, t) => {
      Object.assign(s.running.ports[ilot(t)]!, { mode: 'trunk', allowed: [] })
      return { ports: [ilot(t) + 1], vlans: [], patch: [] }
    },
  },
  {
    id: 'brassage', scope: 'ilot', titre: 'Cordon de l’îlot rebranché sur un port libre (désactivé)',
    setup: (s, t) => {
      const spare = 7 + ilot(t)
      s.patch[ilot(t) + 1] = spare
      return { ports: [ilot(t) + 1, spare], vlans: [], patch: [ilot(t) + 1] }
    },
  },
  {
    id: 'trunk-allowed', scope: 'zone', titre: 'VLAN de la zone retiré de l’uplink vers le pare-feu',
    setup: (s, t) => {
      const up = s.running.ports[UPLINK - 1]!
      up.allowed = up.allowed.filter((v) => v !== ZONE_VLAN[zone(t)])
      return { ports: [UPLINK], vlans: [], patch: [] }
    },
  },
  {
    id: 'vlan-supprime', scope: 'zone', titre: 'VLAN de la zone supprimé (no vlan)',
    setup: (s, t) => {
      delete s.running.vlans[ZONE_VLAN[zone(t)]]
      return { ports: [], vlans: [ZONE_VLAN[zone(t)]], patch: [] }
    },
  },
]

export const panneDef = (id: string) => PANNES.find((p) => p.id === id)

/** Applique une panne (enregistrée dans la config de démarrage : un redémarrage ne la corrige pas). */
export function applyPanne(s: SwitchState, def: PanneDef, t: PanneTarget): Touched {
  const touched = def.setup(s, t)
  s.startup = clone(s.running)
  return touched
}

/** Cible au hasard (à graine) adaptée à la portée de la panne. */
export function pickTarget(def: PanneDef, seed: number): PanneTarget {
  const rng = seededRng(seed)
  if (def.scope === 'ilot') return { kind: 'ilot', i: Math.floor(rng() * ISLAND_COUNT) }
  const zones = Object.keys(ZONE_VLAN) as ZoneId[]
  return { kind: 'zone', z: zones[Math.floor(rng() * zones.length)]! }
}

export const targetLabel = (t: PanneTarget) => (t.kind === 'ilot' ? islandName(t.i) : `toute la zone ${ZONES[t.z].nom}`)
export const affectedIslands = (t: PanneTarget) => (t.kind === 'ilot' ? [t.i] : islandsOf(t.z))

/** Ticket ouvert par l'utilisateur : les symptômes, jamais la cause. */
export function panneTicket(t: PanneTarget, at: string): { requester: string; title: string; body: string } {
  const z = t.kind === 'zone' ? t.z : islandZone(t.i)
  const requester = MANAGERS().find((m) => m.routine?.visits === z)?.name ?? 'Claire Martin'
  // Le demandeur décrit ce qu'il voit, pas la portée réelle : c'est au support de la trouver.
  return {
    requester,
    title: `${ZONES[z].nom} : plus de réseau sur des postes`,
    body: `Bonjour,

Depuis ${at}, plusieurs personnes de l’équipe ${ZONES[z].nom} n’ont plus de réseau : Outlook, Jira et Confluence ne répondent plus. Je ne sais pas qui d’autre est touché.

Merci d’intervenir vite, l’équipe est bloquée.`,
  }
}

// ── Support : diagnostic et escalade ──────────────────────────────────────────────────────

export const DIAGNOSES: readonly { id: string; text: string }[] = [
  { id: 'ilot', text: 'Tous les postes de l’îlot ont la même panne alors que leurs câbles sont bien branchés : le problème est en amont, sur le port du switch qui alimente l’îlot.' },
  { id: 'zone', text: 'Toute la zone est coupée, postes fixes comme portables en Wi-Fi : le VLAN de la zone n’arrive plus jusqu’au pare-feu.' },
  { id: 'poste', text: 'C’est le poste de l’utilisateur : câble ou carte réseau défectueux, à remplacer.' },
  { id: 'redemarrer', text: 'Il suffit de redémarrer les postes et de renouveler leur adresse IP.' },
  { id: 'operateur', text: 'C’est une panne d’Internet chez l’opérateur : il faut attendre son rétablissement.' },
]

/** Diagnostics proposés, mélangés de façon stable pour un incident. */
export const diagnosisOptions = (runId: string) => stableShuffle(DIAGNOSES, `diag:${runId}`)

/** Qualité du diagnostic (interne) : la bonne portée = 1, l'autre panne réseau = 0,5, le reste = 0. */
export function diagnosisQuality(scope: PanneTarget['kind'], id: string): number {
  if (id === scope) return 1
  return id === 'ilot' || id === 'zone' ? 0.5 : 0
}

export const SUPPORT_MAX = 15
export const ADMIN_MAX = 30
/** Délai de dépannage visé (minutes de jeu). */
export const TARGET_MINUTES = 60

export function supportPoints(quality: number, testedOnSite: boolean): number {
  return Math.round(SUPPORT_MAX * (0.7 * quality + 0.3 * (testedOnSite ? 1 : 0)))
}

// ── Admin : clôture ───────────────────────────────────────────────────────────────────────

export interface AdminResult {
  ok: number
  total: number
  detail: string
  pts: number
}

/**
 * Contrôles à la clôture : réseau rétabli partout, configuration enregistrée, rien d'autre de modifié,
 * dans le délai. Plusieurs corrections sont acceptées (contrôle sémantique).
 */
export function adminResult(s: SwitchState, baseline: SwitchState, touched: Touched, minutes: number): AdminResult {
  const portsOk = s.running.ports.every((p, k) => touched.ports.includes(k + 1) || JSON.stringify(p) === JSON.stringify(baseline.running.ports[k]))
  const vlansOk = Object.entries(baseline.running.vlans).every(([id, name]) => touched.vlans.includes(Number(id)) || s.running.vlans[Number(id)] === name)
  const patchOk = Array.from({ length: 24 }, (_, k) => k + 1).every((pp) => touched.patch.includes(pp) || s.patch[pp] === baseline.patch[pp])
  const checks = [allRestored(s), isSaved(s), portsOk && vlansOk && patchOk, minutes <= TARGET_MINUTES]
  const ok = checks.filter(Boolean).length
  return { ok, total: checks.length, detail: `${ok} / ${checks.length} points de contrôle conformes`, pts: Math.round((ADMIN_MAX * ok) / checks.length) }
}
