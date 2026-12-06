// Configuration des environnements de TechShop (pure, portable serveur) : chaque environnement
// (recette, production, préproduction…) a ses variables, ses secrets (références au coffre) et ses
// règles de déploiement. Un démarrage simulé lit la configuration comme le ferait l'application et
// rend le journal qu'on verrait vraiment (erreur SQL, clé refusée…), jamais la correction.

export interface EnvVar {
  key: string
  /** Valeur en clair, ou chemin du coffre (`db/recette-2026`) si `secret`. */
  value: string
  secret: boolean
}

export interface Env {
  id: string
  name: string
  url: string
  /** Chaque déploiement doit être approuvé par une personne. */
  approval: boolean
  /** Branche autorisée à déployer (`*` = toutes). */
  branch: string
  replicas: number
  vars: EnvVar[]
}

export interface EnvState {
  envs: Env[]
}

/** Où vit une ressource : la production, ou hors production (recette, préproduction…). */
export type Zone = 'production' | 'hors-prod'

export interface Resource {
  kind: 'db' | 'cache' | 'mail' | 'payment'
  host: string
  zone: Zone
  label: string
  note: string
  /** Base de données : nom, utilisateur et entrée du coffre qui tient son mot de passe. */
  db?: { name: string; user: string; vault: string }
  /** Prestataire de paiement : préfixe des clés acceptées. */
  keyPrefix?: string
}

export interface VaultEntry {
  path: string
  description: string
  /** Valeur réelle : jamais affichée, seulement lue par le démarrage simulé. */
  value: string
  revoked?: string
}

/** Infrastructure disponible (ressources et coffre). */
export interface Infra {
  resources: Resource[]
  vault: VaultEntry[]
}

export const REQUIRED_VARS = [
  'APP_ENV', 'APP_DEBUG', 'LOG_LEVEL', 'DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD',
  'CACHE_URL', 'SESSION_DRIVER', 'MAIL_DSN', 'PAYMENT_API_URL', 'PAYMENT_API_KEY',
] as const

export const APP_ENVS = ['recette', 'preprod', 'production'] as const
export const LOG_LEVELS = ['debug', 'info', 'warning', 'error'] as const
export const PROD = 'production'

/** Nom de variable qui porte une donnée sensible. */
export const isSensitive = (key: string) => /PASSWORD|SECRET|TOKEN|_KEY$/.test(key)

export const clone = (s: EnvState): EnvState => structuredClone(s)
export const findEnv = (s: EnvState, id: string) => s.envs.find((e) => e.id === id)
export const getVar = (e: Env, key: string) => e.vars.find((v) => v.key === key)

/** Hôte d'une URL ou d'un DSN (`smtp://hôte:port`, `redis://hôte:6379`, `https://hôte/…`) ou valeur brute. */
export function hostOf(value: string): string {
  const v = value.trim()
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?([^:/?#]+)/i.exec(v)
  return (m ? m[1]! : v.split(':')[0]!).toLowerCase()
}

export const resourceOf = (infra: Infra, value: string | undefined) =>
  value ? infra.resources.find((r) => r.host.toLowerCase() === hostOf(value)) : undefined

// --------------------------------------------------------------------------------- Opérations

const KEY_RE = /^[A-Z][A-Z0-9_]*$/
const ID_RE = /^[a-z][a-z0-9-]*$/

/** Ajoute ou modifie une variable : null si accepté, sinon le message de la console. */
export function setVar(s: EnvState, infra: Infra, envId: string, key: string, value: string, secret: boolean): string | null {
  const e = findEnv(s, envId)
  if (!e) return `Environnement introuvable : ${envId}.`
  const k = key.trim()
  if (!KEY_RE.test(k)) return 'Nom de variable invalide : majuscules, chiffres et « _ » uniquement, en commençant par une lettre.'
  const v = value.trim()
  if (secret && !infra.vault.some((x) => x.path === v)) return `Secret introuvable dans le coffre : « ${v} ».`
  const cur = getVar(e, k)
  if (cur) Object.assign(cur, { value: v, secret })
  else e.vars.push({ key: k, value: v, secret })
  return null
}

export function removeVar(s: EnvState, envId: string, key: string): string | null {
  const e = findEnv(s, envId)
  if (!e) return `Environnement introuvable : ${envId}.`
  if (!getVar(e, key)) return `Variable introuvable : ${key}.`
  e.vars = e.vars.filter((v) => v.key !== key)
  return null
}

export function setRules(s: EnvState, envId: string, rules: Partial<Pick<Env, 'approval' | 'branch' | 'replicas'>>): string | null {
  const e = findEnv(s, envId)
  if (!e) return `Environnement introuvable : ${envId}.`
  if (rules.replicas !== undefined && (!Number.isInteger(rules.replicas) || rules.replicas < 1 || rules.replicas > 12))
    return 'Nombre de réplicas invalide : entre 1 et 12.'
  if (rules.branch !== undefined && !rules.branch.trim()) return 'Indiquer une branche (ou « * » pour toutes).'
  Object.assign(e, { ...rules, ...(rules.branch !== undefined ? { branch: rules.branch.trim() } : {}) })
  return null
}

export interface NewEnv {
  id: string
  name: string
  url: string
  /** Dupliquer la configuration d'un environnement existant (variables et règles). */
  copyFrom?: string
}

export function createEnv(s: EnvState, n: NewEnv): string | null {
  const id = n.id.trim()
  if (!ID_RE.test(id)) return 'Identifiant invalide : minuscules, chiffres et « - », en commençant par une lettre.'
  if (findEnv(s, id)) return `L’environnement « ${id} » existe déjà.`
  if (!n.name.trim()) return 'Donner un nom à l’environnement.'
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(n.url.trim())) return 'Adresse invalide : https://nom.domaine attendu.'
  const src = n.copyFrom ? findEnv(s, n.copyFrom) : undefined
  if (n.copyFrom && !src) return `Environnement à dupliquer introuvable : ${n.copyFrom}.`
  s.envs.push({
    id, name: n.name.trim(), url: n.url.trim().toLowerCase(),
    approval: src?.approval ?? false, branch: src?.branch ?? '*', replicas: src?.replicas ?? 1,
    vars: src ? structuredClone(src.vars) : [],
  })
  return null
}

export function deleteEnv(s: EnvState, id: string): string | null {
  if (id === PROD) return 'L’environnement de production ne peut pas être supprimé.'
  if (!findEnv(s, id)) return `Environnement introuvable : ${id}.`
  s.envs = s.envs.filter((e) => e.id !== id)
  return null
}

// ------------------------------------------------------------------------- Démarrage simulé

export interface Boot {
  ok: boolean
  lines: string[]
}

/** Valeur effective d'une variable (le coffre est résolu ; un secret révoqué ne donne rien). */
function resolve(infra: Infra, v: EnvVar | undefined): { value: string | null; revoked?: string } {
  if (!v) return { value: null }
  // Une valeur en clair reste celle d'une entrée du coffre : si cette entrée est révoquée, elle ne marche plus.
  if (!v.secret) return { value: v.value, revoked: infra.vault.find((e) => e.value === v.value.trim())?.revoked }
  const x = infra.vault.find((e) => e.path === v.value)
  if (!x) return { value: null }
  return { value: x.value, revoked: x.revoked }
}

/**
 * Démarre l'application avec la configuration de l'environnement et appelle /health, comme le
 * contrôle du déploiement. Le journal est celui de l'application (messages techniques réels).
 */
export function boot(s: EnvState, infra: Infra, envId: string): Boot {
  const e = findEnv(s, envId)
  if (!e) return { ok: false, lines: [`Environnement introuvable : ${envId}`] }
  const host = e.url.replace(/^https:\/\//, '')
  const lines = [
    `$ kubectl -n ${e.id} rollout restart deploy/techshop`,
    `Démarrage de ${e.replicas} réplica(s)…`,
    `[app] PHP 8.3 · TechShop — chargement de la configuration`,
  ]
  const fail = (...msg: string[]) => ({ ok: false, lines: [...lines, ...msg, `$ curl -f https://${host}/health`, 'curl: (22) The requested URL returned error: 500', '✖ Contrôle de santé en échec'] })
  const val = (k: string) => getVar(e, k)

  for (const k of REQUIRED_VARS) if (!val(k)) return fail(`[app] RuntimeException: Environment variable not found: "${k}".`)
  for (const k of REQUIRED_VARS) {
    const r = resolve(infra, val(k))
    if (r.value === null) return fail(`[app] RuntimeException: secret « ${val(k)!.value} » introuvable dans le coffre pour "${k}".`)
  }
  const appEnv = val('APP_ENV')!.value.trim()
  if (!(APP_ENVS as readonly string[]).includes(appEnv)) return fail(`[app] InvalidArgumentException: unknown APP_ENV "${appEnv}" (expected ${APP_ENVS.join(', ')}).`)
  if (!/^(true|false)$/.test(val('APP_DEBUG')!.value.trim())) return fail(`[app] InvalidArgumentException: APP_DEBUG must be "true" or "false".`)
  const level = val('LOG_LEVEL')!.value.trim().toLowerCase()
  if (!(LOG_LEVELS as readonly string[]).includes(level)) return fail(`[app] InvalidArgumentException: unknown LOG_LEVEL "${level}".`)
  lines.push(`[app] APP_ENV=${appEnv} · debug=${val('APP_DEBUG')!.value.trim()} · log=${level}`)

  // Base de données
  const dbHost = val('DB_HOST')!.value.trim()
  const db = resourceOf(infra, dbHost)
  if (!db || db.kind !== 'db') return fail(`[app] SQLSTATE[HY000] [2002] php_network_getaddresses: getaddrinfo for ${dbHost} failed: Name or service not known`)
  const user = val('DB_USER')!.value.trim()
  const pwd = resolve(infra, val('DB_PASSWORD'))
  const expected = infra.vault.find((x) => x.path === db.db!.vault)!.value
  if (user !== db.db!.user || pwd.value !== expected || pwd.revoked)
    return fail(`[app] SQLSTATE[HY000] [1045] Access denied for user '${user}'@'10.42.${e.replicas}.17' (using password: YES)`)
  const name = val('DB_NAME')!.value.trim()
  if (name !== db.db!.name) return fail(`[app] SQLSTATE[HY000] [1049] Unknown database '${name}'`)
  lines.push(`[app] base de données ${db.host}/${name} : connectée`)

  // Cache et sessions
  const cacheUrl = val('CACHE_URL')!.value.trim()
  const cache = resourceOf(infra, cacheUrl)
  if (!/^redis:\/\//.test(cacheUrl) || !cache || cache.kind !== 'cache') return fail(`[app] RedisException: Connection refused (${cacheUrl})`)
  const sessions = val('SESSION_DRIVER')!.value.trim()
  if (!['file', 'redis'].includes(sessions)) return fail(`[app] InvalidArgumentException: unknown SESSION_DRIVER "${sessions}" (file, redis).`)
  lines.push(`[app] cache ${cache.host} : connecté · sessions : ${sessions}`)

  // Mail
  const dsn = val('MAIL_DSN')!.value.trim()
  const mail = resourceOf(infra, dsn)
  if (!/^smtp:\/\//.test(dsn) || !mail || mail.kind !== 'mail') return fail(`[app] TransportException: Connection could not be established with host "${hostOf(dsn)}"`)
  lines.push(`[app] transport mail ${mail.host} : prêt`)

  // Paiement
  const payUrl = val('PAYMENT_API_URL')!.value.trim()
  const pay = resourceOf(infra, payUrl)
  if (!/^https:\/\//.test(payUrl) || !pay || pay.kind !== 'payment') return fail(`[app] PaymentException: could not resolve host ${hostOf(payUrl)}`)
  const key = resolve(infra, val('PAYMENT_API_KEY'))
  if (key.revoked) return fail(`[app] PaymentException: 401 Unauthorized — API key revoked`)
  if (!key.value!.startsWith(pay.keyPrefix!)) return fail(`[app] PaymentException: 401 Unauthorized — invalid API key for ${pay.host}`)
  lines.push(`[app] prestataire de paiement ${pay.host} : authentifié`)

  return { ok: true, lines: [...lines, `$ curl -f https://${host}/health`, '{"status":"ok"}', '✔ Contrôle de santé réussi'] }
}

/** Ressources de l'autre zone utilisées par un environnement (production ↔ hors production). */
export function crossZone(s: EnvState, infra: Infra, envId: string): Resource[] {
  const e = findEnv(s, envId)
  if (!e) return []
  const want: Zone = e.id === PROD ? 'production' : 'hors-prod'
  const used = e.vars.filter((v) => !v.secret).map((v) => resourceOf(infra, v.value)).filter((r): r is Resource => !!r)
  return used.filter((r) => r.zone !== want)
}

// ----------------------------------------------------------------------------- Missions

export type EnvCheck =
  /** Le démarrage et le contrôle de santé réussissent. */
  | { k: 'healthy'; env: string }
  /** Hors production : aucune ressource de production ; production : rien d'hors production. */
  | { k: 'isolated'; env: string }
  /** Toute variable sensible est un secret du coffre (non révoqué). */
  | { k: 'secrets'; env: string }
  | { k: 'var'; env: string; key: string; equals?: string; oneOf?: string[]; secret?: boolean; vault?: string }
  | { k: 'rules'; env: string; approval?: boolean; branch?: string; minReplicas?: number }
  | { k: 'exists'; env: string; url?: string }
  /** Rien d'autre n'a changé que ce que la mission autorise (`allowed`). */
  | { k: 'untouched' }

/** Ce qu'une mission permet de modifier : variables (ou `@approval`, `@branch`, `@replicas`) par environnement, `*` = tout. */
export type Allowed = Record<string, readonly string[] | '*'>

export interface EnvMission {
  id: string
  titre: string
  ticket: string
  requester: string
  urgency: 'Basse' | 'Moyenne' | 'Haute' | 'Très haute'
  difficulte: number
  tuto?: boolean
  setup?: (s: EnvState, infra: Infra) => void
  allowed: Allowed
  checks: EnvCheck[]
}

const norm = (x: string) => x.trim().toLowerCase().replace(/\/+$/, '')

function checkVar(s: EnvState, c: Extract<EnvCheck, { k: 'var' }>): boolean {
  const e = findEnv(s, c.env)
  const v = e && getVar(e, c.key)
  if (!v) return false
  if (c.secret !== undefined && v.secret !== c.secret) return false
  if (c.vault !== undefined && (!v.secret || v.value !== c.vault)) return false
  if (c.equals !== undefined && norm(v.value) !== norm(c.equals)) return false
  if (c.oneOf && !c.oneOf.some((o) => norm(o) === norm(v.value))) return false
  return true
}

function untouched(s: EnvState, init: EnvState, allowed: Allowed): boolean {
  for (const e0 of init.envs) {
    const a = allowed[e0.id]
    if (a === '*') continue
    const e = findEnv(s, e0.id)
    if (!e) return false
    const ok = new Set(a ?? [])
    for (const r of ['approval', 'branch', 'replicas'] as const) if (!ok.has(`@${r}`) && e[r] !== e0[r]) return false
    if (e.url !== e0.url || e.name !== e0.name) return false
    const keys = new Set([...e0.vars, ...e.vars].map((v) => v.key))
    for (const k of keys) {
      if (ok.has(k)) continue
      if (JSON.stringify(getVar(e, k) ?? null) !== JSON.stringify(getVar(e0, k) ?? null)) return false
    }
  }
  // Pas d'environnement créé sans y être invité.
  return s.envs.every((e) => findEnv(init, e.id) || allowed[e.id] === '*')
}

export function checkEnv(s: EnvState, init: EnvState, infra: Infra, c: EnvCheck, m: EnvMission): boolean {
  switch (c.k) {
    case 'healthy':
      return boot(s, infra, c.env).ok
    case 'isolated':
      return !!findEnv(s, c.env) && !crossZone(s, infra, c.env).length
    case 'secrets': {
      const e = findEnv(s, c.env)
      return !!e && e.vars.filter((v) => isSensitive(v.key)).every((v) => v.secret && !infra.vault.find((x) => x.path === v.value)?.revoked)
    }
    case 'var':
      return checkVar(s, c)
    case 'rules': {
      const e = findEnv(s, c.env)
      if (!e) return false
      if (c.approval !== undefined && e.approval !== c.approval) return false
      if (c.branch !== undefined && e.branch !== c.branch) return false
      if (c.minReplicas !== undefined && e.replicas < c.minReplicas) return false
      return true
    }
    case 'exists': {
      const e = findEnv(s, c.env)
      return !!e && (c.url === undefined || norm(e.url) === norm(c.url))
    }
    case 'untouched':
      return untouched(s, init, m.allowed)
  }
}

export function initialState(base: EnvState, infra: Infra, m: EnvMission): { state: EnvState; infra: Infra } {
  const s = clone(base)
  const i = structuredClone(infra)
  m.setup?.(s, i)
  return { state: s, infra: i }
}

export function maxEnvPoints(m: EnvMission): number {
  return m.tuto ? 10 : 20 + 10 * (m.difficulte - 1)
}

export interface EnvResult {
  score: number
  detail: string
  pts: number
}

/** Score de clôture : n / m points de contrôle, sans dire lesquels. */
export function scoreEnvMission(m: EnvMission, s: EnvState, init: EnvState, infra: Infra): EnvResult {
  const ok = m.checks.filter((c) => checkEnv(s, init, infra, c, m)).length
  const tot = m.checks.length
  const score = tot ? ok / tot : 0
  return { score, detail: `${ok} / ${tot} points de contrôle conformes`, pts: Math.round(score * maxEnvPoints(m)) }
}
