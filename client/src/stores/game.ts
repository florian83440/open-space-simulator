import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getRole, type RoleId } from '@/data/roles'
import { canUseApp, type PcAppId } from '@/data/workstation'

/**
 * État partagé entre la scène 3D (Babylon) et l'overlay (Vue).
 * La scène lit `uiOpen`/`roleId` et réagit à `pcOpen` (se lever quand le poste se ferme) ;
 * elle écrit zone, fps et l'invite d'interaction.
 */
export const useGameStore = defineStore('game', () => {
  const loaded = ref(false)
  const roleId = ref<RoleId>('dev')
  const role = computed(() => getRole(roleId.value))
  const points = ref(0)

  const zone = ref('Open space')
  const fps = ref(0)
  const prompt = ref({ label: '', can: false })

  const pcOpen = ref(false)
  const pcApp = ref<PcAppId | null>(null)
  const chatOpen = ref(false)
  /** La souris est capturée par la vue 3D (pointer lock). */
  const pointerLocked = ref(false)
  /** Une UI capte les entrées : pas de déplacement, pas de raccourcis, pas de pointer lock. */
  const uiOpen = computed(() => pcOpen.value || chatOpen.value)

  function selectRole(id: RoleId) {
    roleId.value = id
    // Chaque rôle n'a que ses outils : on ferme une appli qui n'est plus autorisée.
    if (pcApp.value && !canUseApp(id, pcApp.value)) pcApp.value = null
  }
  function addPoints(n: number) {
    points.value += n
  }
  function setPrompt(label: string, can: boolean) {
    if (prompt.value.label !== label || prompt.value.can !== can) prompt.value = { label, can }
  }
  function openPC() {
    pcOpen.value = true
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
    loaded, roleId, role, points, zone, fps, prompt, pcOpen, pcApp, chatOpen, pointerLocked, uiOpen,
    selectRole, addPoints, setPrompt, openPC, closePC, openApp, openChat, closeChat,
  }
})
