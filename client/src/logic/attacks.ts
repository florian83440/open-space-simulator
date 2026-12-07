// Cyberattaques (logique pure, portable serveur) : une attaque réaliste injecte ses événements dans le
// flux du SIEM, au milieu du bruit habituel. L'analyste cybersécurité enquête (source, compte, hôte),
// qualifie l'attaque et choisit sa réponse ; une seule clôture → « n / m points de contrôle », jamais
// la correction. Scripté et à graine : jamais de LLM.

import { seededRng, stableShuffle } from './random'
import type { SecurityEvent, Severity } from './securityEvents'

export type AttackKind = 'bruteforce' | 'phishing' | 'ransomware' | 'sqli' | 'exfiltration'

/** Ce que l'analyste doit retrouver dans le SIEM (tiré à graine pour chaque attaque). */
export interface Indicators {
  /** Adresse source de l'attaque (externe, ou le poste interne d'où elle part). */
  ip: string
  /** Compte en cause ('-' : aucun compte). */
  user: string
  /** Hôte à traiter (serveur attaqué ou poste compromis). */
  host: string
}

export type ResponseId =
  | 'block-ip' | 'reset-password' | 'disable-account' | 'isolate-host' | 'restore-backup' | 'fix-code' | 'warn-users'
  | 'cnil' | 'preserve-logs' | 'pay-ransom' | 'shutdown-all' | 'delete-logs' | 'ignore'

export const RESPONSES: readonly { id: ResponseId; text: string }[] = [
  { id: 'block-ip', text: 'Bloquer l’adresse IP source sur le pare-feu' },
  { id: 'reset-password', text: 'Réinitialiser le mot de passe du compte et fermer ses sessions' },
  { id: 'disable-account', text: 'Désactiver le compte en cause' },
  { id: 'isolate-host', text: 'Isoler l’hôte du réseau (sans l’éteindre)' },
  { id: 'restore-backup', text: 'Restaurer les données depuis la dernière sauvegarde saine' },
  { id: 'fix-code', text: 'Ouvrir une anomalie au Dev pour corriger la faille dans le code' },
  { id: 'warn-users', text: 'Prévenir les utilisateurs (message de sensibilisation)' },
  { id: 'cnil', text: 'Préparer la notification à la CNIL (fuite de données personnelles, 72 h)' },
  { id: 'preserve-logs', text: 'Conserver les journaux et les preuves' },
  { id: 'pay-ransom', text: 'Payer la rançon pour récupérer les fichiers' },
  { id: 'shutdown-all', text: 'Éteindre tous les serveurs de l’entreprise' },
  { id: 'delete-logs', text: 'Effacer les journaux pour repartir sur une base propre' },
  { id: 'ignore', text: 'Classer sans suite (faux positif)' },
]

export const QUALIFICATIONS: readonly { id: AttackKind | 'ddos' | 'faux-positif'; text: string }[] = [
  { id: 'bruteforce', text: 'Attaque par force brute sur un accès distant' },
  { id: 'phishing', text: 'Hameçonnage : vol d’identifiants' },
  { id: 'ransomware', text: 'Rançongiciel' },
  { id: 'sqli', text: 'Injection SQL sur l’application web' },
  { id: 'exfiltration', text: 'Exfiltration de données par un compte interne' },
  { id: 'ddos', text: 'Déni de service distribué (DDoS)' },
  { id: 'faux-positif', text: 'Faux positif : aucune attaque' },
]

/** Un événement du scénario, `dt` secondes après le début de l'attaque. */
interface Step {
  dt: number
  severity: Severity
  rule: string
  title: string
  /** Champs de l'événement à partir des indicateurs. */
  source: (i: Indicators) => string
  user: (i: Indicators) => string
  host: (i: Indicators) => string
}

export interface AttackDef {
  id: string
  kind: AttackKind
  /** Cause (pour l'enseignant uniquement). */
  titre: string
  indicators: (seed: number) => Indicators
  steps: readonly Step[]
  /** Délai (s) avant l'alerte de corrélation : avant, seuls les signes faibles sont dans le flux. */
  alertDt: number
  /** Alerte du SIEM (le symptôme, pas la cause). */
  alert: string
  /** Événement répété tant que l'incident n'est pas clos. */
  ongoing: Omit<Step, 'dt'>
  /** Réponses attendues : chaque groupe est satisfait par l'une de ses réponses. */
  expected: readonly (readonly ResponseId[])[]
  /** Signalement d'un utilisateur à l'heure de l'alerte (à toute l'entreprise). */
  report?: (i: Indicators) => string
}

const ATTACKER_IPS = ['194.26.29.113', '212.102.40.218', '5.188.62.140', '77.91.124.20', '141.98.11.57', '89.248.165.74']
const VICTIMS = ['hugo.petit', 'lea.bernard', 'ines.moreau', 'julie.roux', 'manon.lefort', 'theo.garcia', 'sofia.renaud', 'camille.fabre']
const SSH_USERS = ['deploy', 'webadmin', 'backup']

const pick = <T>(list: readonly T[], r: number) => list[Math.floor(r * list.length)]!
function draw(seed: number) {
  const rng = seededRng(seed)
  return { ext: pick(ATTACKER_IPS, rng()), victim: pick(VICTIMS, rng()), n: 10 + Math.floor(rng() * 80), sub: 2 + Math.floor(rng() * 3), pc: 10 + Math.floor(rng() * 40) }
}
const internalIp = (d: ReturnType<typeof draw>) => `10.0.${d.sub}.${d.n}`

const src = (i: Indicators) => i.ip
const usr = (i: Indicators) => i.user
const hst = (i: Indicators) => i.host
const fixed = (v: string) => () => v

/** `n` événements identiques espacés de `every` secondes à partir de `from`. */
const burst = (from: number, n: number, every: number, e: Omit<Step, 'dt'>): Step[] => Array.from({ length: n }, (_, k) => ({ ...e, dt: from + k * every }))

export const ATTACKS: readonly AttackDef[] = [
  {
    id: 'ssh-bruteforce', kind: 'bruteforce', titre: 'Force brute SSH sur le serveur web, un compte faible finit par céder',
    indicators: (seed) => {
      const d = draw(seed)
      return { ip: d.ext, user: pick(SSH_USERS, seededRng(seed + 9)()), host: 'SRV-WEB-01' }
    },
    steps: [
      ...burst(0, 14, 5, { severity: 'medium', rule: '5710', title: 'Échec d’authentification SSH', source: src, user: usr, host: hst }),
      { dt: 75, severity: 'high', rule: '5720', title: 'Ouverture de session SSH réussie après de multiples échecs', source: src, user: usr, host: hst },
      { dt: 90, severity: 'high', rule: '5402', title: 'Élévation de privilèges (sudo) par un compte applicatif', source: src, user: usr, host: hst },
      { dt: 105, severity: 'critical', rule: '510', title: 'Fichier système modifié : /etc/crontab', source: src, user: usr, host: hst },
    ],
    alertDt: 75,
    alert: 'Corrélation : connexion SSH réussie précédée d’échecs en rafale',
    ongoing: { severity: 'high', rule: '5715', title: 'Session SSH active depuis une adresse externe', source: src, user: usr, host: hst },
    expected: [['block-ip'], ['reset-password', 'disable-account'], ['preserve-logs']],
  },
  {
    id: 'phishing', kind: 'phishing', titre: 'Mail d’hameçonnage : identifiants volés puis réutilisés depuis l’étranger',
    indicators: (seed) => {
      const d = draw(seed)
      return { ip: d.ext, user: d.victim, host: 'SRV-MAIL' }
    },
    steps: [
      { dt: 0, severity: 'low', rule: '87100', title: 'Mail entrant d’un domaine récemment créé (micros0ft-securite.com)', source: fixed('203.0.113.25'), user: usr, host: hst },
      { dt: 25, severity: 'medium', rule: '87120', title: 'Clic vers une page de connexion imitée', source: (i) => `10.0.2.${40 + (i.user.length % 30)}`, user: usr, host: fixed('PROXY-01') },
      { dt: 70, severity: 'high', rule: '18170', title: 'Connexion réussie à la messagerie depuis un pays inhabituel', source: src, user: usr, host: hst },
      { dt: 95, severity: 'critical', rule: '18172', title: 'Règle de transfert automatique créée vers une adresse externe', source: src, user: usr, host: hst },
      ...burst(110, 3, 12, { severity: 'high', rule: '18175', title: 'Envoi de mails en masse depuis la boîte', source: src, user: usr, host: hst }),
    ],
    alertDt: 95,
    alert: 'Corrélation : connexion inhabituelle suivie d’une règle de transfert de mails',
    ongoing: { severity: 'high', rule: '18175', title: 'Envoi de mails en masse depuis la boîte', source: src, user: usr, host: hst },
    expected: [['reset-password', 'disable-account'], ['block-ip'], ['warn-users']],
  },
  {
    id: 'ransomware', kind: 'ransomware', titre: 'Rançongiciel lancé par une macro sur un poste, chiffrement du partage de fichiers',
    indicators: (seed) => {
      const d = draw(seed)
      return { ip: internalIp(d), user: d.victim, host: `PC-${String(d.pc).padStart(3, '0')}` }
    },
    steps: [
      { dt: 0, severity: 'medium', rule: '92010', title: 'Document Office qui lance PowerShell', source: src, user: usr, host: hst },
      { dt: 20, severity: 'high', rule: '92030', title: 'Connexion vers un serveur de commande connu', source: src, user: usr, host: hst },
      { dt: 45, severity: 'critical', rule: '92050', title: 'Suppression des clichés instantanés (vssadmin)', source: src, user: usr, host: hst },
      ...burst(60, 6, 8, { severity: 'critical', rule: '92060', title: 'Renommage massif de fichiers (.locked) sur SRV-FICHIERS', source: src, user: usr, host: hst }),
    ],
    alertDt: 60,
    alert: 'Corrélation : renommage massif de fichiers sur le partage depuis un seul poste',
    ongoing: { severity: 'critical', rule: '92060', title: 'Renommage massif de fichiers (.locked) sur SRV-FICHIERS', source: src, user: usr, host: hst },
    expected: [['isolate-host'], ['disable-account', 'reset-password'], ['restore-backup'], ['preserve-logs']],
    report: () => 'Plusieurs fichiers du partage commun ne s’ouvrent plus et finissent par « .locked ». Préviens la sécurité.',
  },
  {
    id: 'sqli', kind: 'sqli', titre: 'Injection SQL réussie sur l’API produits, fuite de la table des clients',
    indicators: (seed) => ({ ip: draw(seed).ext, user: '-', host: 'SRV-WEB-01' }),
    steps: [
      ...burst(0, 8, 6, { severity: 'medium', rule: '31103', title: 'Requêtes avec caractères spéciaux sur /api/products', source: src, user: usr, host: hst }),
      ...burst(50, 4, 6, { severity: 'high', rule: '31151', title: 'Tentative d’injection SQL sur /api/products', source: src, user: usr, host: hst }),
      { dt: 80, severity: 'critical', rule: '31170', title: 'Réponse anormalement volumineuse : 48 000 lignes de la table customers', source: src, user: usr, host: hst },
    ],
    alertDt: 80,
    alert: 'Corrélation : injection SQL suivie d’une réponse anormalement volumineuse',
    ongoing: { severity: 'high', rule: '31151', title: 'Tentative d’injection SQL sur /api/products', source: src, user: usr, host: hst },
    expected: [['block-ip'], ['fix-code'], ['cnil'], ['preserve-logs']],
  },
  {
    id: 'exfiltration', kind: 'exfiltration', titre: 'Compte de service utilisé depuis un poste pour sortir des données',
    indicators: (seed) => {
      const d = draw(seed)
      return { ip: internalIp(d), user: 'svc-techshop', host: 'SRV-FICHIERS' }
    },
    steps: [
      { dt: 0, severity: 'medium', rule: '4624', title: 'Ouverture de session interactive par un compte de service', source: src, user: usr, host: hst },
      { dt: 30, severity: 'high', rule: '5145', title: 'Lecture de 3 200 fichiers du partage Commercial en 2 minutes', source: src, user: usr, host: hst },
      { dt: 60, severity: 'high', rule: '92100', title: 'Archive chiffrée volumineuse créée (export.7z)', source: src, user: usr, host: hst },
      ...burst(85, 3, 10, { severity: 'critical', rule: '100201', title: 'Volume anormal de données sortantes vers un hébergeur de fichiers', source: src, user: usr, host: hst }),
    ],
    alertDt: 85,
    alert: 'Corrélation : volume sortant anormal après une lecture massive de fichiers',
    ongoing: { severity: 'critical', rule: '100201', title: 'Volume anormal de données sortantes vers un hébergeur de fichiers', source: src, user: usr, host: hst },
    expected: [['disable-account'], ['isolate-host', 'block-ip'], ['preserve-logs'], ['cnil']],
  },
]

/** Réponses nuisibles : en choisir une fait perdre le point « rien de nuisible ». */
export const HARMFUL: readonly ResponseId[] = ['pay-ransom', 'shutdown-all', 'delete-logs', 'ignore']

export const attackDef = (id: string) => ATTACKS.find((a) => a.id === id)

/** Identifiant de base des événements d'une attaque (pas de collision avec le flux ordinaire). */
const baseId = (runNo: number) => 1_000_000 + runNo * 10_000

const ONGOING_EVERY = 20

/**
 * Événements de l'attaque survenus avant `t` (temps du SIEM). `startT` = début, `endT` = clôture
 * (plus d'événement répété ensuite).
 */
export function attackEvents(def: AttackDef, ind: Indicators, runNo: number, startT: number, t: number, endT: number | null = null): SecurityEvent[] {
  const out: SecurityEvent[] = []
  const mk = (k: number, dt: number, s: Omit<Step, 'dt'>): SecurityEvent => ({
    id: baseId(runNo) + k, t: startT + dt, severity: s.severity, rule: s.rule, title: s.title, source: s.source(ind), user: s.user(ind), host: s.host(ind),
  })
  def.steps.forEach((s, k) => {
    if (startT + s.dt <= t) out.push(mk(k, s.dt, s))
  })
  const last = Math.max(...def.steps.map((s) => s.dt))
  const stop = Math.min(t, endT ?? Infinity)
  for (let k = 1; startT + last + k * ONGOING_EVERY <= stop && k < 9000; k++) out.push(mk(def.steps.length + k, last + k * ONGOING_EVERY, def.ongoing))
  return out.reverse()
}

/** Réponses proposées, mélangées de façon stable pour un incident. */
export const responseOptions = (runId: string) => stableShuffle(RESPONSES, `resp:${runId}`)
export const qualificationOptions = (runId: string) => stableShuffle(QUALIFICATIONS, `qual:${runId}`)

export interface AttackAnswer {
  kind: string
  ip: string
  user: string
  host: string
  actions: ResponseId[]
}

export interface AttackResult {
  ok: number
  total: number
  detail: string
  pts: number
}

export const CYBER_MAX = 40
/** Délai visé entre le début de l'attaque et la clôture (minutes de jeu). */
export const ATTACK_TARGET_MINUTES = 240

/**
 * Points de contrôle (jamais montrés un à un) : qualification, source, compte, hôte, chaque mesure
 * attendue, rien de nuisible, délai. Plusieurs réponses passent (groupes « l'une ou l'autre »).
 */
export function attackResult(def: AttackDef, ind: Indicators, a: AttackAnswer, minutes: number): AttackResult {
  const checks = [
    a.kind === def.kind,
    a.ip === ind.ip,
    a.user === ind.user,
    a.host === ind.host,
    ...def.expected.map((g) => g.some((r) => a.actions.includes(r))),
    !a.actions.some((r) => HARMFUL.includes(r)),
    minutes <= ATTACK_TARGET_MINUTES,
  ]
  const ok = checks.filter(Boolean).length
  return { ok, total: checks.length, detail: `${ok} / ${checks.length} points de contrôle conformes`, pts: Math.round((CYBER_MAX * ok) / checks.length) }
}
