import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { ROLES, type RoleId } from '@/data/roles'
import { TEAM_ROLES, type ZoneId } from '@/data/teams'
import { exec as cliExec, prompt as cliPrompt, type CliSession } from '@/logic/network/cli'
import { allRestored, floorSwitch, islandStatus, islandZone, wifiStatus, type NetStatus } from '@/logic/network/floor'
import {
  adminResult, affectedIslands, applyPanne, diagnosisQuality, panneDef, panneTicket, PANNES, pickTarget, supportPoints, targetLabel,
  type AdminResult, type PanneTarget, type Touched,
} from '@/logic/network/pannes'
import { seededRng } from '@/logic/random'
import { clone, type SwitchState } from '@/logic/network/switch'
import { effects } from '@/net/effects'
import { isReplica } from '@/net/mode'
import { useClockStore } from './clock'
import { useGameStore } from './game'

export interface Followup {
  at: string
  who: string
  role: RoleId | null
  text: string
}

/** Un incident réseau (ticket GLPI partagé, tenu par le serveur en partie en ligne). */
export interface PanneRun {
  id: string
  panne: string
  target: PanneTarget
  /** Minute de jeu absolue du début (jour × 1440 + minutes). */
  startedMin: number
  startedAt: string
  requester: string
  title: string
  body: string
  followups: Followup[]
  /** Îlots où le support a fait un test au poste. */
  tested: number[]
  diagnosis: { by: string; id: string; pts: number } | null
  restoredAt: string | null
  closed: { by: string; at: string; result: AdminResult } | null
  touched: Touched
  /** Configuration d'avant la panne (référence pour « rien d'autre de modifié »). */
  before: SwitchState
}

/** Rôles du pôle transverse (pour prévenir une zone). */
const TRANSVERSE = ROLES.map((r) => r.id).filter((r) => !TEAM_ROLES.includes(r))

/**
 * Réseau de production de l'open space (switch SW-OPEN-01) et incidents réseau. Partagé : c'est le
 * serveur qui fait tomber la panne (enseignant ou automatique à graine) et qui applique les
 * commandes de l'Admin ; chaque poste en déduit s'il a du réseau.
 */
export const useIncidentStore = defineStore('incident', () => {
  const clock = useClockStore()
  const game = useGameStore()

  const sw = ref<SwitchState>(floorSwitch())
  const current = ref<PanneRun | null>(null)
  const history = ref<PanneRun[]>([])
  /** Pannes automatiques (une par jour au plus, heure à graine). */
  const auto = ref(false)
  const autoFired = ref<Record<number, boolean>>({})

  const absMinutes = () => clock.day * 1440 + clock.minutes
  const stamp = () => `${clock.dayLabel.slice(0, 3)}. ${clock.label}`
  const who = () => game.me.name

  // ── Ce que vit le poste du joueur ───────────────────────────────────────────────────────

  /** Réseau du poste devant lequel est le joueur (null s'il n'est pas devant un ordinateur). */
  const myNet = computed<NetStatus | null>(() => {
    if (!game.pcOpen) return null
    if (game.device === 'laptop') return wifiStatus(sw.value, game.zoneId)
    return game.seat?.island !== undefined ? islandStatus(sw.value, game.seat.island) : null
  })
  const offline = computed(() => !!myNet.value && myNet.value.symptom !== 'ok')

  /** Garde des actions qui passent par le réseau (publication, commit…). */
  function requireNetwork(): boolean {
    if (!offline.value) return true
    game.toast('Pas de réseau sur ce poste : impossible de joindre le serveur. Préviens le support.', 'info')
    return false
  }

  // ── Déclenchement (enseignant, automatique) ─────────────────────────────────────────────

  function notifyZone(z: ZoneId, text: string) {
    if (z === 'transverse') effects.notify(null, TRANSVERSE, text, 'info')
    else effects.notify(z, TEAM_ROLES, text, 'info')
  }

  /** Fait tomber une panne (id et cible au hasard si absents). Une seule à la fois. */
  function trigger(panneId?: string | null, target?: PanneTarget | null) {
    if (current.value) return null
    const seed = Math.floor(clock.realSeconds * 1000) + history.value.length * 7919
    const def = (panneId && panneDef(panneId)) || PANNES[Math.floor(seededRng(seed)() * PANNES.length)]!
    const t = target ?? pickTarget(def, seed + 1)
    const before = clone(sw.value)
    const touched = applyPanne(sw.value, def, t)
    const at = stamp()
    const ticket = panneTicket(t, clock.label)
    current.value = {
      id: `INC-${history.value.length + 101}`, panne: def.id, target: t, startedMin: absMinutes(), startedAt: at, ...ticket,
      followups: [], tested: [], diagnosis: null, restoredAt: null, closed: null, touched, before,
    }
    const zones = new Set(affectedIslands(t).map(islandZone))
    for (const z of zones) notifyZone(z, 'Plus de réseau sur ton poste ? Préviens le support (va le voir ou appelle-le).')
    effects.notify(null, ['support'], `Nouveau ticket GLPI ${current.value.id} : ${ticket.title}`, 'ticket')
    return current.value.id
  }

  function setAuto(v: boolean) {
    auto.value = v
  }

  /** L'enseignant rétablit le réseau (personne pour dépanner, fin de séance…). */
  function forceResolve() {
    const run = current.value
    if (!run) return
    sw.value = clone(run.before)
    run.closed = { by: 'Enseignant', at: stamp(), result: { ok: 0, total: 0, detail: 'Rétabli par l’enseignant', pts: 0 } }
    run.restoredAt ??= stamp()
    history.value.unshift(run)
    current.value = null
    effects.notify(null, null, 'Le réseau de l’open space est rétabli.', 'info')
  }

  // ── Support (N1-2) ──────────────────────────────────────────────────────────────────────

  /** Le support a fait un test (ipconfig, ping…) sur un poste de l'îlot `island`. */
  function tested(island: number) {
    const run = current.value
    if (run && !run.tested.includes(island)) run.tested.push(island)
  }

  /** Escalade au N3 avec le diagnostic (une seule fois) : score sans correction. */
  function escalate(diagId: string, comment: string) {
    const run = current.value
    if (!run || run.diagnosis) return null
    const q = diagnosisQuality(run.target.kind, diagId)
    const onSite = affectedIslands(run.target).some((i) => run.tested.includes(i))
    const pts = supportPoints(q, onSite)
    run.diagnosis = { by: who(), id: diagId, pts }
    run.followups.push({ at: stamp(), who: who(), role: 'support', text: `Escaladé au groupe Systèmes & réseau (N3).\n${comment.trim()}` })
    effects.rolePoints('support', pts, `Escalade de l’incident ${run.id}`)
    effects.notify(null, ['admin'], `Incident ${run.id} escaladé par le support : ${run.title}`, 'ticket')
    return pts
  }

  // ── Admin (N3) : console du switch de production ────────────────────────────────────────

  /** Une ligne à la console de SW-OPEN-01 (la session de console reste propre au joueur). */
  function cli(line: string, session: CliSession) {
    const ses = clone(session)
    const lines = cliExec(sw.value, ses, line)
    return { session: ses, lines, prompt: cliPrompt(sw.value, ses) }
  }

  /** Brassage au panneau : relier le port `pp` du panneau au port `port` du switch (null = débrancher). */
  function patch(pp: number, port: number | null) {
    if (pp < 1 || pp > 24 || (port !== null && (port < 1 || port > 24))) return
    if (port === null) delete sw.value.patch[pp]
    else {
      for (const [k, v] of Object.entries(sw.value.patch)) if (v === port) delete sw.value.patch[Number(k)]
      sw.value.patch[pp] = port
    }
  }

  function takeOver() {
    const run = current.value
    if (run) run.followups.push({ at: stamp(), who: who(), role: 'admin', text: 'Pris en charge par le N3 : intervention en salle serveurs.' })
  }

  /** Clôture par l'Admin (une seule fois) : points de contrôle, jamais la correction. */
  function close(comment: string) {
    const run = current.value
    if (!run) return null
    const result = adminResult(sw.value, run.before, run.touched, absMinutes() - run.startedMin)
    run.followups.push({ at: stamp(), who: who(), role: 'admin', text: `Résolu.\n${comment.trim()}` })
    run.closed = { by: who(), at: stamp(), result }
    history.value.unshift(run)
    current.value = null
    effects.rolePoints('admin', result.pts, `Incident ${run.id} clôturé (${result.detail})`)
    return result
  }

  // ── Automatismes (serveur ou solo) ──────────────────────────────────────────────────────

  /** Heure de la panne automatique du jour (à graine) : entre 10 h 30 et 15 h. */
  const autoTime = (day: number) => 10 * 60 + 30 + Math.floor(seededRng(4242 + day)() * 270)
  watch(
    () => clock.minutes,
    (m) => {
      if (isReplica()) return
      const run = current.value
      if (run && !run.restoredAt && allRestored(sw.value)) {
        run.restoredAt = stamp()
        effects.notify(null, null, 'Le réseau de l’open space est rétabli.', 'info')
      }
      if (auto.value && !run && !autoFired.value[clock.day] && m >= autoTime(clock.day)) {
        autoFired.value[clock.day] = true
        trigger()
      }
    },
  )

  return {
    sw, current, history, auto, autoFired, myNet, offline, requireNetwork,
    trigger, setAuto, forceResolve, tested, escalate, cli, patch, takeOver, close, targetLabel,
  }
})
