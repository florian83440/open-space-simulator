// Réseau de production de l'open space (logique pure, portable serveur).
// Le switch SW-OPEN-01 alimente les six îlots (un switch d'îlot non administrable sous chaque îlot,
// relié à un port d'accès) et la borne Wi-Fi (trunk). Un VLAN par zone ; le pare-feu FW-01 (au bout
// de l'uplink en trunk) fait le DHCP et le routage de chaque VLAN de zone.
// Ce que vit un poste se DÉDUIT de la configuration réelle du switch : rien n'est scripté à part.

import { ISLANDS } from '@/game/world/layout'
import { ZONES, type ZoneId } from '@/data/teams'
import { clone, port, UPLINK, type SwitchPort, type SwitchState } from './switch'

export const FLOOR_SWITCH = 'SW-OPEN-01'
/** Port de la borne Wi-Fi de l'open space (trunk des VLAN de zone). */
export const WIFI_PORT = 23
export const ISLAND_COUNT = ISLANDS.length
/** VLAN de chaque zone (DHCP sur le pare-feu). */
export const ZONE_VLAN: Record<ZoneId, number> = { a: 21, b: 22, transverse: 23 }
const VLAN_ZONE: Record<number, ZoneId> = { 21: 'a', 22: 'b', 23: 'transverse' }
export const VLAN_NAME: Record<number, string> = { 1: 'default', 10: 'SERVEURS', 21: 'COURRIER-SUD', 22: 'VOL-DE-NUIT', 23: 'AEROPOSTALE' }

export const islandZone = (i: number): ZoneId => ISLANDS[i]!.zone
/** « Îlot 2 · Vol de Nuit » (numérotation affichée à partir de 1). */
export const islandName = (i: number) => `Îlot ${i + 1} · ${ZONES[islandZone(i)].court}`
const islandLabel = (i: number) => `ILOT-${i + 1}`
/** Îlots d'une zone. */
export const islandsOf = (z: ZoneId) => ISLANDS.map((_, i) => i).filter((i) => islandZone(i) === z)

/** Configuration de référence (tout fonctionne). */
export function floorSwitch(): SwitchState {
  const ports: SwitchPort[] = []
  for (let n = 1; n <= 24; n++) {
    const i = n - 1
    if (i < ISLAND_COUNT) ports.push(port({ vlan: ZONE_VLAN[islandZone(i)], description: `${islandLabel(i)} ${ZONES[islandZone(i)].court.toUpperCase()}` }))
    else if (n === WIFI_PORT) ports.push(port({ mode: 'trunk', allowed: [21, 22, 23], description: 'BORNE WIFI-OPEN' }))
    else if (n === UPLINK) ports.push(port({ mode: 'trunk', allowed: [10, 21, 22, 23], description: 'UPLINK FW-01' }))
    else ports.push(port({ shutdown: true }))
  }
  const labels = Array.from({ length: 24 }, (_, k) => (k < ISLAND_COUNT ? islandLabel(k) : k + 1 === WIFI_PORT ? 'WIFI-OPEN' : 'LIBRE'))
  const patch: Record<number, number> = { [WIFI_PORT]: WIFI_PORT }
  const devices: Record<string, string> = { 'WIFI-OPEN': 'Borne Wi-Fi de l’open space' }
  for (let i = 0; i < ISLAND_COUNT; i++) {
    patch[i + 1] = i + 1
    devices[islandLabel(i)] = `Switch de l’îlot ${i + 1} (6 postes)`
  }
  const running = { hostname: FLOOR_SWITCH, vlans: { ...VLAN_NAME }, ports }
  return { running, startup: clone(running), patch, devices, labels }
}

// ── Ce que vit un poste ───────────────────────────────────────────────────────────────────

/**
 * ok       : adresse dans le bon réseau, tout répond ;
 * cable    : pas de lien (« câble réseau débranché ») ;
 * apipa    : lien présent mais aucune réponse DHCP → adresse 169.254.x.x ;
 * wrongnet : adresse obtenue, mais dans le réseau d'une autre équipe (les serveurs refusent).
 */
export type Symptom = 'ok' | 'cable' | 'apipa' | 'wrongnet'

export interface NetStatus {
  symptom: Symptom
  /** Adresse IPv4 du poste (null si pas de lien). */
  ip: string | null
  mask: string | null
  gateway: string | null
}

const subnet = (vlan: number) => `10.${vlan}.0`

/** Le VLAN existe et remonte jusqu'au pare-feu (uplink actif, en trunk, VLAN autorisé). */
export function reachesFirewall(s: SwitchState, vlan: number): boolean {
  const up = s.running.ports[UPLINK - 1]!
  return s.running.vlans[vlan] !== undefined && !up.shutdown && up.mode === 'trunk' && (!up.allowed.length || up.allowed.includes(vlan))
}

function statusIn(vlan: number | null, expected: ZoneId, host: number, s: SwitchState): NetStatus {
  const apipa: NetStatus = { symptom: 'apipa', ip: `169.254.${(host * 37) % 250}.${(host * 11) % 250 + 2}`, mask: '255.255.0.0', gateway: null }
  // Pas de DHCP hors des VLAN de zone (VLAN 1, serveurs…), ni si le VLAN n'arrive pas au pare-feu.
  if (vlan === null || !VLAN_ZONE[vlan] || !reachesFirewall(s, vlan)) return apipa
  const net = { ip: `${subnet(vlan)}.${host}`, mask: '255.255.255.0', gateway: `${subnet(vlan)}.1` }
  return { symptom: VLAN_ZONE[vlan] === expected ? 'ok' : 'wrongnet', ...net }
}

/** Réseau d'un poste fixe de l'îlot `i` (place `seat` 0..5 dans l'îlot). */
export function islandStatus(s: SwitchState, i: number, seat = 0): NetStatus {
  const host = 10 + i * 10 + seat
  const swPort = s.patch[i + 1]
  const p = swPort ? s.running.ports[swPort - 1] : undefined
  if (!p || p.shutdown) return { symptom: 'cable', ip: null, mask: null, gateway: null }
  // Un port en trunk n'envoie que du trafic étiqueté : le switch d'îlot ne reçoit que le VLAN natif (1).
  return statusIn(p.mode === 'access' ? p.vlan : null, islandZone(i), host, s)
}

/** Réseau d'un portable en Wi-Fi : le profil de l'utilisateur le place dans le VLAN de sa zone. */
export function wifiStatus(s: SwitchState, zone: ZoneId): NetStatus {
  const host = 200 + Object.keys(ZONE_VLAN).indexOf(zone)
  const swPort = s.patch[WIFI_PORT]
  const p = swPort ? s.running.ports[swPort - 1] : undefined
  if (!p || p.shutdown) return { symptom: 'apipa', ip: null, mask: null, gateway: null }
  const vlan = ZONE_VLAN[zone]
  const carried = p.mode === 'trunk' ? !p.allowed.length || p.allowed.includes(vlan) : p.vlan === vlan
  return statusIn(carried ? vlan : null, zone, host, s)
}

/** Tout l'open space fonctionne (îlots et Wi-Fi de chaque zone). */
export function allRestored(s: SwitchState): boolean {
  return ISLANDS.every((_, i) => islandStatus(s, i).symptom === 'ok') && (Object.keys(ZONE_VLAN) as ZoneId[]).every((z) => wifiStatus(s, z).symptom === 'ok')
}

/** Îlots en panne. */
export const brokenIslands = (s: SwitchState) => ISLANDS.map((_, i) => i).filter((i) => islandStatus(s, i).symptom !== 'ok')
