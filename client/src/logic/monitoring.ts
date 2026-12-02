// Supervision simulée du SI (type Zabbix / Centreon). Logique pure et déterministe : les mesures
// sont une fonction du temps et d'une graine, donc identiques pour tous les joueurs (serveur V4).

export type HostState = 'ok' | 'warning' | 'critical'

export interface Host {
  id: string
  label: string
  ip: string
  /** Niveaux de base (%) autour desquels les mesures varient. */
  cpu: number
  ram: number
  disk: number
}

export const HOSTS: readonly Host[] = [
  { id: 'SRV-WEB-01', label: 'Serveur web (Nginx)', ip: '10.0.1.10', cpu: 38, ram: 52, disk: 41 },
  { id: 'SRV-DB-01', label: 'Base de données (MariaDB)', ip: '10.0.1.20', cpu: 55, ram: 71, disk: 87 },
  { id: 'SRV-AD-01', label: 'Annuaire (Active Directory)', ip: '10.0.1.5', cpu: 12, ram: 44, disk: 35 },
  { id: 'SRV-FILE-01', label: 'Serveur de fichiers', ip: '10.0.1.30', cpu: 9, ram: 30, disk: 68 },
  { id: 'FW-01', label: 'Pare-feu', ip: '10.0.0.1', cpu: 22, ram: 35, disk: 20 },
  { id: 'SW-CORE-01', label: 'Commutateur cœur de réseau', ip: '10.0.0.2', cpu: 7, ram: 18, disk: 5 },
]

/** Hachage entier → [0, 1[ (déterministe). */
export function hash01(n: number): number {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b)
  x ^= x >>> 13
  x = Math.imul(x, 0xc2b2ae35)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

/** Bruit lissé à 1 dimension (interpolation cosinus entre valeurs hachées). */
export function smoothNoise(seed: number, x: number): number {
  const i = Math.floor(x)
  const f = x - i
  const a = hash01(seed * 7919 + i)
  const b = hash01(seed * 7919 + i + 1)
  const t = (1 - Math.cos(f * Math.PI)) / 2
  return a + (b - a) * t
}

const clamp = (v: number) => Math.max(0, Math.min(100, v))

export interface Metrics {
  cpu: number
  ram: number
  disk: number
}

/** Mesures d'un hôte à l'instant t (secondes de jeu). */
export function metricsAt(host: Host, t: number, seed = 1): Metrics {
  const s = seed * 31 + host.id.length * 101 + host.ip.length
  const cpu = clamp(host.cpu + (smoothNoise(s, t / 20) - 0.5) * 40 + (smoothNoise(s + 1, t / 3) - 0.5) * 10)
  const ram = clamp(host.ram + (smoothNoise(s + 2, t / 60) - 0.5) * 12)
  const disk = clamp(host.disk + t / 3600) // le disque se remplit lentement
  return { cpu: Math.round(cpu), ram: Math.round(ram), disk: Math.round(disk * 10) / 10 }
}

export function hostState(m: Metrics): HostState {
  if (m.disk >= 90 || m.cpu >= 92) return 'critical'
  if (m.disk >= 85 || m.cpu >= 78 || m.ram >= 90) return 'warning'
  return 'ok'
}

/** Historique CPU : n points espacés de `step` secondes jusqu'à t. */
export function cpuHistory(host: Host, t: number, n = 40, step = 5, seed = 1): number[] {
  return Array.from({ length: n }, (_, k) => metricsAt(host, t - (n - 1 - k) * step, seed).cpu)
}

export interface Problem {
  host: string
  severity: Exclude<HostState, 'ok'>
  text: string
}

export function problemsAt(t: number, seed = 1): Problem[] {
  const out: Problem[] = []
  for (const h of HOSTS) {
    const m = metricsAt(h, t, seed)
    if (m.disk >= 85) out.push({ host: h.id, severity: m.disk >= 90 ? 'critical' : 'warning', text: `Espace disque ${m.disk} %` })
    if (m.cpu >= 78) out.push({ host: h.id, severity: m.cpu >= 92 ? 'critical' : 'warning', text: `Charge CPU ${m.cpu} %` })
    if (m.ram >= 90) out.push({ host: h.id, severity: 'warning', text: `Mémoire ${m.ram} %` })
  }
  return out
}
