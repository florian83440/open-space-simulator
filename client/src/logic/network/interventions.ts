// Interventions physiques (pur) : un bon d'intervention (ticket), un équipement à configurer sur
// place, des points de contrôle. Le retour est un score, jamais la liste de ce qui est faux.

import type { RoleId } from '@/data/roles'
import { baseFirewall, checkFirewall, type FirewallCheck, type FirewallState } from './firewall'
import { baseSwitch, checkSwitch, clone, type SwitchCheck, type SwitchState } from './switch'

export type Device = 'switch' | 'firewall'

export const DEVICE_LABEL: Record<Device, string> = {
  switch: 'Switch d’étage SW-ETAGE-01',
  firewall: 'Pare-feu FW-01',
}

interface Base {
  id: string
  role: RoleId
  titre: string
  /** Bon d'intervention : ce que demande le ticket (le quoi, jamais le comment). */
  ticket: string
  requester: string
  urgency: 'Basse' | 'Moyenne' | 'Haute' | 'Très haute'
  difficulte: number
  tuto?: boolean
}
export interface SwitchIntervention extends Base {
  device: 'switch'
  setup?: (s: SwitchState) => void
  checks: SwitchCheck[]
}
export interface FirewallIntervention extends Base {
  device: 'firewall'
  setup?: (f: FirewallState) => void
  checks: FirewallCheck[]
}
export type Intervention = SwitchIntervention | FirewallIntervention

/** État de départ de l'équipement pour une intervention. */
export function initialSwitch(iv: SwitchIntervention): SwitchState {
  const s = baseSwitch()
  iv.setup?.(s)
  s.startup = clone(s.running)
  return s
}
export function initialFirewall(iv: FirewallIntervention): FirewallState {
  const f = baseFirewall()
  iv.setup?.(f)
  f.applied = JSON.stringify({ vpn: f.vpn, rules: f.rules })
  return f
}

export function maxInterventionPoints(iv: Intervention): number {
  return iv.tuto ? 10 : 20 + 10 * (iv.difficulte - 1)
}

export interface InterventionResult {
  score: number
  detail: string
  pts: number
}

export function scoreIntervention(
  iv: Intervention,
  state: { sw: SwitchState; fw: FirewallState },
  initial: { sw: SwitchState; fw: FirewallState },
): InterventionResult {
  const ok =
    iv.device === 'switch'
      ? iv.checks.filter((c) => checkSwitch(state.sw, initial.sw, c, iv.checks)).length
      : iv.checks.filter((c) => checkFirewall(state.fw, c)).length
  const tot = iv.checks.length
  const score = tot ? ok / tot : 0
  return { score, detail: `${ok} / ${tot} points de contrôle conformes`, pts: Math.round(score * maxInterventionPoints(iv)) }
}
