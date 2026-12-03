import { Engine, Scene } from '@/game/babylon'
import { watch } from 'vue'
import { roomStatus } from '@/logic/rooms'
import { seededRng } from '@/logic/random'
import { useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { KeyboardInput } from './input'
import { Interactions } from './interaction'
import { animateSeated, createCharacter, randomLook, sitCharacter, type Character } from './player/avatar'
import { FirstPersonCamera } from './player/camera'
import { PlayerController } from './player/controller'
import { LaptopProp } from './player/laptop'
import { Builder } from './world/builder'
import { buildWorld } from './world'
import { drawClock } from './world/decor'
import { SPAWN } from './world/layout'
import { drawBooking } from './world/meetingRooms'
import { setupShadows } from './world/optimize'
import type { Seat } from './world/seats'
import { zoneAt } from './world/zones'

const MAX_DT = 0.05
/** Inclinaison du regard quand on s'assoit / se lève (vers l'écran / le bureau). */
const SIT_PITCH = 0.12
const STAND_PITCH = 0.35

/** PNJ debout (pause café, devant le kanban) : position, orientation, couleur du haut. */
const STANDING_NPCS = [
  { x: 19.75, z: -9.75, rotY: Math.PI / 2, shirt: '#0c8599' },
  { x: 8.7, z: -2.6, rotY: Math.PI / 2, shirt: '#d6336c' },
  { x: 8.8, z: -1.6, rotY: Math.PI / 2 + 0.3, shirt: '#5c7080' },
]

/**
 * Démarre le jeu 3D (vue subjective) dans le canvas. Nécessite Pinia installée.
 * La scène communique avec l'overlay Vue uniquement via les stores.
 * Renvoie une fonction de nettoyage.
 */
export function startGame(canvas: HTMLCanvasElement): () => void {
  const store = useGameStore()
  const clock = useClockStore()
  const calendar = useCalendarStore()
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true })
  const scene = new Scene(engine)
  scene.skipPointerMovePicking = true // pas de picking au survol : on vise via un rayon
  const b = new Builder(scene)

  const world = buildWorld(b)
  const { seats } = world
  const desks = seats.filter((s) => s.kind === 'desk')

  // PNJ assis (postes, réunion) ou debout, apparence variée mais reproductible
  const rng = seededRng(42)
  const npcs: { c: Character; seed: number; seated: boolean }[] = []
  seats.forEach((s, i) => {
    if (!s.npc) return
    const c = createCharacter(b, randomLook(rng, s.npc))
    sitCharacter(c, s.chairX, s.chairZ, s.faceY, s.seatTop)
    npcs.push({ c, seed: i * 1.7, seated: true })
  })
  for (const [i, n] of STANDING_NPCS.entries()) {
    const c = createCharacter(b, randomLook(rng, n.shirt))
    c.root.position.set(n.x, 0, n.z)
    c.root.rotation.y = n.rotY
    c.joints.shoulderL.rotation.x = c.joints.shoulderR.rotation.x = -0.1
    npcs.push({ c, seed: 50 + i * 2.3, seated: false })
  }
  const laptop = new LaptopProp(b)
  setupShadows(scene, world.sun)

  const isUiOpen = () => store.uiOpen
  const player = new PlayerController(scene, SPAWN.x, SPAWN.z)
  const camera = new FirstPersonCamera(scene, canvas, isUiOpen, (locked) => (store.pointerLocked = locked))
  camera.lookAt(SPAWN.yaw, 0.05)

  const sit = (s: Seat) => {
    player.sitAt(s)
    camera.lookAt(s.faceY, SIT_PITCH)
    store.seat = { kind: s.kind, place: s.place }
    if (s.kind === 'desk') store.openPC()
  }
  const standUp = () => {
    if (!player.seated) return
    player.standUp()
    laptop.place(null)
    camera.pitch = STAND_PITCH
    store.seat = null
  }
  const interactions = new Interactions(scene, seats, sit, () => store.hasServerAccess)

  /** 1 : portable (assis seulement) ; 2 : téléphone (partout). */
  const useItem = (slot: number) => {
    if (slot === 2) {
      if (store.phoneOpen) store.closePhone()
      else if (!store.pcOpen && !store.chatOpen) store.openPhone()
      return
    }
    if (store.pcOpen) {
      if (store.device === 'laptop') store.closePC()
      return
    }
    if (store.uiOpen) return
    const s = player.seat
    if (!s) {
      store.toast('Assieds-toi d’abord pour ouvrir ton portable : salle de réunion, canapé, cafétéria, cabine…', 'laptop')
      return
    }
    if (s.kind === 'desk') store.openPC()
    else {
      laptop.place(s)
      store.openLaptop()
    }
  }

  const input = new KeyboardInput({
    isUiOpen,
    onEscape: () => {
      if (store.phoneOpen) store.closePhone()
      else if (store.pcOpen) store.closePC()
      else if (store.chatOpen) store.closeChat()
    },
    onInteract: () => {
      if (player.seated) standUp()
      else interactions.trigger()
    },
    onChat: () => store.openChat(),
    onItem: useItem,
    onMove: standUp,
  })

  // Écrans de réservation des salles et horloge murale, à l'heure du jeu.
  const refreshRooms = () => {
    for (const p of world.roomPanels) {
      const label = p.room.replace('Salle de réunion', 'Salle')
      p.sign.redraw(drawBooking(label, roomStatus(calendar.events, p.room, clock.day, clock.minutes)))
    }
  }

  // Réactions à l'état Vue (synchrones).
  const stops = [
    watch(() => store.uiOpen, (open) => {
      if (open) {
        input.reset()
        camera.releasePointer()
      }
    }, { flush: 'sync' }),
    // Quitter le poste fixe = se lever ; refermer le portable = rester assis.
    watch(() => store.pcOpen, (open) => {
      if (!open && store.device === 'pc' && player.seated) standUp()
    }, { flush: 'sync' }),
    watch(() => clock.minutes, (m) => {
      world.clock.redraw(drawClock(m))
      refreshRooms()
    }, { immediate: true }),
    watch(() => calendar.events, refreshRooms, { deep: true }),
  ]
  // Le hook UI peut aussi demander au joueur de se lever (bouton du HUD).
  const standRequest = watch(() => store.seat, (s) => {
    if (!s && player.seated) standUp()
  }, { flush: 'sync' })
  stops.push(standRequest)

  let time = 0
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, MAX_DT)
    time += dt
    const uiOpen = store.uiOpen
    if (!uiOpen) camera.applyKeys(dt, input.cam)
    const eye = player.update(dt, input.move, camera.forward(), camera.right(), !uiOpen)
    camera.place(eye)

    world.server.animate(time)
    const { x, z } = player.position
    world.server.updateDoor(dt, x, z, store.hasServerAccess)
    for (const n of npcs) {
      if (n.seated) animateSeated(n.c, time, n.seed)
      else n.c.joints.neck.rotation.y = Math.sin(time * 0.3 + n.seed) * 0.3
    }

    const zone = zoneAt(x, z)
    if (store.zone !== zone) store.zone = zone
    const p = player.seated ? { label: '', can: false } : interactions.update(camera.camera, uiOpen)
    store.setPrompt(p.label, p.can)
  })

  let frames = 0
  let acc = 0
  engine.runRenderLoop(() => {
    scene.render()
    acc += engine.getDeltaTime()
    frames++
    if (acc > 500) {
      store.fps = Math.round((1000 * frames) / acc)
      frames = 0
      acc = 0
    }
  })

  const onResize = () => engine.resize()
  window.addEventListener('resize', onResize)
  scene.executeWhenReady(() => setTimeout(() => (store.loaded = true), 200))

  // Accès console en dev uniquement (retiré du build de prod).
  if (import.meta.env.DEV) Object.assign(window, { __oss: { scene, player, camera, desks, seats, store, npcs } })

  return () => {
    stops.forEach((s) => s())
    window.removeEventListener('resize', onResize)
    input.dispose()
    camera.dispose()
    engine.dispose()
  }
}
