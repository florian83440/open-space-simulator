import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { IconName } from '@/data/icons'
import { personForRole } from '@/data/people'
import { getRole, type RoleId } from '@/data/roles'
import { concerns, zoneOf, ZONES, type TeamId, type ZoneId } from '@/data/teams'
import { canUseApp, osFor, type PcAppId, type PcOs } from '@/data/workstation'
import { ISLANDS } from '@/game/world/layout'

/** Appareil qui affiche le bureau du poste : le poste fixe ou le portable du joueur. */
export type Device = 'pc' | 'laptop'
export type SeatKindName = 'desk' | 'meeting' | 'sofa' | 'stool' | 'booth'

export interface Toast {
  id: number
  text: string
  icon: IconName
}

/** Rôles dont le badge ouvre la salle serveurs. */
export const SERVER_ACCESS: readonly RoleId[] = ['admin', 'cyber']
let toastSeq = 0

/**
 * État partagé entre la scène 3D (Babylon) et l'overlay (Vue).
 * La scène lit `uiOpen`/`roleId` et réagit à `pcOpen` (se lever quand le poste se ferme) ;
 * elle écrit zone, fps et l'invite d'interaction.
 */
export const useGameStore = defineStore('game', () => {
  const loaded = ref(false)
  const roleId = ref<RoleId>('dev')
  const role = computed(() => getRole(roleId.value))
  /** Équipe du joueur (sans effet pour les rôles du pôle transverse, qui servent les deux). */
  const teamId = ref<TeamId>('a')
  /** Zone de travail : l'espace de son équipe, ou le pôle transverse. */
  const zoneId = computed<ZoneId>(() => zoneOf(roleId.value, teamId.value))
  const team = computed(() => ZONES[zoneId.value])
  /** Ce qui touche l'équipe `t` concerne-t-il le joueur ? (`t` absent = toute l'entreprise) */
  const concernsMe = (t: TeamId | null | undefined) => concerns(roleId.value, teamId.value, t)
  /** Identité du joueur dans l'annuaire (dépend du rôle et de l'équipe). */
  const me = computed(() => personForRole(roleId.value, teamId.value))
  const points = ref(0)

  const zone = ref('Open space')
  const fps = ref(0)
  const prompt = ref({ label: '', can: false })

  /** Place où le joueur est assis (null debout). */
  const seat = ref<{ kind: SeatKindName; place: string; /** Îlot du poste fixe (réseau de l'open space). */ island?: number } | null>(null)
  const device = ref<Device>('pc')
  /** Système du poste ouvert : Linux pour l'Admin, le Support et la Cyber (sauf sur un poste d'équipe). */
  const pcOs = computed<PcOs>(() => {
    const i = device.value === 'pc' ? seat.value?.island : undefined
    return osFor(roleId.value, i === undefined ? undefined : ISLANDS[i]?.zone)
  })
  const phoneOpen = ref(false)
  /** Sac (inventaire complet) ouvert. */
  const inventoryOpen = ref(false)
  const toasts = ref<Toast[]>([])
  const hasServerAccess = computed(() => SERVER_ACCESS.includes(roleId.value))

  const pcOpen = ref(false)
  const pcApp = ref<PcAppId | null>(null)
  const chatOpen = ref(false)
  /** La souris est capturée par la vue 3D (pointer lock). */
  const pointerLocked = ref(false)
  /** Le joueur est connecté au daily (salle virtuelle plein écran). */
  const dailyOpen = ref(false)
  /** Équipement de la baie réseau ouvert (console du switch, interface du pare-feu). */
  const equipment = ref<'switch' | 'firewall' | null>(null)
  /** Intervention du support ouverte : au poste d'un utilisateur ou au stock informatique. */
  const fieldPanel = ref<'desk' | 'stock' | null>(null)
  /** Le support dépanne le réseau d'un poste (îlot visé) lors d'un incident réseau. */
  const deskDiag = ref<number | null>(null)
  /** Une UI capte les entrées : pas de déplacement, pas de raccourcis, pas de pointer lock. */
  const uiOpen = computed(() => pcOpen.value || chatOpen.value || phoneOpen.value || inventoryOpen.value || dailyOpen.value || !!equipment.value || !!fieldPanel.value || deskDiag.value !== null)

  function selectRole(id: RoleId) {
    roleId.value = id
    // Chaque rôle n'a que ses outils : on ferme une appli qui n'est plus autorisée.
    if (pcApp.value && !canUseApp(id, pcApp.value)) pcApp.value = null
  }
  function selectTeam(id: TeamId) {
    teamId.value = id
  }
  function addPoints(n: number) {
    points.value += n
  }
  function setPrompt(label: string, can: boolean) {
    if (prompt.value.label !== label || prompt.value.can !== can) prompt.value = { label, can }
  }
  function openPC() {
    device.value = 'pc'
    pcOpen.value = true
  }
  /** Ouvre le portable (seulement assis : réunion, canapé, cafétéria…). */
  function openLaptop() {
    device.value = 'laptop'
    pcOpen.value = true
  }
  function openPhone() {
    phoneOpen.value = true
  }
  function closePhone() {
    phoneOpen.value = false
  }
  function toggleInventory(open = !inventoryOpen.value) {
    inventoryOpen.value = open
  }
  /** Notification éphémère en haut à droite. */
  function toast(text: string, icon: IconName = 'info') {
    const id = ++toastSeq
    toasts.value.push({ id, text, icon })
    if (toasts.value.length > 4) toasts.value.shift()
    setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), 4500)
  }
  function closePC() {
    pcOpen.value = false
  }
  function openApp(id: PcAppId | null) {
    if (id && !canUseApp(roleId.value, id)) return
    pcApp.value = id
  }
  function openChat() {
    chatOpen.value = true
  }
  function closeChat() {
    chatOpen.value = false
  }

  return {
    loaded, roleId, role, teamId, zoneId, team, concernsMe, selectTeam, me, points, zone, fps, prompt, pcOpen, pcApp, chatOpen, pointerLocked, uiOpen, dailyOpen, equipment, fieldPanel, deskDiag,
    seat, device, pcOs, phoneOpen, inventoryOpen, toasts, hasServerAccess,
    selectRole, addPoints, setPrompt, openPC, openLaptop, closePC, openApp, openChat, closeChat, openPhone, closePhone, toggleInventory, toast,
  }
})
