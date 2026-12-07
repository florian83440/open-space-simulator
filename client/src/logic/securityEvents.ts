// Flux d'événements de sécurité simulé (type SIEM). Déterministe : l'événement n° i ne dépend
// que de i et de la graine, donc tous les joueurs voient le même flux (serveur V4/V6).

import { hash01 } from './monitoring'

export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical'

export interface SecurityEvent {
  id: number
  /** Secondes de jeu. */
  t: number
  severity: Severity
  rule: string
  title: string
  source: string
  user: string
  host: string
}

const INTERVAL = 6
/** Temps du SIEM au lancement de la partie (secondes) : t = SIEM_T0 + secondes écoulées. */
export const SIEM_T0 = 3600

interface Template {
  weight: number
  severity: Severity
  rule: string
  title: string
  external: boolean
  users: string[]
  hosts: string[]
}

const TEMPLATES: Template[] = [
  { weight: 30, severity: 'info', rule: '5501', title: 'Ouverture de session réussie', external: false, users: ['lea.bernard', 'hugo.petit', 'karim.benali', 'julie.roux', 'ines.moreau'], hosts: ['SRV-AD-01'] },
  { weight: 14, severity: 'info', rule: '5715', title: 'Connexion VPN établie', external: true, users: ['karim.benali', 'julie.roux'], hosts: ['FW-01'] },
  { weight: 18, severity: 'medium', rule: '5710', title: 'Échec d’authentification SSH (utilisateur inexistant)', external: true, users: ['root', 'admin', 'test', 'oracle'], hosts: ['SRV-WEB-01'] },
  { weight: 8, severity: 'low', rule: '31101', title: 'Erreur 404 répétée sur le site web', external: true, users: ['-'], hosts: ['SRV-WEB-01'] },
  { weight: 6, severity: 'high', rule: '40111', title: 'Scan de ports détecté', external: true, users: ['-'], hosts: ['FW-01'] },
  { weight: 5, severity: 'medium', rule: '18152', title: 'Connexion administrateur en dehors des horaires', external: false, users: ['thomas.girard', 'svc_backup'], hosts: ['SRV-DB-01', 'SRV-AD-01'] },
  { weight: 4, severity: 'high', rule: '87105', title: 'Pièce jointe malveillante bloquée (antivirus)', external: true, users: ['hugo.petit', 'lea.bernard', 'claire.martin'], hosts: ['SRV-MAIL'] },
  { weight: 3, severity: 'high', rule: '31151', title: 'Tentative d’injection SQL sur /api/products', external: true, users: ['-'], hosts: ['SRV-WEB-01'] },
  { weight: 1, severity: 'critical', rule: '100201', title: 'Volume anormal de données sortantes', external: false, users: ['svc_backup'], hosts: ['SRV-FICHIERS'] },
]
const TOTAL = TEMPLATES.reduce((s, t) => s + t.weight, 0)

const ATTACKERS = ['185.220.101.34', '45.155.205.99', '103.75.190.12', '91.240.118.7']

function pick<T>(list: readonly T[], r: number): T {
  return list[Math.floor(r * list.length)]!
}

export function eventAt(i: number, seed = 1): SecurityEvent {
  const r = (k: number) => hash01(seed * 1_000_003 + i * 97 + k)
  let w = r(0) * TOTAL
  let tpl = TEMPLATES[0]!
  for (const tp of TEMPLATES) {
    w -= tp.weight
    if (w < 0) {
      tpl = tp
      break
    }
  }
  const source = tpl.external ? pick(ATTACKERS, r(1)) : `10.0.${2 + Math.floor(r(1) * 3)}.${10 + Math.floor(r(2) * 80)}`
  return {
    id: i,
    t: i * INTERVAL + r(3) * (INTERVAL - 1),
    severity: tpl.severity,
    rule: tpl.rule,
    title: tpl.title,
    source,
    user: pick(tpl.users, r(4)),
    host: pick(tpl.hosts, r(5)),
  }
}

/** Les `n` derniers événements survenus avant t (plus récent en premier). */
export function recentEvents(t: number, n = 60, seed = 1): SecurityEvent[] {
  const out: SecurityEvent[] = []
  for (let i = Math.floor(t / INTERVAL); i >= 0 && out.length < n; i--) {
    const e = eventAt(i, seed)
    if (e.t <= t) out.push(e)
  }
  return out
}
