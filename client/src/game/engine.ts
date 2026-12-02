import { Engine, Scene } from '@/game/babylon'
import { watch } from 'vue'
import { seededRng } from '@/logic/random'
import { useGameStore } from '@/stores/game'
import { KeyboardInput } from './input'
import { Interactions } from './interaction'
import { animateSeated, createCharacter, randomLook, sitCharacter } from './player/avatar'
import { FirstPersonCamera } from './player/camera'
import { PlayerController } from './player/controller'
import { Builder } from './world/builder'
import { buildWorld } from './world'
import { setupShadows } from './world/optimize'
import { zoneAt } from './world/zones'

const SPAWN = { x: 2, z: 2, yaw: Math.PI } // face aux postes de la 2ᵉ rangée
const MAX_DT = 0.05
/** Inclinaison du regard quand on s'assoit / se lève (vers l'écran / le bureau). */
const SIT_PITCH = 0.12
const STAND_PITCH = 0.35

/**
 * Démarre le jeu 3D (vue subjective) dans le canvas. Nécessite Pinia installée.
 * La scène communique avec l'overlay Vue uniquement via le store `game`.
 * Renvoie une fonction de nettoyage.
 */
export function startGame(canvas: HTMLCanvasElement): () => void {
  const store = useGameStore()
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true })
  const scene = new Scene(engine)
  scene.skipPointerMovePicking = true // pas de picking au survol : on vise via un rayon
  const b = new Builder(scene)

  const world = buildWorld(b)
  const { desks } = world

  // PNJ assis à leur poste, apparence variée mais reproductible
  const rng = seededRng(42)
  const npcs = desks
    .filter((d) => d.npc)
    .map((d, i) => {
      const c = createCharacter(b, randomLook(rng, d.npc!))
      sitCharacter(c, d.chairX, d.chairZ, d.faceY)
      return { c, seed: i * 1.7 }
    })
  setupShadows(scene, world.sun)

  const isUiOpen = () => store.uiOpen
  const player = new PlayerController(scene, SPAWN.x, SPAWN.z)
  const camera = new FirstPersonCamera(scene, canvas, isUiOpen, (locked) => (store.pointerLocked = locked))
  camera.lookAt(SPAWN.yaw, 0.05)
  const interactions = new Interactions(scene, desks, (d) => {
    player.sitAt(d)
    camera.lookAt(d.faceY, SIT_PITCH)
    store.openPC()
  })
  const input = new KeyboardInput({
    isUiOpen,
    onEscape: () => {
      if (store.pcOpen) store.closePC()
      else if (store.chatOpen) store.closeChat()
    },
    onInteract: () => interactions.trigger(),
    onChat: () => store.openChat(),
  })

  // Réactions à l'état Vue (synchrones).
  const stops = [
    watch(() => store.uiOpen, (open) => {
      if (open) {
        input.reset()
        camera.releasePointer()
      }
    }, { flush: 'sync' }),
    watch(() => store.pcOpen, (open) => {
      if (!open && player.seated) {
        player.standUp()
        camera.pitch = STAND_PITCH
      }
    }, { flush: 'sync' }),
  ]

  let time = 0
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, MAX_DT)
    time += dt
    const uiOpen = store.uiOpen
    if (!uiOpen) camera.applyKeys(dt, input.cam)
    const eye = player.update(dt, input.move, camera.forward(), camera.right(), !uiOpen)
    camera.place(eye)

    world.animate(time)
    for (const n of npcs) animateSeated(n.c, time, n.seed)

    const { x, z } = player.position
    const zone = zoneAt(x, z)
    if (store.zone !== zone) store.zone = zone
    const p = interactions.update(camera.camera, uiOpen)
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
  if (import.meta.env.DEV) Object.assign(window, { __oss: { scene, player, camera, desks, store, npcs } })

  return () => {
    stops.forEach((s) => s())
    window.removeEventListener('resize', onResize)
    input.dispose()
    camera.dispose()
    engine.dispose()
  }
}
