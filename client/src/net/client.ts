// Client réseau du navigateur : connexion au serveur de partie (WebSocket), salle d'attente,
// espace enseignant, puis réplique de l'état partagé pendant la partie.

import { reactive } from 'vue'
import { useClockStore } from '@/stores/clock'
import { useChatStore } from '@/stores/chat'
import { useCodeStore } from '@/stores/code'
import { useGameStore } from '@/stores/game'
import type { RoleId } from '@/data/roles'
import type { TeamId } from '@/data/teams'
import type { ChatScope } from '@/logic/chat'
import { localEffects } from './effects'
import { setReplica } from './mode'
import type { AvatarView, ClientMsg, LobbyView, MyLobby, PlayerView, Pose, ServerMsg } from './protocol'
import { byEntry, DRAFT_ROLE, isDict, SHARED, sharedSpec, sharedStores, snap, type AnyStore } from './shared'

const PLAYER_KEY = 'oss-player-token'
const PROF_KEY = 'oss-prof-token'
/** Fréquence d'envoi des brouillons d'équipe (ms). */
const DRAFT_EVERY = 150

export type Screen = 'accueil' | 'attente' | 'prof' | 'jeu'

export const net = reactive({
  connected: false,
  screen: 'accueil' as Screen,
  /** Partie en ligne (sinon solo). */
  online: false,
  error: '',
  me: null as MyLobby | null,
  lobby: null as LobbyView | null,
  /** Joueurs de la partie en cours (panneau équipe). */
  roster: [] as PlayerView[],
  profToken: sessionStorage.getItem(PROF_KEY),
})

let ws: WebSocket | null = null
let queue: ClientMsg[] = []
let rpcSeq = 0
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()
let stores: Record<string, AnyStore> | null = null
/** Dernière valeur connue de chaque entrée de brouillon (`store.key.entry`) : sert à repérer les modifications locales. */
const known = new Map<string, string>()
let draftTimer: ReturnType<typeof setInterval> | null = null

const url = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`

/** Autres joueurs de la partie (positions), lus par la scène 3D à chaque image : pas réactif. */
export const peers: { list: AvatarView[] } = { list: [] }

/** Position du joueur : perdue si la connexion est coupée (la suivante la remplace). */
export function sendPose(pose: Pose) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'pose', pose } satisfies ClientMsg))
}

/** Message de chat (le serveur le renvoie à tous ceux du canal, auteur compris). */
export function sendChat(scope: ChatScope, text: string) {
  send({ t: 'chat', scope, text })
}

function send(m: ClientMsg) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m))
  else queue.push(m)
}

/**
 * Le serveur de partie répond-il ? Petite connexion d'essai, refermée aussitôt (l'écran d'accueil
 * affiche l'état sans ouvrir la vraie session).
 */
export function probeServer(timeoutMs = 4000): Promise<boolean> {
  if (net.connected) return Promise.resolve(true)
  return new Promise((resolve) => {
    let done = false
    const finish = (ok: boolean) => {
      if (done) return
      done = true
      clearTimeout(timer)
      try {
        sock.close()
      } catch {
        // déjà fermée
      }
      resolve(ok)
    }
    const sock = new WebSocket(url())
    const timer = setTimeout(() => finish(false), timeoutMs)
    sock.onopen = () => finish(true)
    sock.onerror = () => finish(false)
    sock.onclose = () => finish(false)
  })
}

/** Ouvre la connexion (et la rouvre si elle tombe) ; reprend la session enregistrée. */
export function connect() {
  if (ws) return
  const sock = new WebSocket(url())
  ws = sock
  sock.onopen = () => {
    net.connected = true
    net.error = ''
    const token = localStorage.getItem(PLAYER_KEY)
    if (net.profToken) sock.send(JSON.stringify({ t: 'prof:resume', token: net.profToken } satisfies ClientMsg))
    else if (token) sock.send(JSON.stringify({ t: 'rejoin', token } satisfies ClientMsg))
    for (const m of queue) sock.send(JSON.stringify(m))
    queue = []
  }
  sock.onmessage = (e) => onMessage(JSON.parse(String(e.data)) as ServerMsg)
  sock.onclose = () => {
    ws = null
    net.connected = false
    for (const p of pending.values()) p.reject(new Error('Connexion perdue'))
    pending.clear()
    setTimeout(connect, 1500)
  }
}

// ── Étudiant ──────────────────────────────────────────────────────────────────────────────

export function join(code: string, name: string) {
  net.error = ''
  connect()
  send({ t: 'join', code, name })
}

export function leave() {
  send({ t: 'leave' })
  localStorage.removeItem(PLAYER_KEY)
  net.me = null
  net.screen = 'accueil'
}

// ── Enseignant ────────────────────────────────────────────────────────────────────────────

export const prof = {
  login(password: string) {
    net.error = ''
    connect()
    send({ t: 'prof:login', password })
  },
  create: () => send({ t: 'prof:create' }),
  assign: (playerId: string, team: TeamId | null, role: RoleId | null) => send({ t: 'prof:assign', playerId, team, role }),
  shuffle: () => send({ t: 'prof:shuffle' }),
  start: () => send({ t: 'prof:start' }),
  kick: (playerId: string) => send({ t: 'prof:kick', playerId }),
  end: () => send({ t: 'prof:end' }),
  incident: (action: 'trigger' | 'resolve' | 'auto', opts: { panne?: string | null; auto?: boolean } = {}) => send({ t: 'prof:incident', action, ...opts }),
  attack: (action: 'trigger' | 'resolve' | 'auto', opts: { attack?: string | null; auto?: boolean } = {}) => send({ t: 'prof:attack', action, ...opts }),
  logout() {
    sessionStorage.removeItem(PROF_KEY)
    net.profToken = null
    net.lobby = null
    net.screen = 'accueil'
  },
}

// ── Messages du serveur ───────────────────────────────────────────────────────────────────

function onMessage(m: ServerMsg) {
  switch (m.t) {
    case 'error':
      net.error = m.message
      if (m.fatal) {
        localStorage.removeItem(PLAYER_KEY)
        if (net.screen !== 'jeu') net.screen = 'accueil'
      }
      if (m.fatal && net.profToken && !net.lobby) prof.logout()
      break
    case 'prof:ok':
      net.profToken = m.token
      sessionStorage.setItem(PROF_KEY, m.token)
      net.screen = 'prof'
      break
    case 'lobby':
      net.lobby = m.lobby
      if (net.profToken) net.screen = 'prof'
      break
    case 'joined':
      localStorage.setItem(PLAYER_KEY, m.token)
      setMe(m.me)
      if (net.screen !== 'jeu') net.screen = 'attente'
      break
    case 'me':
      setMe(m.me)
      break
    case 'start':
      startReplica(m.serverNow, m.snapshot)
      break
    case 'state':
      applyState(m.store, m.key, m)
      break
    case 'effect':
      if (m.kind === 'points') localEffects.points(m.team, m.pts)
      else if (m.kind === 'rolePoints') localEffects.rolePoints(m.role, m.pts, m.text)
      else localEffects.notify(m.team, m.roles, m.text, m.icon)
      break
    case 'rpc:res': {
      const p = pending.get(m.id)
      pending.delete(m.id)
      if (!p) break
      if (m.ok) p.resolve(m.result)
      else p.reject(new Error(m.error ?? 'Action refusée'))
      break
    }
    case 'roster':
      net.roster = m.list
      break
    case 'chat':
      useChatStore().receive(m.list)
      break
    case 'avatars':
      peers.list = m.list
      break
    case 'ended':
      localStorage.removeItem(PLAYER_KEY)
      // La partie est finie : on recharge pour repartir d'un jeu propre.
      location.reload()
      break
  }
}

/** Place du joueur (donnée par l'enseignant) : appliquée au jeu s'il tourne déjà. */
function setMe(me: MyLobby) {
  net.me = me
  if (stores && me.role) {
    const game = useGameStore()
    game.selectTeam(me.team ?? 'a')
    game.selectRole(me.role)
  }
}

// ── Réplique de l'état partagé ────────────────────────────────────────────────────────────

/** Appel d'une action partagée : exécutée par le serveur, qui renvoie son résultat. */
function rpc(store: string, action: string, args: unknown[]): Promise<unknown> {
  flushDrafts()
  const id = ++rpcSeq
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    send({ t: 'rpc', id, store, action, args: JSON.parse(snap(args)) as unknown[] })
  }).catch((e: Error) => {
    useGameStore().toast(e.message, 'info')
    return null
  })
}

function startReplica(serverNow: number, snapshot: Record<string, Record<string, unknown>>) {
  net.online = true
  setReplica(true)
  const game = useGameStore()
  if (net.me?.role) {
    game.selectTeam(net.me.team ?? 'a')
    game.selectRole(net.me.role)
  }
  stores = sharedStores()
  for (const spec of SHARED) {
    const store = stores[spec.id]!
    for (const action of spec.actions ?? []) store[action] = (...args: unknown[]) => rpc(spec.id, action, args)
  }
  // Le commit du Dev part au serveur avec les fichiers modifiés.
  const code = useCodeStore()
  stores.code!.commit = async (message: string, author: string, at: string) => {
    if (!code.modified.length || !message.trim()) return false
    // Fichiers ajoutés ou modifiés avec leur contenu, fichiers supprimés à null.
    const changes = Object.fromEntries(code.modified.map((f) => [f, code.files[f] ?? null]))
    return (await rpc('code', 'commitFiles', [changes, message.trim(), author, at])) !== null
  }
  for (const [store, keys] of Object.entries(snapshot)) for (const [key, value] of Object.entries(keys)) applyState(store, key, { value })
  useClockStore().syncServer(serverNow)
  draftTimer ??= setInterval(flushDrafts, DRAFT_EVERY)
  net.screen = 'jeu'
}

function applyState(storeId: string, key: string, m: { value?: unknown; entries?: Record<string, unknown>; removed?: string[] }) {
  const spec = sharedSpec(storeId)
  const store = stores?.[storeId]
  if (!spec || !store) return
  const isDraft = !!spec.drafts?.includes(key)
  if (storeId === 'code' && key === 'committed') return applyCommitted(m.value as Record<string, string>)
  if (!byEntry(spec, key) || (!isDraft && m.value !== undefined)) {
    store[key] = m.value
    return
  }
  const dict = store[key] as Record<string, unknown>
  const entries = m.value !== undefined && isDict(m.value) ? m.value : (m.entries ?? {})
  for (const [e, v] of Object.entries(entries)) {
    const k = `${storeId}.${key}.${e}`
    // Une modification locale pas encore envoyée l'emporte (elle partira au prochain envoi).
    if (isDraft && known.has(k) && snap(dict[e]) !== known.get(k)) continue
    dict[e] = v
    if (isDraft) known.set(k, snap(v))
  }
  for (const e of m.removed ?? []) delete dict[e]
}

/** Nouveau code sur main : les fichiers que le joueur n'a pas modifiés suivent. */
function applyCommitted(next: Record<string, string>) {
  const code = useCodeStore()
  const prev = code.committed
  for (const [path, text] of Object.entries(next)) if (code.files[path] === prev[path] || !(path in code.files)) code.files[path] = text
  // Fichier supprimé sur main : il disparaît aussi chez soi, sauf si on l'a modifié.
  for (const path of Object.keys(prev)) if (!(path in next) && code.files[path] === prev[path]) delete code.files[path]
  code.committed = next
}

/** Envoie les entrées de brouillon modifiées localement. */
function flushDrafts() {
  if (!stores) return
  for (const spec of SHARED)
    for (const key of spec.drafts ?? []) {
      const dict = stores[spec.id]![key] as Record<string, unknown>
      for (const [e, v] of Object.entries(dict)) {
        const k = `${spec.id}.${key}.${e}`
        const s = snap(v)
        if (known.get(k) === s) continue
        known.set(k, s)
        // Le serveur refuse les brouillons qui ne sont pas ceux du rôle du joueur : inutile de les envoyer.
        if (canWriteDraft(key)) send({ t: 'draft', store: spec.id, key, entry: e, value: JSON.parse(s) })
      }
    }
}

const canWriteDraft = (key: string) => DRAFT_ROLE[key] === useGameStore().roleId
