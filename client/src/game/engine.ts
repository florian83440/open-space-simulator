import { Engine, Scene, Vector3 } from '@/game/babylon'
import { watch } from 'vue'
import { useGameStore } from '@/stores/game'
import { KeyboardInput } from './input'
import { Interactions } from './interaction'
import { setCharacterColor, seatNPC } from './player/avatar'
import { ThirdPersonCamera } from './player/camera'
import { PlayerController } from './player/controller'
import { Builder } from './world/builder'
import { buildWorld } from './world'
import { zoneAt } from './world/zones'

const SPAWN = new Vector3(2, 0, 2)
const MAX_DT = 0.05

/**
 * Démarre le jeu 3D dans le canvas. Nécessite Pinia installée.
 * La scène communique avec l'overlay Vue uniquement via le store `game`.
 * Renvoie une fonction de nettoyage.
 */
export function startGame(canvas: HTMLCanvasElement): () => void {
  const store = useGameStore()
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true })
  const scene = new Scene(engine)
  const b = new Builder(scene)

  const { desks } = buildWorld(b)
  for (const d of desks) if (d.npc) seatNPC(b, d.chairX, d.chairZ, d.faceY, d.npc)

  const isUiOpen = () => store.uiOpen
  const player = new PlayerController(b, SPAWN.x, SPAWN.z, store.role.color)
  const camera = new ThirdPersonCamera(scene, canvas, isUiOpen, SPAWN)
  const interactions = new Interactions(desks, (d) => {
    player.sitAt(d)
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

  // Réactions à l'état Vue (synchrones, comme les appels directs du proto).
  const stops = [
    watch(() => store.uiOpen, (open) => {
      if (open) {
        input.reset()
        camera.releasePointer()
      }
    }, { flush: 'sync' }),
    watch(() => store.pcOpen, (open) => {
      if (!open) player.standUp()
    }, { flush: 'sync' }),
    watch(() => store.role.color, (c) => setCharacterColor(b, player.character, c), { immediate: true }),
  ]

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, MAX_DT)
    const uiOpen = store.uiOpen
    if (!uiOpen) camera.applyKeys(dt, input.cam)
    const moving = player.update(dt, input.move, camera, !uiOpen)
    camera.follow(dt, player.position, player.facingY, moving, input.cam)

    const { x, z } = player.position
    const zone = zoneAt(x, z)
    if (store.zone !== zone) store.zone = zone
    const p = interactions.update(x, z, uiOpen)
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
  if (import.meta.env.DEV) Object.assign(window, { __oss: { scene, player, camera, desks, store } })

  return () => {
    stops.forEach((s) => s())
    window.removeEventListener('resize', onResize)
    input.dispose()
    camera.dispose()
    engine.dispose()
  }
}
