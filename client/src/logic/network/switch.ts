// Switch d'accès de l'étage (pur, portable serveur) : VLAN, ports, brassage depuis le panneau de
// brassage, état des liens. Sert aux interventions physiques de l'Admin en salle serveurs.

export const PORT_COUNT = 24
/** Port montant vers le pare-feu (trunk), câblé en usine. */
export const UPLINK = 24

/** Étiquettes du panneau de brassage : PP-n ↔ prise murale. */
export const PATCH_LABELS: readonly string[] = [
  'B1-01', 'B1-02', 'B1-03', 'B1-04', 'B2-01', 'B2-02', 'B2-03', 'B2-04',
  'B3-01', 'B3-02', 'B3-03', 'B3-04', 'B4-01', 'B4-02', 'B4-03', 'B4-04',
  'IMP-01', 'IMP-02', 'SR1-01', 'SR2-01', 'ACC-01', 'WIFI-01', 'LIBRE', 'LIBRE',
]

export const outletPort = (outlet: string) => PATCH_LABELS.indexOf(outlet) + 1

export interface SwitchPort {
  mode: 'access' | 'trunk'
  vlan: number
  /** VLAN autorisés sur un trunk (vide = tous). */
  allowed: number[]
  shutdown: boolean
  description: string
}

export interface SwitchConfig {
  hostname: string
  vlans: Record<number, string>
  /** Index 0 = Gi0/1. */
  ports: SwitchPort[]
}

export interface SwitchState {
  running: SwitchConfig
  startup: SwitchConfig
  /** Brassage : port du panneau (1..24) → port du switch (1..24). */
  patch: Record<number, number>
  /** Équipements branchés aux prises murales (prise → nom), ce qui allume le lien. */
  devices: Record<string, string>
  /** Étiquettes du panneau de brassage de CE switch (par défaut celles du switch d'étage). */
  labels?: string[]
}

/** Étiquette de la prise reliée au port n (1..24) du panneau de brassage. */
export const outletLabel = (s: SwitchState, pp: number) => (s.labels ?? PATCH_LABELS)[pp - 1] ?? 'LIBRE'

export const port = (over: Partial<SwitchPort> = {}): SwitchPort => ({
  mode: 'access', vlan: 1, allowed: [], shutdown: false, description: '', ...over,
})

export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** Parc de départ : îlots 1 à 3 et imprimante 1 en service, VLAN serveurs / bureautique. */
export function baseSwitch(): SwitchState {
  const ports: SwitchPort[] = []
  for (let i = 1; i <= PORT_COUNT; i++) {
    if (i <= 12) ports.push(port({ vlan: 20, description: `POSTE ${PATCH_LABELS[i - 1]}` }))
    else if (i === 17) ports.push(port({ vlan: 20, description: 'IMPRIMANTE IMP-01' }))
    else if (i === UPLINK) ports.push(port({ mode: 'trunk', description: 'UPLINK FW-01' }))
    else ports.push(port({ shutdown: true }))
  }
  const running: SwitchConfig = { hostname: 'SW-ETAGE-01', vlans: { 1: 'default', 10: 'SERVEURS', 20: 'BUREAUTIQUE' }, ports }
  const patch: Record<number, number> = {}
  for (let i = 1; i <= 12; i++) patch[i] = i
  patch[17] = 17
  const devices: Record<string, string> = { 'IMP-01': 'Imprimante IMP-01' }
  for (let i = 0; i < 12; i++) devices[PATCH_LABELS[i]!] = `PC-${PATCH_LABELS[i]}`
  return { running, startup: clone(running), patch, devices }
}

/** Port du panneau brassé sur un port du switch. */
export function patchedFrom(s: SwitchState, swPort: number): number | null {
  for (const [pp, sw] of Object.entries(s.patch)) if (sw === swPort) return Number(pp)
  return null
}

export type LinkStatus = 'connected' | 'notconnect' | 'disabled'

/** État d'un port : désactivé (shutdown), connecté si un équipement est au bout du câble. */
export function linkStatus(s: SwitchState, n: number): LinkStatus {
  const p = s.running.ports[n - 1]!
  if (p.shutdown) return 'disabled'
  if (n === UPLINK) return 'connected'
  const pp = patchedFrom(s, n)
  return pp && s.devices[outletLabel(s, pp)] ? 'connected' : 'notconnect'
}

export const portName = (n: number) => `Gi0/${n}`

const sameConfig = (a: SwitchConfig, b: SwitchConfig) => JSON.stringify(a) === JSON.stringify(b)
export const isSaved = (s: SwitchState) => sameConfig(s.running, s.startup)

// ---------------------------------------------------------------------------------------------
// Contrôles d'une intervention (barème : jamais de correction affichée)

export type SwitchCheck =
  | { k: 'vlan'; id: number; name?: string }
  | { k: 'port'; port: number; vlan?: number; mode?: 'access' | 'trunk'; allowed?: number[]; status?: LinkStatus; desc?: string }
  | { k: 'patch'; outlet: string; port: number }
  | { k: 'saved' }
  /** Les ports non cités dans les contrôles n'ont pas été modifiés (ni brassage, ni config). */
  | { k: 'untouched' }

export function checkSwitch(s: SwitchState, initial: SwitchState, c: SwitchCheck, all: readonly SwitchCheck[]): boolean {
  const cfg = s.running
  switch (c.k) {
    case 'vlan':
      return cfg.vlans[c.id] !== undefined && (c.name === undefined || cfg.vlans[c.id]!.toUpperCase() === c.name.toUpperCase())
    case 'port': {
      const p = cfg.ports[c.port - 1]!
      if (c.mode && p.mode !== c.mode) return false
      if (c.vlan !== undefined && (p.mode !== 'access' || p.vlan !== c.vlan)) return false
      if (c.allowed && [...p.allowed].sort((a, b) => a - b).join() !== [...c.allowed].sort((a, b) => a - b).join()) return false
      if (c.status && linkStatus(s, c.port) !== c.status) return false
      if (c.desc && !p.description.toUpperCase().includes(c.desc.toUpperCase())) return false
      return true
    }
    case 'patch':
      return s.patch[outletPort(c.outlet)] === c.port
    case 'saved':
      return isSaved(s)
    case 'untouched': {
      const cited = new Set<number>()
      for (const x of all) {
        if (x.k === 'port') cited.add(x.port)
        if (x.k === 'patch') cited.add(x.port)
      }
      for (let n = 1; n <= PORT_COUNT; n++) {
        if (cited.has(n)) continue
        if (JSON.stringify(cfg.ports[n - 1]) !== JSON.stringify(initial.running.ports[n - 1])) return false
        if (patchedFrom(initial, n) !== patchedFrom(s, n)) return false
      }
      return true
    }
  }
}
