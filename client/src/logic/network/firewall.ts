// Pare-feu de l'entreprise (pur, portable serveur) : objets réseau, VPN nomades, règles filtrées
// de haut en bas (première règle qui correspond), refus implicite à la fin.

export const SERVICES = {
  HTTPS: 'tcp/443',
  HTTP: 'tcp/80',
  RDP: 'tcp/3389',
  SSH: 'tcp/22',
  SMB: 'tcp/445',
  DNS: 'udp/53',
  MYSQL: 'tcp/3306',
} as const
export type Service = keyof typeof SERVICES | 'TOUS'
export const SERVICE_NAMES = [...Object.keys(SERVICES), 'TOUS'] as Service[]

export interface NetObject {
  name: string
  cidr: string
  desc: string
}

/** Objets réseau de l'entreprise (VPN-NOMADES suit le pool du VPN). */
export const OBJECTS: readonly NetObject[] = [
  { name: 'LAN-BUREAUTIQUE', cidr: '192.168.20.0/24', desc: 'Postes de travail (VLAN 20)' },
  { name: 'LAN-SERVEURS', cidr: '192.168.10.0/24', desc: 'Serveurs internes (VLAN 10)' },
  { name: 'SRV-RECETTE', cidr: '192.168.10.20/32', desc: 'Serveur de recette TechShop' },
  { name: 'SRV-DB-01', cidr: '192.168.10.30/32', desc: 'Base de données de production' },
  { name: 'DMZ-WEB', cidr: '172.16.0.0/24', desc: 'Site TechShop exposé' },
  { name: 'INTERNET', cidr: '0.0.0.0/0', desc: 'Tout Internet' },
]
export const VPN_OBJECT = 'VPN-NOMADES'
export const ANY = 'TOUS'

/** Groupes de l'annuaire proposés pour l'authentification VPN. */
export const GROUPS = ['GG-Teletravail', 'GG-Admins', 'GG-QA', 'Utilisateurs du domaine'] as const

export type VpnType = 'ipsec-ikev2' | 'ssl' | 'pptp'
export const VPN_TYPES: { id: VpnType; label: string; port: number }[] = [
  { id: 'ipsec-ikev2', label: 'IPsec IKEv2', port: 500 },
  { id: 'ssl', label: 'VPN SSL / TLS', port: 443 },
  { id: 'pptp', label: 'PPTP', port: 1723 },
]

export interface VpnConfig {
  enabled: boolean
  type: VpnType
  /** Réseau attribué aux nomades (CIDR). */
  pool: string
  auth: 'locale' | 'annuaire'
  group: string
  mfa: boolean
}

export interface FwRule {
  id: number
  name: string
  src: string
  dst: string
  services: Service[]
  action: 'autoriser' | 'refuser'
  enabled: boolean
}

export interface FirewallState {
  hostname: string
  vpn: VpnConfig
  rules: FwRule[]
  /** Configuration appliquée (instantané) : une modification non appliquée n'a pas d'effet. */
  applied: string
}

export const snapshot = (f: Pick<FirewallState, 'vpn' | 'rules'>) => JSON.stringify({ vpn: f.vpn, rules: f.rules })
export const isApplied = (f: FirewallState) => f.applied === snapshot(f)

export function baseFirewall(): FirewallState {
  const f: FirewallState = {
    hostname: 'FW-01',
    vpn: { enabled: false, type: 'ipsec-ikev2', pool: '', auth: 'locale', group: '', mfa: false },
    rules: [
      { id: 1, name: 'Postes vers Internet (web)', src: 'LAN-BUREAUTIQUE', dst: 'INTERNET', services: ['HTTP', 'HTTPS', 'DNS'], action: 'autoriser', enabled: true },
      { id: 2, name: 'Postes vers serveurs', src: 'LAN-BUREAUTIQUE', dst: 'LAN-SERVEURS', services: ['HTTPS', 'SMB', 'DNS'], action: 'autoriser', enabled: true },
      { id: 3, name: 'Internet vers site TechShop', src: 'INTERNET', dst: 'DMZ-WEB', services: ['HTTPS'], action: 'autoriser', enabled: true },
      { id: 99, name: 'Tout refuser', src: ANY, dst: ANY, services: ['TOUS'], action: 'refuser', enabled: true },
    ],
    applied: '',
  }
  f.applied = snapshot(f)
  return f
}

// ---------------------------------------------------------------------------------------------
// Adresses

export function parseCidr(c: string): { net: number; mask: number; bits: number } | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(c.trim())
  if (!m) return null
  const o = m.slice(1, 5).map(Number)
  const bits = Number(m[5])
  if (o.some((x) => x > 255) || bits > 32) return null
  const ip = ((o[0]! << 24) | (o[1]! << 16) | (o[2]! << 8) | o[3]!) >>> 0
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  return { net: (ip & mask) >>> 0, mask, bits }
}

export function ipToInt(ip: string): number | null {
  const c = parseCidr(`${ip}/32`)
  return c ? c.net : null
}

export function contains(cidr: string, ip: string): boolean {
  const c = parseCidr(cidr)
  const i = ipToInt(ip)
  return !!c && i !== null && ((i & c.mask) >>> 0) === c.net
}

export function overlaps(a: string, b: string): boolean {
  const x = parseCidr(a)
  const y = parseCidr(b)
  if (!x || !y) return false
  const mask = x.bits < y.bits ? x.mask : y.mask
  return ((x.net & mask) >>> 0) === ((y.net & mask) >>> 0)
}

/** Réseaux internes avec lesquels le pool VPN ne doit pas se chevaucher. */
export const INTERNAL = OBJECTS.filter((o) => o.name !== 'INTERNET').map((o) => o.cidr)

/** Pool VPN valide : réseau privé, taille raisonnable, sans chevauchement interne. */
export function poolOk(pool: string): boolean {
  const c = parseCidr(pool)
  if (!c || c.bits < 16 || c.bits > 28) return false
  const priv = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'].some((p) => overlaps(p, pool) && parseCidr(p)!.bits <= c.bits)
  return priv && !INTERNAL.some((n) => overlaps(n, pool))
}

export function objectCidr(f: FirewallState, name: string): string | null {
  if (name === VPN_OBJECT) return parseCidr(f.vpn.pool) ? f.vpn.pool : null
  return OBJECTS.find((o) => o.name === name)?.cidr ?? null
}

function matchesAddr(f: FirewallState, obj: string, ip: string): boolean {
  if (obj === ANY) return true
  const c = objectCidr(f, obj)
  return !!c && contains(c, ip)
}

/**
 * Décision du pare-feu (configuration APPLIQUÉE) pour un flux : première règle active qui
 * correspond, sinon refus implicite. Un flux depuis le VPN suppose le VPN actif.
 */
export function decide(f: FirewallState, srcIp: string, dstIp: string, service: Service): 'autoriser' | 'refuser' {
  const live = JSON.parse(f.applied) as Pick<FirewallState, 'vpn' | 'rules'>
  const g: FirewallState = { ...f, ...live }
  for (const r of g.rules) {
    if (!r.enabled) continue
    if (!matchesAddr(g, r.src, srcIp) || !matchesAddr(g, r.dst, dstIp)) continue
    if (!r.services.includes('TOUS') && !r.services.includes(service)) continue
    return r.action
  }
  return 'refuser'
}

/** Une adresse de nomade (2ᵉ adresse du pool appliqué) ou null si le VPN n'est pas opérationnel. */
export function nomadIp(f: FirewallState): string | null {
  const live = JSON.parse(f.applied) as Pick<FirewallState, 'vpn'>
  const c = parseCidr(live.vpn.pool)
  if (!live.vpn.enabled || !c) return null
  const n = (c.net + 2) >>> 0
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

// ---------------------------------------------------------------------------------------------
// Contrôles d'une intervention

export type FirewallCheck =
  | { k: 'vpn-on' }
  | { k: 'vpn-secure' }
  | { k: 'pool' }
  | { k: 'group'; group: string }
  | { k: 'mfa' }
  /** Flux depuis un nomade VPN (ou depuis Internet) vers une adresse : autorisé ou non. */
  | { k: 'flow'; from: 'vpn' | 'internet'; to: string; service: Service; allow: boolean }
  | { k: 'applied' }

export function checkFirewall(f: FirewallState, c: FirewallCheck): boolean {
  const live = JSON.parse(f.applied) as Pick<FirewallState, 'vpn' | 'rules'>
  switch (c.k) {
    case 'vpn-on':
      return live.vpn.enabled
    case 'vpn-secure':
      return live.vpn.enabled && live.vpn.type !== 'pptp'
    case 'pool':
      return poolOk(live.vpn.pool)
    case 'group':
      return live.vpn.auth === 'annuaire' && live.vpn.group === c.group
    case 'mfa':
      return live.vpn.mfa
    case 'flow': {
      const src = c.from === 'internet' ? '203.0.113.50' : nomadIp(f)
      // Sans VPN opérationnel, un accès attendu est impossible ; un accès interdit l'est bien.
      if (!src || (c.from === 'vpn' && !poolOk(live.vpn.pool))) return !c.allow
      return (decide(f, src, c.to, c.service) === 'autoriser') === c.allow
    }
    case 'applied':
      return isApplied(f)
  }
}
