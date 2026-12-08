import { Engine, Scene } from '@/game/babylon'
import { computed, watch } from 'vue'
import { roomStatus } from '@/logic/rooms'
import { useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useAdStore } from '@/stores/ad'
import { useEnvConfigStore } from '@/stores/envconfig'
import { useNetworkStore } from '@/stores/network'
import { useFieldworkStore } from '@/stores/fieldwork'
import { linkStatus } from '@/logic/network/switch'
import { useInventoryStore } from '@/stores/inventory'
import { useVitalsStore } from '@/stores/vitals'
import { useSettingsStore } from '@/stores/settings'
import { useAudioStore } from '@/stores/audio'
import { useColleaguesStore } from '@/stores/colleagues'
import { sfx } from '@/audio/sfx'
import { Ambience, mixFor } from '@/audio/ambience'
import { whenAudio } from '@/audio/context'
import { seededRng } from '@/logic/random'
import { between, FIRST_VISIT, VISIT_EVERY, type Situation } from '@/logic/visits'
import { useJiraStore } from '@/stores/jira'
import { usePipelinesStore } from '@/stores/pipelines'
import { useProjectStore } from '@/stores/project'
import { kanbanColumns, wallScreen, type WallScreen } from '@/logic/wallboard'
import { KeyboardInput } from './input'
import { Interactions } from './interaction'
import { NpcCrowd } from './npcs'
import { RemotePlayers } from './remotePlayers'
import { net, peers, sendPose } from '@/net/client'
import type { Pose } from '@/net/protocol'
import { ManagerNpc, MANAGER_SPOTS } from './manager'
import { useWelcomeStore } from '@/stores/welcome'
import { MANAGER_LINES } from '@/logic/welcome'
import { FirstPersonCamera } from './player/camera'
import { PlayerController } from './player/controller'
import { LaptopProp } from './player/laptop'
import { Builder } from './world/builder'
import { buildWorld } from './world'
import { drawClock } from './world/decor'
import { inRect, ONBOARDING, ONBOARDING_SPAWN, SPAWN } from './world/layout'
import { drawOnboardingBoard } from './world/onboarding'
import { drawBooking } from './world/meetingRooms'
import { drawKanban, drawWallScreen } from './world/wallboard'
import { screenGather } from './world/layout'
import { TEAM_IDS, type TeamId } from '@/data/teams'
import { releaseCpuGeometry, setupShadows } from './world/optimize'
import type { Seat } from './world/seats'
import { zoneAt } from './world/zones'

const MAX_DT = 0.05
/** Inclinaison du regard quand on s'assoit / se lève (vers l'écran / le bureau). */
const SIT_PITCH = 0.12
const STAND_PITCH = 0.35

/**
 * Démarre le jeu 3D (vue subjective) dans le canvas. Nécessite Pinia installée.
 * La scène communique avec l'overlay Vue uniquement via les stores.
 * Renvoie une fonction de nettoyage.
 */
export function startGame(canvas: HTMLCanvasElement): () => void {
  const store = useGameStore()
  const clock = useClockStore()
  const calendar = useCalendarStore()
  const inventory = useInventoryStore()
  const vitals = useVitalsStore()
  const settings = useSettingsStore()
  // doNotHandleContextLost : Babylon ne garde pas de copie des textures et de la géométrie pour
  // reconstruire la scène si la carte graphique perd le contexte (rare) : moins de RAM, recharger la page.
  const engine = new Engine(canvas, true, { stencil: true, doNotHandleContextLost: true })
  const scene = new Scene(engine)
  scene.skipPointerMovePicking = true // pas de picking au survol : on vise via un rayon
  const b = new Builder(scene)

  const world = buildWorld(b)
  const { seats } = world
  const desks = seats.filter((s) => s.kind === 'desk')

  // PNJ : assis à leur poste, ils se lèvent de temps en temps (café, imprimante, collègue…)
  const crowd = new NpcCrowd(b, seats)
  const laptop = new LaptopProp(b)
  // Claire, la directrice des projets, reçoit le joueur dans la salle d'intégration.
  const manager = new ManagerNpc(b)
  const welcome = useWelcomeStore()
  let managerTalks = 0
  setupShadows(scene, world.sun)
  releaseCpuGeometry(scene.meshes)

  const isUiOpen = () => store.uiOpen
  // Premier jour : chacun commence seul dans la salle d'intégration, puis rejoint l'open space.
  const start = welcome.active ? ONBOARDING_SPAWN : SPAWN
  const player = new PlayerController(scene, start.x, start.z)
  const camera = new FirstPersonCamera(scene, canvas, isUiOpen, (locked) => (store.pointerLocked = locked), () => ({ factor: settings.mouseFactor(), invertY: settings.invertY }))
  camera.lookAt(start.yaw, 0.05)

  const sit = (s: Seat) => {
    player.sitAt(s)
    camera.lookAt(s.faceY, SIT_PITCH)
    store.seat = { kind: s.kind, place: s.place, island: s.island }
    welcome.seat()
    if (s.kind === 'desk') store.openPC()
    else if (s.kind === 'stool' && inventory.refill('coffee')) store.toast('Tu remplis ta réserve de cafés (3)', 'coffee')
  }
  const standUp = () => {
    if (!player.seated) return
    const s = player.seat
    player.standUp()
    laptop.place(null)
    if (s === world.onboarding.seat) welcome.leave()
    camera.pitch = STAND_PITCH
    store.seat = null
  }
  /**
   * Fin de l'intégration : on quitte la salle et on s'installe à une place libre de son espace
   * (choisie d'après le rôle, pour que deux joueurs n'arrivent pas sur la même), poste ouvert.
   * Claire retourne à l'accueil ; la salle n'est plus dessinée.
   */
  const joinOpenSpace = () => {
    if (!inRect(ONBOARDING, player.position.x, player.position.z)) return
    if (store.pcOpen) store.closePC()
    standUp()
    world.onboarding.setEnabled(false)
    manager.placeAt(MANAGER_SPOTS.hall, Math.PI / 2)
    const free = seats.filter((s) => s.kind === 'desk' && s.zone === store.zoneId && !s.occupied)
    const desk = free.length ? free[[...store.roleId].reduce((h, c) => h + c.charCodeAt(0), 0) % free.length]! : null
    if (!desk) {
      player.teleport(SPAWN.x, SPAWN.z)
      camera.lookAt(SPAWN.yaw, 0.05)
      store.toast('Toutes les places de ton espace sont prises : trouve-toi une place libre.', 'info')
      return
    }
    sit(desk)
    store.toast(`Te voilà à ta place : ${desk.place}`, 'info')
  }
  const network = useNetworkStore()
  // Missions d'annuaire : le ticket arrive dans GLPI dès qu'on prend le rôle Admin ou Support.
  useAdStore()
  // Demandes d'environnement : la première arrive dès qu'on prend le rôle DevOps.
  useEnvConfigStore()
  const colleagues = useColleaguesStore()
  const fieldwork = useFieldworkStore()
  const interactions = new Interactions(scene, seats, sit, () => store.hasServerAccess, (d) => network.open(d), (id) => {
    // Le technicien support en intervention : G sur l'utilisateur ouvre son poste.
    if (id !== 'claire') return void (fieldwork.openDesk(id) || colleagues.talk(id, situation()))
    if (welcome.active) {
      if (!welcome.waiting) welcome.next()
    } else colleagues.say('claire', MANAGER_LINES[managerTalks++ % MANAGER_LINES.length]!)
  })
  // Face avant de la baie réseau : brassage, LED des ports, VPN.
  watch(
    () => [network.sw, network.fw.applied],
    () => world.rack.redraw({ patch: { ...network.sw.patch }, ports: network.sw.running.ports.map((_, i) => linkStatus(network.sw, i + 1)), vpn: JSON.parse(network.fw.applied).vpn.enabled }),
    { deep: true, immediate: true },
  )

  /** Téléphone (T ou sa touche de la barre rapide) : partout, sauf devant un écran ou dans le chat. */
  const togglePhone = () => {
    if (store.phoneOpen) store.closePhone()
    else if (!store.pcOpen && !store.chatOpen) store.openPhone()
  }
  /** Sac (I) : pas devant un écran ni dans le chat. */
  const toggleBag = () => {
    if (!store.pcOpen && !store.chatOpen) store.toggleInventory()
  }
  /** Portable : assis seulement (au poste fixe, ouvre le poste). */
  const toggleLaptop = () => {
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
  /** Touches 1 à 6 : choisir l'emplacement de la barre rapide et utiliser son objet. */
  const useItem = (slot: number) => {
    const id = store.pcOpen ? inventory.itemAt(slot - 1) : inventory.select(slot - 1)
    if (id === 'laptop') toggleLaptop()
    else if (id === 'phone') togglePhone()
    else if (store.pcOpen || store.chatOpen) return
    else if (id === 'badge') {
      const zones = ['open space', 'salles de réunion']
      if (store.hasServerAccess) zones.push('salle serveurs')
      if (fieldwork.canStock) zones.push('stock informatique')
      store.toast(`Badge : ${zones.slice(0, -1).join(', ')} et ${zones.at(-1)}`, 'badge')
    }
    else if (id === 'coffee') {
      if (inventory.consume('coffee')) {
        vitals.coffee()
        store.toast('Un café : +25 énergie', 'coffee')
      } else store.toast('Plus de café : assieds-toi à la cafétéria pour en reprendre', 'coffee')
    }
  }

  const input = new KeyboardInput({
    isUiOpen,
    onEscape: () => {
      if (colleagues.visit) return // la question d'un collègue ne se passe pas
      if (store.phoneOpen || store.inventoryOpen) {
        store.closePhone()
        store.toggleInventory(false)
      } else if (store.chatOpen) store.closeChat()
      else if (store.pcOpen) store.closePC()
    },
    onBag: toggleBag,
    onPhone: togglePhone,
    onMute: () => {
      const audio = useAudioStore()
      audio.toggleMute()
      const m = settings.label('mute')
      store.toast(audio.muted ? `Son coupé (${m} pour le remettre)` : `Son activé (${m} pour le couper)`, 'info')
    },
    onInteract: () => {
      if (player.seated) standUp()
      // Pendant l'intégration, G fait avancer le dialogue (quand Claire attend, il sert à s'asseoir).
      else if (welcome.active && !welcome.waiting) welcome.next()
      else interactions.trigger()
    },
    onChat: () => {
      // Pas par-dessus un dialogue qui capte déjà le clavier (question d'un collègue, daily, équipement…).
      if (colleagues.visit || store.dailyOpen || store.phoneOpen || store.inventoryOpen || store.equipment || store.fieldPanel || store.deskDiag !== null) return
      store.openChat()
    },
    onItem: useItem,
    onMove: standUp,
    bindings: () => settings.keys,
    learn: (code, key) => settings.learn(code, key),
  })

  // Écrans de réservation des salles et horloge murale, à l'heure du jeu.
  const refreshRooms = () => {
    for (const p of world.roomPanels) {
      const label = p.room.replace('Salle de réunion', 'Salle')
      p.sign.redraw(drawBooking(label, roomStatus(calendar.events, p.room, clock.day, clock.minutes)))
    }
  }

  // Management visuel : le kanban de chaque équipe recopie son sprint Jira, son écran mural l'état
  // de ses lots (le pipeline et la production sont communs : un seul dépôt, un seul DevOps).
  const jira = useJiraStore()
  const project = useProjectStore()
  const pipes = usePipelinesStore()
  const screens = computed(() => {
    const last = pipes.pipelines[0]
    const pipeline = last ? { id: last.id, status: pipes.status(last), hash: last.commit.hash } : null
    const prod = pipes.current('production')?.hash ?? null
    return Object.fromEntries(
      TEAM_IDS.map((t) => [t, wallScreen(project.lotsOf(t), project.stages, pipeline, prod, project.teamRevenue[t], project.incomeOf(t))]),
    ) as Record<TeamId, WallScreen>
  })
  /** Ce que voit le joueur : l'écran de son équipe ; au pôle transverse, le plus alarmant des deux. */
  const ALERT_RANK = { none: 0, pipeline: 1, incident: 2 } as const
  const screenData = computed(() =>
    TEAM_IDS.filter((t) => store.concernsMe(t))
      .map((t) => screens.value[t])
      .reduce((a, b) => (ALERT_RANK[b.alert] > ALERT_RANK[a.alert] ? b : a)),
  )
  // Ce dont parlent les collègues : incident, pipeline rouge, livraison récente (3 min).
  let lastDelivery = -Infinity
  const situation = (): Situation => {
    const a = screenData.value.alert
    if (a !== 'none') return a
    return performance.now() - lastDelivery < 180_000 ? 'livraison' : null
  }

  // Visites au poste : quand le joueur travaille à son poste fixe, un collègue vient de temps en
  // temps lui poser une question de son métier (à graine, temps réel passé au poste).
  const VISIT_SPOT = 'visite-joueur'
  const visitRng = seededRng(808)
  let visitIn = between(visitRng, FIRST_VISIT)
  let visitor: number | null = null
  const atDesk = () => store.pcOpen && store.device === 'pc' && player.seat?.kind === 'desk' && !store.dailyOpen
  const updateVisits = (dt: number) => {
    if (visitor === null) {
      if (!atDesk() || colleagues.visit || welcome.active) return
      visitIn -= dt
      if (visitIn > 0) return
      const s = player.seat!
      const sent = crowd.sim.gather([{ id: VISIT_SPOT, activity: 'collegue', pos: [s.ix, s.iz], yaw: s.faceY, dwell: [3600, 3600], weight: 0 }])
      visitIn = between(visitRng, VISIT_EVERY)
      if (sent) visitor = crowd.sim.agents.findIndex((a) => a.spot?.id === VISIT_SPOT)
      return
    }
    const a = crowd.sim.agents[visitor]!
    if (!colleagues.visit) {
      // Parti du poste avant son arrivée : il fait demi-tour.
      if (!atDesk()) {
        crowd.sim.release(VISIT_SPOT)
        visitor = null
      } else if (a.state === 'sur-place') {
        const id = crowd.colleagueOf(visitor)
        if (id && colleagues.startVisit(id)) sfx('question')
        else {
          crowd.sim.release(VISIT_SPOT)
          visitor = null
        }
      }
    }
  }
  // Question répondue et fermée : le collègue repart.
  const visitEnd = watch(() => colleagues.visit, (v) => {
    if (!v && visitor !== null) {
      crowd.sim.release(VISIT_SPOT)
      visitor = null
    }
  })

  // Ambiance sonore : suit la zone, baisse devant un écran ou en réunion virtuelle.
  let ambience: Ambience | null = null
  let disposed = false
  const ambienceMix = () => mixFor(store.zone, store.pcOpen || store.dailyOpen)
  whenAudio((bus) => {
    if (disposed) return
    ambience = new Ambience(bus)
    ambience.setMix(ambienceMix())
  })

  let blink = false
  let blinkAcc = 0
  // Tant que le projet n'est pas découpé par équipe, les deux équipes affichent le même état.
  const drawScreen = () => {
    for (const t of TEAM_IDS) world.boards[t].screen.redraw(drawWallScreen(screens.value[t], blink, t))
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
    ...TEAM_IDS.map((t) =>
      watch(() => JSON.stringify(kanbanColumns(jira.issues, 8, t)), (cols) => world.boards[t].kanban.redraw(drawKanban(JSON.parse(cols))), { immediate: true }),
    ),
    watch(() => JSON.stringify(screens.value), drawScreen, { immediate: true }),
    // Nouvel incident en production : des collègues se lèvent et viennent voir l'écran de l'équipe.
    ...TEAM_IDS.map((t) =>
      watch(() => project.lotsOf(t).filter((l) => project.stages[l.id] === 'incident').length, (n, prev) => {
        if (n > prev) crowd.sim.gather(screenGather(t))
      }),
    ),
    watch(() => project.delivered, (n, prev) => {
      if (n > prev) lastDelivery = performance.now()
    }),
    visitEnd,
    // Intégration finie (ou passée) : on rejoint sa place dans l'open space.
    watch(() => welcome.active, (active) => {
      if (!active) joinOpenSpace()
    }),
    // Tableau de la salle d'intégration : la chaîne d'un lot, le rôle et l'équipe du joueur en avant.
    watch(() => [store.roleId, store.zoneId] as const, ([role, zone]) => world.onboarding.board.redraw(drawOnboardingBoard(role, zone)), { immediate: true }),
    watch(ambienceMix, (m) => ambience?.setMix(m)),
  ]
  // Le hook UI peut aussi demander au joueur de se lever (bouton du HUD).
  const standRequest = watch(() => store.seat, (s) => {
    if (!s && player.seated) standUp()
  }, { flush: 'sync' })
  stops.push(standRequest)

  // Partie en ligne : on envoie sa position (10 fois par seconde au plus, quand on bouge) et on
  // affiche les autres joueurs.
  const remotes = new RemotePlayers(b, seats)
  let lastPose: Pose | null = null
  let poseAcc = 0
  let poseSentAt = 0
  const syncPose = (dt: number) => {
    poseAcc += dt
    if (poseAcc < 0.1) return
    poseAcc = 0
    const p = player.position
    const pose: Pose = { x: p.x, z: p.z, yaw: camera.yaw, seat: player.seat ? seats.indexOf(player.seat) : null }
    const moved =
      !lastPose || lastPose.seat !== pose.seat || Math.hypot(pose.x - lastPose.x, pose.z - lastPose.z) > 0.03 || Math.abs(pose.yaw - lastPose.yaw) > 0.05
    if (!moved && time - poseSentAt < 2) return
    lastPose = pose
    poseSentAt = time
    sendPose(pose)
  }

  /** Temps écoulé depuis la dernière image dessinée (ms) : la boucle saute des images quand on limite les fps. */
  let frameDt = 16
  let time = 0
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(frameDt / 1000, MAX_DT)
    time += dt
    const uiOpen = store.uiOpen
    if (!uiOpen) camera.applyKeys(dt, input.cam)
    const eye = player.update(dt, input.move, camera.forward(), camera.right(), !uiOpen)
    camera.place(eye)

    world.server.animate(time)
    world.exterior.animate(dt)
    const { x, z } = player.position
    world.server.updateDoor(dt, x, z, store.hasServerAccess)
    world.stock.updateDoor(dt, x, z, fieldwork.canStock)
    crowd.update(dt, time)
    if (net.online) {
      syncPose(dt)
      // Chacun a « sa » salle d'intégration : on n'y voit pas les autres joueurs.
      remotes.update(dt, time, peers.list.filter((a) => !inRect(ONBOARDING, a.x, a.z)))
    }
    updateVisits(dt)
    manager.update(dt, player.position)
    ambience?.update()
    // Bandeau d'alerte de l'écran mural : clignote tant qu'un incident de production est ouvert.
    if (TEAM_IDS.some((t) => screens.value[t].alert === 'incident')) {
      blinkAcc += dt
      if (blinkAcc > 0.7) {
        blinkAcc = 0
        blink = !blink
        drawScreen()
      }
    }

    const zone = zoneAt(x, z)
    if (store.zone !== zone) store.zone = zone
    const p = player.seated ? { label: '', can: false } : interactions.update(camera.camera, uiOpen)
    store.setPrompt(p.label, p.can)
  })

  let frames = 0
  let acc = 0
  let last = performance.now()
  engine.runRenderLoop(() => {
    const now = performance.now()
    // Limite d'images : derrière le poste (plein écran), 10 i/s suffisent, sinon le réglage du joueur.
    // Marge de 2 ms pour ne pas tomber à 30 sur un écran 60 Hz quand on demande 60.
    const cap = store.pcOpen ? 10 : settings.maxFps
    if (cap > 0 && now - last < 1000 / cap - 2) return
    frameDt = now - last
    last = now
    scene.render()
    acc += frameDt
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
  if (import.meta.env.DEV) Object.assign(window, { __oss: { scene, player, camera, desks, seats, store, crowd, manager, forceVisit: () => (visitIn = 0) } })

  return () => {
    disposed = true
    ambience?.stop()
    stops.forEach((s) => s())
    remotes.dispose()
    window.removeEventListener('resize', onResize)
    input.dispose()
    camera.dispose()
    engine.dispose()
  }
}
