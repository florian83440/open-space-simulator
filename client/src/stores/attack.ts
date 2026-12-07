import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import {
  ATTACKS, attackDef, attackResult, type AttackAnswer, type AttackResult, type Indicators, type ResponseId,
} from '@/logic/attacks'
import { seededRng } from '@/logic/random'
import { SIEM_T0 } from '@/logic/securityEvents'
import { effects } from '@/net/effects'
import { isReplica } from '@/net/mode'
import { useClockStore } from './clock'
import { useGameStore } from './game'

/** Une cyberattaque en cours (partagée : tenue par le serveur en partie en ligne). */
export interface AttackRun {
  id: string
  /** Numéro de l'attaque dans la partie (identifiants des événements du SIEM). */
  no: number
  attack: string
  ind: Indicators
  /** Temps du SIEM au début de l'attaque. */
  startT: number
  /** Minute de jeu absolue du début (jour × 1440 + minutes). */
  startedMin: number
  startedAt: string
  /** Alerte de corrélation levée dans le SIEM. */
  alerted: boolean
  /** Temps du SIEM à la clôture (les événements répétés s'arrêtent). */
  endT: number | null
  closed: { by: string; at: string; result: AttackResult; answer: AttackAnswer; comment: string } | null
}

/**
 * Cyberattaques : l'enseignant (ou le serveur, à graine) lance une attaque, ses événements arrivent
 * dans le SIEM au milieu du bruit ; l'analyste cybersécurité enquête et clôture une seule fois.
 */
export const useAttackStore = defineStore('attack', () => {
  const clock = useClockStore()
  const game = useGameStore()

  const current = ref<AttackRun | null>(null)
  const history = ref<AttackRun[]>([])
  /** Attaques automatiques (une par jour au plus, heure à graine). */
  const auto = ref(false)
  const autoFired = ref<Record<number, boolean>>({})

  const siemT = () => SIEM_T0 + clock.elapsed
  const absMinutes = () => clock.day * 1440 + clock.minutes
  const stamp = () => `${clock.dayLabel.slice(0, 3)}. ${clock.label}`

  /** Lance une attaque (scénario au hasard si absent). Une seule à la fois. */
  function trigger(attackId?: string | null) {
    if (current.value) return null
    const seed = Math.floor(clock.realSeconds * 1000) + history.value.length * 7919 + 17
    const def = (attackId && attackDef(attackId)) || ATTACKS[Math.floor(seededRng(seed)() * ATTACKS.length)]!
    const no = history.value.length + 1
    current.value = {
      id: `SEC-${no + 200}`, no, attack: def.id, ind: def.indicators(seed + 1), startT: siemT(), startedMin: absMinutes(), startedAt: stamp(),
      alerted: false, endT: null, closed: null,
    }
    return current.value.id
  }

  function setAuto(v: boolean) {
    auto.value = v
  }

  function archive(run: AttackRun) {
    run.endT = siemT()
    history.value.unshift(run)
    current.value = null
  }

  /** L'enseignant arrête l'attaque (fin de séance, personne au poste Cyber…). */
  function forceResolve() {
    const run = current.value
    if (!run) return
    run.closed = {
      by: 'Enseignant', at: stamp(), comment: '',
      answer: { kind: '', ip: '', user: '', host: '', actions: [] },
      result: { ok: 0, total: 0, detail: 'Arrêtée par l’enseignant', pts: 0 },
    }
    archive(run)
    effects.notify(null, ['cyber'], `Incident de sécurité ${run.id} clos par l’enseignant.`, 'shield')
  }

  /** Clôture par l'analyste (une seule fois) : points de contrôle, jamais la correction. */
  function respond(answer: AttackAnswer, comment: string) {
    const run = current.value
    const def = run && attackDef(run.attack)
    if (!run || !def || !run.alerted) return null
    const a: AttackAnswer = {
      kind: String(answer.kind ?? ''), ip: String(answer.ip ?? ''), user: String(answer.user ?? ''), host: String(answer.host ?? ''),
      actions: Array.isArray(answer.actions) ? (answer.actions.map(String) as ResponseId[]) : [],
    }
    const result = attackResult(def, run.ind, a, absMinutes() - run.startedMin)
    run.closed = { by: game.me.name, at: stamp(), result, answer: a, comment: String(comment ?? '').trim() }
    archive(run)
    effects.rolePoints('cyber', result.pts, `Incident de sécurité ${run.id} clos (${result.detail})`)
    return result
  }

  // ── Automatismes (serveur ou solo) ──────────────────────────────────────────────────────

  /** Heure de l'attaque automatique du jour (à graine) : entre 11 h et 16 h. */
  const autoTime = (day: number) => 11 * 60 + Math.floor(seededRng(7331 + day)() * 300)
  watch(
    () => clock.elapsed,
    () => {
      if (isReplica()) return
      const run = current.value
      const def = run && attackDef(run.attack)
      if (run && def && !run.alerted && siemT() >= run.startT + def.alertDt) {
        run.alerted = true
        effects.notify(null, ['cyber'], `Alerte critique du SIEM (${run.id}) : ${def.alert}`, 'shield')
        const report = def.report?.(run.ind)
        if (report) effects.notify(null, null, report, 'info')
      }
      if (auto.value && !run && !autoFired.value[clock.day] && clock.minutes >= autoTime(clock.day)) {
        autoFired.value[clock.day] = true
        trigger()
      }
    },
  )

  return { current, history, auto, autoFired, trigger, setAuto, forceResolve, respond }
})
