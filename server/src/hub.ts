// Salle d'attente, espace enseignant et partie en cours. Une partie à la fois par serveur (bêta) :
// l'enseignant la crée, les étudiants la rejoignent avec son code, l'enseignant répartit les
// équipes et les rôles puis lance ; le serveur tient alors le monde partagé (cf. @/net/world).

import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { WebSocket } from 'ws'
import { canSeeChat, CHAT_HISTORY, CHAT_MIN_GAP, CHAT_SCOPES, cleanChat, type ChatLine, type ChatScope } from '@/logic/chat'
import { normalizeSlot, shuffleSlots } from '@/logic/lobby'
import { ROLES, type RoleId } from '@/data/roles'
import { TEAM_IDS, zoneOf, type TeamId } from '@/data/teams'
import { CODE_ALPHABET, normalizeCode, type AvatarView, type ClientMsg, type LobbyView, type MyLobby, type PlayerView, type Pose, type ServerMsg } from '@/net/protocol'
import type { Seat } from '@/net/shared'
import { World } from '@/net/world'
import { nodePhp } from '@/php/nodeRunner'

interface Player {
  id: string
  name: string
  token: string
  team: TeamId | null
  role: RoleId | null
  /** Le joueur a reçu l'état de départ de la partie en cours. */
  started: boolean
  /** Dernière position connue dans l'open space. */
  pose: Pose | null
  /** Heure du dernier message de chat (anti-flood). */
  lastChat?: number
}

interface Conn {
  sock: WebSocket
  prof: boolean
  playerId: string | null
}

interface Game {
  code: string
  status: 'attente' | 'en-cours'
  players: Map<string, Player>
  world: World | null
  /** Derniers messages du chat (rejoués à qui se (re)connecte). */
  chat: ChatLine[]
  chatSeq: number
}

const MAX_PLAYERS = 40
const token = () => randomBytes(18).toString('base64url')
const newCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
const cleanName = (s: unknown) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, 24)

export class Hub {
  private game: Game | null = null
  private profTokens = new Set<string>()
  private conns = new Set<Conn>()
  private lastStats = 0
  /** Une position a changé depuis le dernier envoi des avatars. */
  private posesDirty = false
  private lastAvatars = 0
  /** Dernière liste de joueurs envoyée (JSON) et connexions qui l'ont reçue. */
  private lastRoster = ''
  private rosterSent = new WeakSet<Conn>()

  constructor(private password: string) {
    setInterval(() => this.tick(), 200)
    setInterval(() => this.sendAvatars(), 100)
  }

  attach(sock: WebSocket) {
    const conn: Conn = { sock, prof: false, playerId: null }
    this.conns.add(conn)
    sock.on('message', (data) => {
      let m: ClientMsg
      try {
        m = JSON.parse(String(data)) as ClientMsg
      } catch {
        return
      }
      this.handle(conn, m).catch((e: Error) => this.send(conn, { t: 'error', message: e.message }))
    })
    sock.on('close', () => {
      this.conns.delete(conn)
      this.posesDirty = true // son avatar disparaît chez les autres
      this.pushLobby()
    })
  }

  // ── Messages ────────────────────────────────────────────────────────────────────────────

  private async handle(c: Conn, m: ClientMsg) {
    switch (m.t) {
      case 'prof:login': {
        if (!this.checkPassword(m.password)) {
          await new Promise((r) => setTimeout(r, 800))
          return this.send(c, { t: 'error', message: 'Mot de passe enseignant incorrect.' })
        }
        const t = token()
        this.profTokens.add(t)
        c.prof = true
        this.send(c, { t: 'prof:ok', token: t })
        return this.pushLobby()
      }
      case 'prof:resume':
        if (!this.profTokens.has(m.token)) return this.send(c, { t: 'error', message: 'Session enseignant expirée : reconnecte-toi.', fatal: true })
        c.prof = true
        this.send(c, { t: 'prof:ok', token: m.token })
        return this.pushLobby()
      case 'join':
        return this.join(c, m.code, m.name)
      case 'rejoin':
        return this.rejoin(c, m.token)
      case 'leave': {
        const p = this.player(c)
        if (p && this.game?.status === 'attente') this.game.players.delete(p.id)
        c.playerId = null
        return this.pushLobby()
      }
      case 'rpc':
        return this.rpc(c, m.id, m.store, m.action, m.args)
      case 'pose': {
        const p = this.player(c)
        const pose = cleanPose(m.pose)
        if (!p?.started || !pose) return
        p.pose = pose
        this.posesDirty = true
        return
      }
      case 'chat':
        return this.chat(c, m.scope, m.text)
      case 'draft': {
        const p = this.player(c)
        const seat = p && seatOf(p)
        if (!seat || !this.game?.world) return
        try {
          this.game.world.setDraft(seat, m.store, m.key, m.entry, m.value)
        } catch {
          /* brouillon refusé : ignoré */
        }
        return
      }
    }
    if (!c.prof) return this.send(c, { t: 'error', message: 'Réservé à l’enseignant.' })
    switch (m.t) {
      case 'prof:create':
        this.endGame()
        this.game = { code: newCode(), status: 'attente', players: new Map(), world: null, chat: [], chatSeq: 0 }
        return this.pushLobby()
      case 'prof:assign':
        return this.assign(m.playerId, m.team, m.role)
      case 'prof:shuffle': {
        if (!this.game) return
        const ids = [...this.game.players.keys()]
        const slots = shuffleSlots(ids, Date.now() & 0x7fffffff)
        for (const id of ids) this.assign(id, slots[id]!.team, slots[id]!.role, false)
        return this.pushLobby()
      }
      case 'prof:start':
        return this.start()
      case 'prof:kick': {
        const p = this.game?.players.get(m.playerId)
        if (!p) return
        this.game!.players.delete(p.id)
        for (const x of this.conns)
          if (x.playerId === p.id) {
            this.send(x, { t: 'ended' })
            x.playerId = null
          }
        return this.pushLobby()
      }
      case 'prof:end':
        this.endGame()
        return this.pushLobby()
      case 'prof:incident': {
        const world = this.game?.world
        if (!world) return this.send(c, { t: 'error', message: 'La partie n’est pas lancée.' })
        if (!['trigger', 'resolve', 'auto'].includes(m.action)) return
        world.system(m.action, typeof m.panne === 'string' ? m.panne : null, !!m.auto)
        this.tick()
        return this.pushLobby()
      }
      case 'prof:attack': {
        const world = this.game?.world
        if (!world) return this.send(c, { t: 'error', message: 'La partie n’est pas lancée.' })
        if (!['trigger', 'resolve', 'auto'].includes(m.action)) return
        world.attack(m.action, typeof m.attack === 'string' ? m.attack : null, !!m.auto)
        this.tick()
        return this.pushLobby()
      }
    }
  }

  private checkPassword(given: unknown) {
    const a = Buffer.from(String(given ?? ''))
    const b = Buffer.from(this.password)
    return a.length === b.length && timingSafeEqual(a, b)
  }

  // ── Étudiants ───────────────────────────────────────────────────────────────────────────

  private join(c: Conn, rawCode: string, rawName: string) {
    const g = this.game
    const name = cleanName(rawName)
    if (!g || normalizeCode(rawCode) !== g.code) return this.send(c, { t: 'error', message: 'Code de partie inconnu.' })
    if (!name) return this.send(c, { t: 'error', message: 'Indique ton prénom.' })
    if (g.players.size >= MAX_PLAYERS) return this.send(c, { t: 'error', message: 'La partie est complète.' })
    if ([...g.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase()))
      return this.send(c, { t: 'error', message: 'Ce prénom est déjà pris : ajoute l’initiale de ton nom.' })
    const p: Player = { id: token().slice(0, 8), name, token: token(), team: null, role: null, started: false, pose: null }
    g.players.set(p.id, p)
    c.playerId = p.id
    this.send(c, { t: 'joined', token: p.token, me: this.myLobby(p) })
    this.pushLobby()
    this.maybeStart(p)
  }

  private rejoin(c: Conn, t: string) {
    const p = [...(this.game?.players.values() ?? [])].find((x) => x.token === t)
    if (!p) return this.send(c, { t: 'error', message: 'Ta partie est terminée.', fatal: true })
    c.playerId = p.id
    p.started = false
    this.send(c, { t: 'joined', token: p.token, me: this.myLobby(p) })
    this.pushLobby()
    this.maybeStart(p)
  }

  private assign(playerId: string, team: TeamId | null, role: RoleId | null, push = true) {
    const p = this.game?.players.get(playerId)
    if (!p) return
    if (role && !ROLES.some((r) => r.id === role)) return
    if (team && !TEAM_IDS.includes(team)) return
    if (role) Object.assign(p, normalizeSlot(role, team))
    else Object.assign(p, { role: null, team })
    for (const c of this.connsOf(p)) {
      this.send(c, { t: 'me', me: this.myLobby(p) })
      const seat = seatOf(p)
      if (p.started && seat && this.game?.world) for (const msg of this.game.world.filteredState(seat)) this.send(c, msg)
    }
    this.maybeStart(p)
    if (push) this.pushLobby()
  }

  // ── Partie ──────────────────────────────────────────────────────────────────────────────

  private start() {
    const g = this.game
    if (!g || g.status === 'en-cours') return
    g.world = new World(nodePhp, {
      points: (team, pts) => this.broadcastPlayers({ t: 'effect', kind: 'points', team, pts }),
      notify: (team, roles, text, icon) => this.broadcastPlayers({ t: 'effect', kind: 'notify', team, roles: roles ? [...roles] : null, text, icon }),
      rolePoints: (role, pts, text) => this.broadcastPlayers({ t: 'effect', kind: 'rolePoints', role, pts, text }),
    })
    g.status = 'en-cours'
    for (const p of g.players.values()) {
      for (const c of this.connsOf(p)) this.send(c, { t: 'me', me: this.myLobby(p) })
      this.maybeStart(p)
    }
    this.pushLobby()
  }

  /** Envoie l'état de départ à un joueur placé dans une partie en cours. */
  private maybeStart(p: Player) {
    const world = this.game?.world
    const seat = seatOf(p)
    if (!world || !seat || p.started) return
    const conns = this.connsOf(p)
    if (!conns.length) return
    p.started = true
    world.flush() // les autres joueurs recevront ces changements au prochain envoi
    const snapshot = world.snapshotFor(seat)
    for (const c of conns) this.send(c, { t: 'start', serverNow: Date.now(), snapshot })
    const history = this.game!.chat.filter((l) => canSeeChat(l, seat))
    if (history.length) for (const c of conns) this.send(c, { t: 'chat', list: history })
  }

  /** Message de chat d'un joueur : relayé à ceux du canal (son espace, ou toute l'entreprise). */
  private chat(c: Conn, scope: ChatScope, raw: string) {
    const g = this.game
    const p = this.player(c)
    const seat = p && seatOf(p)
    if (!g || !p?.started || !seat || !CHAT_SCOPES.includes(scope)) return
    const text = cleanChat(raw)
    const now = Date.now()
    if (!text || now - (p.lastChat ?? 0) < CHAT_MIN_GAP) return
    p.lastChat = now
    const line: ChatLine = { id: ++g.chatSeq, from: p.name, role: seat.role, zone: zoneOf(seat.role, seat.team), scope, text, at: now }
    g.chat.push(line)
    if (g.chat.length > CHAT_HISTORY) g.chat.splice(0, g.chat.length - CHAT_HISTORY)
    for (const o of this.conns) {
      const op = this.player(o)
      const os = op && seatOf(op)
      if (op?.started && os && canSeeChat(line, os)) this.send(o, { t: 'chat', list: [line] })
    }
  }

  private async rpc(c: Conn, id: number, store: string, action: string, args: unknown[]) {
    const p = this.player(c)
    const seat = p && seatOf(p)
    const world = this.game?.world
    if (!seat || !world) return this.send(c, { t: 'rpc:res', id, ok: false, error: 'Tu n’es pas dans une partie en cours.' })
    try {
      const result = await world.call(seat, store, action, args)
      // L'état part avant la réponse : l'interface qui attend le résultat trouve l'état à jour.
      this.tick()
      this.send(c, { t: 'rpc:res', id, ok: true, result: result === undefined ? null : JSON.parse(JSON.stringify(result)) })
    } catch (e) {
      this.send(c, { t: 'rpc:res', id, ok: false, error: (e as Error).message })
    }
  }

  private endGame() {
    if (!this.game) return
    for (const c of this.conns) if (c.playerId) this.send(c, { t: 'ended' })
    for (const c of this.conns) c.playerId = null
    this.game = null
  }

  /** Envoie les changements d'état aux joueurs (et le suivi à l'enseignant). */
  private tick() {
    const world = this.game?.world
    if (!world) return
    const changes = world.flush()
    if (changes.length)
      for (const c of this.conns) {
        const p = this.player(c)
        const seat = p && seatOf(p)
        if (!p?.started || !seat) continue
        for (const msg of World.messagesFor(changes, seat)) this.send(c, msg)
      }
    if (Date.now() - this.lastStats > 2000) this.pushLobby()
  }

  /** Positions des autres joueurs (10 fois par seconde quand ça bouge, sinon toutes les 2 s). */
  private sendAvatars() {
    const g = this.game
    if (!g || g.status !== 'en-cours') return
    if (!this.posesDirty && Date.now() - this.lastAvatars < 2000) return
    this.posesDirty = false
    this.lastAvatars = Date.now()
    const all: AvatarView[] = []
    for (const p of g.players.values())
      if (p.started && p.role && p.pose && this.connsOf(p).length) all.push({ id: p.id, name: p.name, role: p.role, ...p.pose })
    for (const c of this.conns) {
      const me = this.player(c)
      if (me?.started) this.send(c, { t: 'avatars', list: all.filter((a) => a.id !== me.id) })
    }
  }

  // ── Vues ────────────────────────────────────────────────────────────────────────────────

  private myLobby(p: Player): MyLobby {
    const g = this.game!
    return { code: g.code, status: g.status, name: p.name, team: p.team, role: p.role, count: g.players.size }
  }

  private lobbyView(): LobbyView | null {
    const g = this.game
    if (!g) return null
    const online = new Set([...this.conns].map((c) => c.playerId))
    return {
      code: g.code,
      status: g.status,
      players: [...g.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, role: p.role, connected: online.has(p.id) })),
      stats: g.world?.stats() ?? null,
    }
  }

  private pushLobby() {
    this.lastStats = Date.now()
    const lobby = this.lobbyView()
    for (const c of this.conns) if (c.prof) this.send(c, lobby ? { t: 'lobby', lobby } : { t: 'lobby', lobby: { code: '', status: 'attente', players: [], stats: null } })
    if (!this.game) return
    const count = this.game.players.size
    for (const c of this.conns) {
      const p = this.player(c)
      if (p && !p.started) this.send(c, { t: 'me', me: { ...this.myLobby(p), count } })
    }
    this.pushRoster(lobby?.players ?? [])
  }

  /** Liste des joueurs pour le panneau équipe, envoyée seulement quand elle change. */
  private pushRoster(players: PlayerView[]) {
    const json = JSON.stringify(players)
    const changed = json !== this.lastRoster
    this.lastRoster = json
    for (const c of this.conns) {
      const p = this.player(c)
      if (!p?.started) continue
      if (changed || !this.rosterSent.has(c)) {
        this.rosterSent.add(c)
        this.send(c, { t: 'roster', list: players })
      }
    }
  }

  // ── Outils ──────────────────────────────────────────────────────────────────────────────

  private player(c: Conn) {
    return c.playerId ? (this.game?.players.get(c.playerId) ?? null) : null
  }
  private connsOf(p: Player) {
    return [...this.conns].filter((c) => c.playerId === p.id)
  }
  private send(c: Conn, m: ServerMsg) {
    if (c.sock.readyState === c.sock.OPEN) c.sock.send(JSON.stringify(m))
  }
  private broadcastPlayers(m: ServerMsg) {
    for (const c of this.conns) if (this.player(c)?.started) this.send(c, m)
  }
}

const num = (v: unknown, lim: number) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? v : null)

/** Position envoyée par un client : nombres finis et bornés, sinon ignorée. */
function cleanPose(p: Pose | undefined): Pose | null {
  if (!p || typeof p !== 'object') return null
  const x = num(p.x, 500)
  const z = num(p.z, 500)
  const yaw = num(p.yaw, 1e6)
  const seat = p.seat === null ? null : num(p.seat, 10_000)
  if (x === null || z === null || yaw === null || (p.seat !== null && (seat === null || !Number.isInteger(seat)))) return null
  return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw: Math.round(yaw * 100) / 100, seat }
}

function seatOf(p: Player): Seat | null {
  return p.role ? { role: p.role, team: p.team ?? 'a' } : null
}
