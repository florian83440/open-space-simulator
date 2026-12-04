// Annuaire Active Directory du domaine techcorp.local (pur, portable serveur) : unités
// d'organisation, comptes, groupes (étendues globale / domaine local / universelle), partages de
// fichiers et leurs autorisations. Les opérations renvoient un message d'erreur comme la vraie
// console (stratégie de mot de passe, imbrication des groupes, délégation), jamais une correction.
// Les contrôles des missions sont sémantiques (accès effectif calculé) : plusieurs solutions passent.

export type GroupScope = 'globale' | 'domaine-local' | 'universelle'
export type ShareRight = 'lecture' | 'modification' | 'controle-total'
export type Access = ShareRight | 'aucun'

export const SCOPE_LABEL: Record<GroupScope, string> = {
  globale: 'Globale',
  'domaine-local': 'Domaine local',
  universelle: 'Universelle',
}
export const RIGHT_LABEL: Record<Access, string> = {
  aucun: 'Aucun accès',
  lecture: 'Lecture',
  modification: 'Modification',
  'controle-total': 'Contrôle total',
}
const RANK: Record<Access, number> = { aucun: 0, lecture: 1, modification: 2, 'controle-total': 3 }

export interface AdUser {
  /** Nom d'ouverture de session (sAMAccountName). */
  sam: string
  prenom: string
  nom: string
  /** Chemin de l'UO, p. ex. « TechCorp/Utilisateurs/Courrier Sud ». */
  ou: string
  title: string
  dept: string
  description: string
  enabled: boolean
  locked: boolean
  /** « L'utilisateur doit changer le mot de passe à la prochaine ouverture de session ». */
  mustChange: boolean
  /** Nombre de réinitialisations du mot de passe (le mot de passe lui-même n'est jamais gardé). */
  pwdChanges: number
  /** Date d'expiration du compte (AAAA-MM-JJ), ou null : jamais. */
  expires: string | null
}

export interface AdGroup {
  name: string
  ou: string
  scope: GroupScope
  description: string
  /** Membres directs : noms d'ouverture de session ou noms de groupes. */
  members: string[]
}

export interface Ace {
  /** Groupe ou compte. */
  who: string
  right: ShareRight
}
export interface AdShare {
  name: string
  path: string
  acl: Ace[]
}

export interface AdState {
  domain: string
  ous: string[]
  users: AdUser[]
  groups: AdGroup[]
  shares: AdShare[]
}

/** Groupe implicite : tout compte du domaine en est membre (groupe principal). */
export const DOMAIN_USERS = 'Utilisateurs du domaine'
export const DOMAIN_ADMINS = 'Admins du domaine'
export const BUILTIN = 'Users'
export const DISABLED_OU = 'TechCorp/Comptes désactivés'

export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

export const fullName = (u: Pick<AdUser, 'prenom' | 'nom'>) => `${u.prenom} ${u.nom}`.trim()

/** Nom d'ouverture de session conforme à la convention : prénom.nom, minuscules, sans accent. */
export function conventionSam(prenom: string, nom: string): string {
  const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ'’ ]/g, '')
  return `${n(prenom)}.${n(nom)}`
}

/** Nom distinctif LDAP d'un objet de l'annuaire. */
export function distinguishedName(domain: string, cn: string, ou: string): string {
  const dc = domain.split('.').map((d) => `DC=${d}`).join(',')
  if (ou === BUILTIN) return `CN=${cn},CN=Users,${dc}`
  const ous = ou.split('/').reverse().map((o) => `OU=${o}`).join(',')
  return `CN=${cn},${ous},${dc}`
}

export const findUser = (s: AdState, sam: string) => s.users.find((u) => u.sam.toLowerCase() === sam.toLowerCase())
export const findGroup = (s: AdState, name: string) => s.groups.find((g) => g.name.toLowerCase() === name.toLowerCase())
export const findShare = (s: AdState, name: string) => s.shares.find((x) => x.name.toLowerCase() === name.toLowerCase())

// ------------------------------------------------------------------------------- Mots de passe

/** Stratégie de mot de passe du domaine (affichée par la console quand un mot de passe est refusé). */
export const PASSWORD_POLICY =
  'Au moins 12 caractères, au moins 3 types parmi : majuscules, minuscules, chiffres, caractères spéciaux ; ne doit contenir ni le nom d’ouverture de session ni le prénom ou le nom.'

export function passwordOk(pwd: string, u: Pick<AdUser, 'sam' | 'prenom' | 'nom'>): boolean {
  if (pwd.length < 12) return false
  const kinds = [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pwd)).length
  if (kinds < 3) return false
  const low = pwd.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const parts = [u.sam, ...u.sam.split('.'), u.prenom, u.nom]
    .map((p) => p.toLowerCase().normalize('NFD').replace(/[̀-ͯ'’ ]/g, ''))
    .filter((p) => p.length >= 3)
  return !parts.some((p) => low.includes(p))
}

const POLICY_ERROR = `Le mot de passe ne répond pas aux spécifications de la stratégie de mot de passe. ${PASSWORD_POLICY}`

// ------------------------------------------------------------------------------- Appartenance

/** Groupes dont `who` est membre, directement ou par imbrication (dont « Utilisateurs du domaine » pour un compte). */
export function memberOf(s: AdState, who: string): string[] {
  const out = new Set<string>()
  if (findUser(s, who)) out.add(DOMAIN_USERS)
  const stack = [who.toLowerCase(), ...(out.has(DOMAIN_USERS) ? [DOMAIN_USERS.toLowerCase()] : [])]
  while (stack.length) {
    const cur = stack.pop()!
    for (const g of s.groups)
      if (g.members.some((m) => m.toLowerCase() === cur) && !out.has(g.name)) {
        out.add(g.name)
        stack.push(g.name.toLowerCase())
      }
  }
  return [...out]
}

/** Groupes dont le compte est membre direct (hors groupe principal implicite). */
export function directGroups(s: AdState, who: string): string[] {
  return s.groups.filter((g) => g.members.some((m) => m.toLowerCase() === who.toLowerCase())).map((g) => g.name)
}

/** Droit effectif d'un compte sur un partage : le plus fort des droits reçus (compte désactivé ou expiré : aucun). */
export function effectiveAccess(s: AdState, sam: string, share: string, today?: string): Access {
  const u = findUser(s, sam)
  const sh = findShare(s, share)
  if (!u || !sh || !u.enabled) return 'aucun'
  if (today && u.expires && u.expires < today) return 'aucun'
  const ids = new Set([u.sam.toLowerCase(), ...memberOf(s, u.sam).map((g) => g.toLowerCase())])
  let best: Access = 'aucun'
  for (const a of sh.acl) if (ids.has(a.who.toLowerCase()) && RANK[a.right] > RANK[best]) best = a.right
  return best
}

// ------------------------------------------------------------------------------- Opérations

/** Rôle qui manipule la console : l'Admin a tous les droits, le support une délégation. */
export type AdActor = 'admin' | 'support'
const DENIED = 'Accès refusé. Votre délégation (support N1-N2) ne permet pas cette opération : voyez l’administrateur (N3).'

/** Ce que permet la délégation du support : gérer les comptes existants et les groupes de l'UO Groupes. */
export function allowed(actor: AdActor, op: 'compte' | 'membre' | 'structure', s?: AdState, group?: string): boolean {
  if (actor === 'admin') return true
  if (op === 'compte') return true
  if (op === 'membre') {
    const g = s && group ? findGroup(s, group) : undefined
    return !!g && g.ou === 'TechCorp/Groupes'
  }
  return false
}

export interface NewUser {
  prenom: string
  nom: string
  sam: string
  ou: string
  title?: string
  dept?: string
  password: string
  mustChange: boolean
  enabled: boolean
}

const SAM_RE = /^[a-z0-9][a-z0-9._-]{1,19}$/

export function createUser(s: AdState, actor: AdActor, n: NewUser): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  const sam = n.sam.trim()
  if (!n.prenom.trim() && !n.nom.trim()) return 'Le nom complet est obligatoire.'
  if (!SAM_RE.test(sam)) return 'Nom d’ouverture de session invalide (20 caractères au plus : minuscules, chiffres, point, tiret).'
  if (findUser(s, sam) || findGroup(s, sam)) return `Le nom d’ouverture de session « ${sam} » existe déjà dans le domaine.`
  if (!s.ous.includes(n.ou) && n.ou !== BUILTIN) return 'Conteneur introuvable.'
  const u: AdUser = {
    sam, prenom: n.prenom.trim(), nom: n.nom.trim(), ou: n.ou, title: n.title?.trim() ?? '', dept: n.dept?.trim() ?? '',
    description: '', enabled: n.enabled, locked: false, mustChange: n.mustChange, pwdChanges: 1, expires: null,
  }
  if (!passwordOk(n.password, u)) return POLICY_ERROR
  s.users.push(u)
  return null
}

export function resetPassword(s: AdState, actor: AdActor, sam: string, pwd: string, mustChange: boolean, unlock: boolean): string | null {
  const u = findUser(s, sam)
  if (!u) return 'Objet introuvable.'
  if (!allowed(actor, 'compte') || (actor === 'support' && memberOf(s, sam).includes(DOMAIN_ADMINS))) return DENIED
  if (!passwordOk(pwd, u)) return POLICY_ERROR
  u.pwdChanges++
  u.mustChange = mustChange
  if (unlock) u.locked = false
  return null
}

export type UserPatch = Partial<Pick<AdUser, 'prenom' | 'nom' | 'title' | 'dept' | 'description' | 'enabled' | 'mustChange' | 'expires'>> & { unlock?: boolean }

export function updateUser(s: AdState, actor: AdActor, sam: string, p: UserPatch): string | null {
  const u = findUser(s, sam)
  if (!u) return 'Objet introuvable.'
  if (!allowed(actor, 'compte') || (actor === 'support' && memberOf(s, sam).includes(DOMAIN_ADMINS))) return DENIED
  if (p.expires !== undefined && p.expires !== null && !/^\d{4}-\d{2}-\d{2}$/.test(p.expires)) return 'Date d’expiration invalide.'
  for (const k of ['prenom', 'nom', 'title', 'dept', 'description'] as const) if (p[k] !== undefined) u[k] = p[k]!.trim()
  if (p.enabled !== undefined) u.enabled = p.enabled
  if (p.mustChange !== undefined) u.mustChange = p.mustChange
  if (p.expires !== undefined) u.expires = p.expires
  if (p.unlock) u.locked = false
  return null
}

export function moveObject(s: AdState, actor: AdActor, kind: 'user' | 'group', id: string, ou: string): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  if (!s.ous.includes(ou) && ou !== BUILTIN) return 'Conteneur introuvable.'
  const o = kind === 'user' ? findUser(s, id) : findGroup(s, id)
  if (!o) return 'Objet introuvable.'
  o.ou = ou
  return null
}

export function deleteUser(s: AdState, actor: AdActor, sam: string): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  const u = findUser(s, sam)
  if (!u) return 'Objet introuvable.'
  s.users = s.users.filter((x) => x !== u)
  for (const g of s.groups) g.members = g.members.filter((m) => m.toLowerCase() !== sam.toLowerCase())
  for (const sh of s.shares) sh.acl = sh.acl.filter((a) => a.who.toLowerCase() !== sam.toLowerCase())
  return null
}

const GROUP_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$/

export function createGroup(s: AdState, actor: AdActor, g: { name: string; ou: string; scope: GroupScope; description?: string }): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  const name = g.name.trim()
  if (!GROUP_RE.test(name)) return 'Nom de groupe invalide.'
  if (findGroup(s, name) || findUser(s, name) || name.toLowerCase() === DOMAIN_USERS.toLowerCase()) return `Le nom « ${name} » est déjà utilisé dans le domaine.`
  if (!s.ous.includes(g.ou) && g.ou !== BUILTIN) return 'Conteneur introuvable.'
  s.groups.push({ name, ou: g.ou, scope: g.scope, description: g.description?.trim() ?? '', members: [] })
  return null
}

export function deleteGroup(s: AdState, actor: AdActor, name: string): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  const g = findGroup(s, name)
  if (!g) return 'Objet introuvable.'
  if (g.ou === BUILTIN) return 'Impossible de supprimer un groupe intégré.'
  s.groups = s.groups.filter((x) => x !== g)
  for (const o of s.groups) o.members = o.members.filter((m) => m.toLowerCase() !== g.name.toLowerCase())
  for (const sh of s.shares) sh.acl = sh.acl.filter((a) => a.who.toLowerCase() !== g.name.toLowerCase())
  return null
}

/** Règles d'imbrication des étendues (domaine unique). */
const CAN_CONTAIN: Record<GroupScope, GroupScope[]> = {
  globale: ['globale'],
  universelle: ['globale', 'universelle'],
  'domaine-local': ['globale', 'universelle', 'domaine-local'],
}

export function addMember(s: AdState, actor: AdActor, group: string, member: string): string | null {
  const g = findGroup(s, group)
  if (!g) return 'Groupe introuvable.'
  if (!allowed(actor, 'membre', s, g.name)) return DENIED
  const u = findUser(s, member)
  const sub = u ? undefined : findGroup(s, member)
  if (!u && !sub) return `Aucun objet ne correspond au nom « ${member} ».`
  const id = u ? u.sam : sub!.name
  if (g.members.some((m) => m.toLowerCase() === id.toLowerCase())) return `« ${id} » est déjà membre de « ${g.name} ».`
  if (sub) {
    if (sub === g) return 'Un groupe ne peut pas être membre de lui-même.'
    if (!CAN_CONTAIN[g.scope].includes(sub.scope))
      return `Un groupe d’étendue « ${SCOPE_LABEL[sub.scope]} » ne peut pas être membre d’un groupe d’étendue « ${SCOPE_LABEL[g.scope]} ».`
    if (memberOf(s, g.name).some((x) => x.toLowerCase() === sub.name.toLowerCase())) return 'Imbrication circulaire refusée.'
  }
  g.members.push(id)
  return null
}

export function removeMember(s: AdState, actor: AdActor, group: string, member: string): string | null {
  const g = findGroup(s, group)
  if (!g) return 'Groupe introuvable.'
  if (!allowed(actor, 'membre', s, g.name)) return DENIED
  const before = g.members.length
  g.members = g.members.filter((m) => m.toLowerCase() !== member.toLowerCase())
  return before === g.members.length ? `« ${member} » n’est pas membre direct de « ${g.name} ».` : null
}

export function createOU(s: AdState, actor: AdActor, parent: string, name: string): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  const n = name.trim()
  if (!/^[^/,=]{2,40}$/.test(n)) return 'Nom d’unité d’organisation invalide.'
  if (!s.ous.includes(parent)) return 'Conteneur parent introuvable.'
  const path = `${parent}/${n}`
  if (s.ous.includes(path)) return 'Cette unité d’organisation existe déjà.'
  s.ous.push(path)
  return null
}

/** Ajoute, change (right) ou retire (null) une autorisation sur un partage. */
export function setAce(s: AdState, actor: AdActor, share: string, who: string, right: ShareRight | null): string | null {
  if (!allowed(actor, 'structure')) return DENIED
  const sh = findShare(s, share)
  if (!sh) return 'Partage introuvable.'
  const u = findUser(s, who)
  const g = u ? undefined : findGroup(s, who)
  const id = u?.sam ?? g?.name ?? (who.toLowerCase() === DOMAIN_USERS.toLowerCase() ? DOMAIN_USERS : null)
  if (!id) return `Aucun objet ne correspond au nom « ${who} ».`
  sh.acl = sh.acl.filter((a) => a.who.toLowerCase() !== id.toLowerCase())
  if (right) sh.acl.push({ who: id, right })
  return null
}

// ------------------------------------------------------------------------------- Contrôles

export type AdCheck =
  /** Propriétés d'un compte (chaque champ renseigné doit correspondre). */
  | {
      k: 'user'
      sam: string
      exists?: boolean
      ou?: string
      enabled?: boolean
      locked?: boolean
      mustChange?: boolean
      /** Mot de passe réinitialisé (true) ou laissé tel quel (false). */
      pwdReset?: boolean
      title?: string
      dept?: string
      descContains?: string
      expires?: string | null
      prenom?: string
      nom?: string
    }
  /** Appartenance (effective par défaut, imbrication comprise). */
  | { k: 'member'; sam: string; group: string; is: boolean }
  /** Le compte n'est membre direct d'aucun autre groupe que ceux-ci. */
  | { k: 'onlyGroups'; sam: string; groups: string[] }
  /** Droit effectif d'un compte sur un partage. */
  | { k: 'access'; sam: string; share: string; right: Access }
  /** Un groupe d'étendue donnée contenant (effectivement) ces comptes existe. */
  | { k: 'groupWith'; scope: GroupScope; members: string[] }
  /** AGDLP : le partage n'autorise que des groupes de domaine local, qui ne contiennent aucun compte en direct. */
  | { k: 'agdlp'; share: string }
  /** Rien d'autre n'a été modifié : comptes non cités, Admins du domaine, partages non cités. */
  | { k: 'untouched' }

const norm = (x: string) => x.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function checkUser(s: AdState, init: AdState, c: Extract<AdCheck, { k: 'user' }>): boolean {
  const u = findUser(s, c.sam)
  if (c.exists === false) return !u
  if (!u) return false
  const before = findUser(init, c.sam)
  if (c.ou !== undefined && u.ou !== c.ou) return false
  if (c.enabled !== undefined && u.enabled !== c.enabled) return false
  if (c.locked !== undefined && u.locked !== c.locked) return false
  if (c.mustChange !== undefined && u.mustChange !== c.mustChange) return false
  if (c.pwdReset !== undefined && (u.pwdChanges > (before?.pwdChanges ?? 0)) !== c.pwdReset) return false
  if (c.title !== undefined && norm(u.title) !== norm(c.title)) return false
  if (c.dept !== undefined && norm(u.dept) !== norm(c.dept)) return false
  if (c.prenom !== undefined && norm(u.prenom) !== norm(c.prenom)) return false
  if (c.nom !== undefined && norm(u.nom) !== norm(c.nom)) return false
  if (c.descContains !== undefined && !norm(u.description).includes(norm(c.descContains))) return false
  if (c.expires !== undefined && u.expires !== c.expires) return false
  return true
}

/** Comptes et partages cités par les contrôles : les seuls qu'on a le droit de modifier. */
function named(checks: readonly AdCheck[]) {
  const sams = new Set<string>()
  const shares = new Set<string>()
  for (const c of checks) {
    if ('sam' in c) sams.add(c.sam.toLowerCase())
    if (c.k === 'groupWith') c.members.forEach((m) => sams.add(m.toLowerCase()))
    if ('share' in c) shares.add(c.share.toLowerCase())
  }
  return { sams, shares }
}

function untouched(s: AdState, init: AdState, checks: readonly AdCheck[]): boolean {
  const { sams, shares } = named(checks)
  for (const u0 of init.users) {
    if (sams.has(u0.sam.toLowerCase())) continue
    const u = findUser(s, u0.sam)
    if (!u || JSON.stringify(u) !== JSON.stringify(u0)) return false
    if (directGroups(s, u0.sam).sort().join('|') !== directGroups(init, u0.sam).sort().join('|')) return false
  }
  const adm = (x: AdState) => (findGroup(x, DOMAIN_ADMINS)?.members ?? []).filter((m) => !sams.has(m.toLowerCase())).sort().join('|')
  if (adm(s) !== adm(init)) return false
  for (const sh0 of init.shares) {
    if (shares.has(sh0.name.toLowerCase())) continue
    const sh = findShare(s, sh0.name)
    const key = (x: AdShare) => x.acl.map((a) => `${a.who.toLowerCase()}:${a.right}`).sort().join('|')
    if (!sh || key(sh) !== key(sh0)) return false
  }
  return true
}

export function checkAd(s: AdState, init: AdState, c: AdCheck, all: readonly AdCheck[], today?: string): boolean {
  switch (c.k) {
    case 'user':
      return checkUser(s, init, c)
    case 'member':
      return !!findUser(s, c.sam) && memberOf(s, c.sam).some((g) => g.toLowerCase() === c.group.toLowerCase()) === c.is
    case 'onlyGroups': {
      const allowedSet = new Set(c.groups.map((g) => g.toLowerCase()))
      return !!findUser(s, c.sam) && directGroups(s, c.sam).every((g) => allowedSet.has(g.toLowerCase()))
    }
    case 'access':
      return effectiveAccess(s, c.sam, c.share, today) === c.right
    case 'groupWith':
      return s.groups.some(
        (g) => g.scope === c.scope && c.members.every((m) => memberOf(s, m).some((x) => x.toLowerCase() === g.name.toLowerCase())),
      )
    case 'agdlp': {
      const sh = findShare(s, c.share)
      if (!sh || !sh.acl.length) return false
      return sh.acl.every((a) => {
        if (a.who === DOMAIN_ADMINS) return true
        const g = findGroup(s, a.who)
        return !!g && g.scope === 'domaine-local' && g.members.every((m) => !findUser(s, m))
      })
    }
    case 'untouched':
      return untouched(s, init, all)
  }
}

// ------------------------------------------------------------------------------- Missions

/** Mission d'annuaire : un ticket (le quoi, jamais le comment), un état de départ, des points de contrôle. */
export interface AdMission {
  id: string
  role: AdActor
  titre: string
  ticket: string
  requester: string
  urgency: 'Basse' | 'Moyenne' | 'Haute' | 'Très haute'
  difficulte: number
  tuto?: boolean
  setup?: (s: AdState) => void
  checks: AdCheck[]
}

export function initialDirectory(base: AdState, m: AdMission): AdState {
  const s = clone(base)
  m.setup?.(s)
  return s
}

export function maxAdPoints(m: AdMission): number {
  return m.tuto ? 10 : 20 + 10 * (m.difficulte - 1)
}

export interface AdResult {
  score: number
  detail: string
  pts: number
}

/** Score de clôture : n / m points de contrôle, sans dire lesquels. */
export function scoreAdMission(m: AdMission, s: AdState, init: AdState, today?: string): AdResult {
  const ok = m.checks.filter((c) => checkAd(s, init, c, m.checks, today)).length
  const tot = m.checks.length
  const score = tot ? ok / tot : 0
  return { score, detail: `${ok} / ${tot} points de contrôle conformes`, pts: Math.round(score * maxAdPoints(m)) }
}
