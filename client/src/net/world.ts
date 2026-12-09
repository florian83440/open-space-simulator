// Monde d'une partie en ligne, tenu par le SERVEUR (Node) : les mêmes stores Pinia que le jeu,
// sans interface. Les actions des joueurs y sont exécutées (avec leur rôle et leur équipe), puis
// les changements d'état sont envoyés aux clients. Jamais importé par le jeu dans le navigateur.

import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { LOTS } from '@/data/project/lots'
import { ROLES, type RoleId } from '@/data/roles'
import { concerns, isTeamRole, TEAM_IDS } from '@/data/teams'
import { setPhpRunner } from '@/php/active'
import type { PhpRunner } from '@/php/harness'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import { useProjectStore } from '@/stores/project'
import { useClockStore } from '@/stores/clock'
import { useIncidentStore } from '@/stores/incident'
import { panneDef, targetLabel } from '@/logic/network/pannes'
import { attackDef } from '@/logic/attacks'
import { useAttackStore } from '@/stores/attack'
import { setEffects, type Effects } from './effects'
import type { GameStats, ServerMsg } from './protocol'
import { byEntry, DRAFT_ROLE, isDict, SHARED, sharedSpec, sharedStores, snap, visibleValue, type AnyStore, type Seat } from './shared'

/** Rôle requis pour les actions d'incident réseau. */
const INCIDENT_ROLES: Record<string, RoleId> = { cli: 'admin', patch: 'admin', takeOver: 'admin', close: 'admin', tested: 'support', escalate: 'support' }
/** Rôle requis pour les actions de cyberattaque. */
const ATTACK_ROLES: Record<string, RoleId> = { respond: 'cyber' }

/** Rôle requis pour chaque action de projet portant sur un lot (premier argument = id du lot). */
const LOT_ACTIONS: Record<string, RoleId | null> = {
  publishSpec: 'ba', publishStory: 'po', runQa: null, publishTests: 'qa', validate: 'qa', reportBug: 'qa', publishSql: 'dba',
}

export interface Change {
  store: string
  key: string
  /** Valeur complète (clé ordinaire). */
  value?: unknown
  /** Entrées modifiées / supprimées (dictionnaire envoyé entrée par entrée). */
  entries?: Record<string, unknown>
  removed?: string[]
}

export class World {
  readonly pinia: Pinia
  private stores: Record<string, AnyStore>
  /** Dernière valeur envoyée, par clé ou par entrée (`store.key` / `store.key.entry`). */
  private last = new Map<string, string>()

  constructor(runner: PhpRunner, effects: Effects) {
    this.pinia = createPinia()
    setActivePinia(this.pinia)
    setPhpRunner(runner)
    setEffects(effects)
    this.stores = sharedStores()
    // Toutes les boîtes mail existent dès le départ (un joueur peut changer de rôle en cours de partie).
    const mail = useMailStore()
    for (const r of ROLES) for (const t of isTeamRole(r.id) ? TEAM_IDS : (['a'] as const)) mail.ensureBox(r.id, t)
    this.flush()
  }

  /** Exécute une action partagée au nom d'un joueur. */
  async call(seat: Seat, storeId: string, action: string, args: unknown[]): Promise<unknown> {
    const spec = sharedSpec(storeId)
    if (!spec?.actions?.includes(action) || !Array.isArray(args)) throw new Error('Action inconnue')
    if (storeId === 'project' && action in LOT_ACTIONS) {
      const lot = LOTS.find((l) => l.id === args[0])
      if (!lot || !concerns(seat.role, seat.team, lot.team)) throw new Error('Ce lot n’est pas celui de ton équipe')
      const need = LOT_ACTIONS[action]
      if (need && need !== seat.role) throw new Error('Cette action n’est pas celle de ton rôle')
    }
    if (storeId === 'incident' && INCIDENT_ROLES[action] !== seat.role) throw new Error('Cette action n’est pas celle de ton rôle')
    if (storeId === 'attack' && ATTACK_ROLES[action] !== seat.role) throw new Error('Cette action n’est pas celle de ton rôle')
    setActivePinia(this.pinia)
    const game = useGameStore()
    game.selectRole(seat.role)
    game.selectTeam(seat.team)
    const fn = this.stores[storeId]![action]
    if (typeof fn !== 'function') throw new Error('Action inconnue')
    return await (fn as (...a: unknown[]) => unknown)(...args)
  }

  /** Action de l'enseignant ou du serveur (hors joueurs) : incidents réseau. */
  system(action: 'trigger' | 'resolve' | 'auto', panne?: string | null, autoOn?: boolean) {
    setActivePinia(this.pinia)
    const inc = useIncidentStore()
    if (action === 'trigger') inc.trigger(panne ?? null)
    else if (action === 'resolve') inc.forceResolve()
    else inc.setAuto(!!autoOn)
  }

  /** Action de l'enseignant : cyberattaques. */
  attack(action: 'trigger' | 'resolve' | 'auto', attack?: string | null, autoOn?: boolean) {
    setActivePinia(this.pinia)
    const att = useAttackStore()
    if (action === 'trigger') att.trigger(attack ?? null)
    else if (action === 'resolve') att.forceResolve()
    else att.setAuto(!!autoOn)
  }

  /** Rôles tenus par un joueur connecté : leurs collègues PNJ leur laissent le temps de travailler. */
  setPresence(seats: readonly Seat[]) {
    setActivePinia(this.pinia)
    useProjectStore().setPresence(seats)
  }

  /** Brouillon d'équipe écrit par un joueur (une entrée = un lot). */
  setDraft(seat: Seat, storeId: string, key: string, entry: string, value: unknown) {
    const spec = sharedSpec(storeId)
    if (!spec?.drafts?.includes(key)) throw new Error('Brouillon inconnu')
    const lot = LOTS.find((l) => l.id === entry)
    if (!lot || !concerns(seat.role, seat.team, lot.team) || DRAFT_ROLE[key] !== seat.role) throw new Error('Brouillon non autorisé')
    const dict = this.stores[storeId]![key] as Record<string, unknown>
    dict[entry] = value
  }

  /** État initial vu par un joueur (null = enseignant, sans boîte mail). */
  snapshotFor(seat: Seat | null): Record<string, Record<string, unknown>> {
    return Object.fromEntries(
      SHARED.map((spec) => [
        spec.id,
        Object.fromEntries([...spec.keys, ...(spec.drafts ?? [])].map((k) => [k, clone(visibleValue(spec, k, this.stores[spec.id]![k], seat))])),
      ]),
    )
  }

  /** Changements depuis le dernier appel. */
  flush(): Change[] {
    const out: Change[] = []
    for (const spec of SHARED) {
      const store = this.stores[spec.id]!
      for (const key of [...spec.keys, ...(spec.drafts ?? [])]) {
        const value = store[key]
        const base = `${spec.id}.${key}`
        if (byEntry(spec, key) && isDict(value)) {
          const entries: Record<string, unknown> = {}
          const removed: string[] = []
          const seen = new Set<string>()
          for (const [k, v] of Object.entries(value)) {
            seen.add(k)
            const s = snap(v)
            if (this.last.get(`${base}.${k}`) !== s) {
              this.last.set(`${base}.${k}`, s)
              entries[k] = JSON.parse(s)
            }
          }
          for (const k of [...this.last.keys()].filter((x) => x.startsWith(`${base}.`))) {
            const e = k.slice(base.length + 1)
            if (!seen.has(e)) {
              this.last.delete(k)
              removed.push(e)
            }
          }
          if (Object.keys(entries).length || removed.length) out.push({ store: spec.id, key, entries, removed })
        } else {
          const s = snap(value)
          if (this.last.get(base) !== s) {
            this.last.set(base, s)
            out.push({ store: spec.id, key, value: JSON.parse(s) })
          }
        }
      }
    }
    return out
  }

  /** Messages d'un lot de changements pour un joueur (entrées filtrées selon sa place). */
  static messagesFor(changes: readonly Change[], seat: Seat | null): ServerMsg[] {
    const out: ServerMsg[] = []
    for (const c of changes) {
      if (!c.entries) {
        out.push({ t: 'state', store: c.store, key: c.key, value: c.value })
        continue
      }
      const filter = sharedSpec(c.store)?.entries?.[c.key]
      const ok = (e: string) => !filter || (!!seat && filter(e, seat))
      const entries = Object.fromEntries(Object.entries(c.entries).filter(([e]) => ok(e)))
      const removed = (c.removed ?? []).filter(ok)
      if (Object.keys(entries).length || removed.length) out.push({ t: 'state', store: c.store, key: c.key, entries, removed })
    }
    return out
  }

  /** Valeur complète d'une clé filtrée, pour un joueur qui vient de changer de place. */
  filteredState(seat: Seat): ServerMsg[] {
    const out: ServerMsg[] = []
    for (const spec of SHARED)
      for (const key of Object.keys(spec.entries ?? {}))
        out.push({ t: 'state', store: spec.id, key, value: clone(visibleValue(spec, key, this.stores[spec.id]![key], seat)) })
    return out
  }

  /** Suivi pour l'enseignant. */
  stats(): GameStats {
    setActivePinia(this.pinia)
    const project = useProjectStore()
    const clock = useClockStore()
    const inc = useIncidentStore()
    const att = useAttackStore()
    return {
      teamScore: { ...project.teamScore },
      teamRevenue: { ...project.teamRevenue },
      stages: { ...project.stages },
      clock: `${clock.dayLabel} ${clock.label}`,
      feed: project.allFeed.slice(0, 12).map((f) => ({ at: f.at, text: f.text, pts: f.pts, team: f.team })),
      incident: inc.current
        ? { id: inc.current.id, cause: panneDef(inc.current.panne)?.titre ?? '', cible: targetLabel(inc.current.target), since: inc.current.startedAt, escalated: !!inc.current.diagnosis, restored: !!inc.current.restoredAt }
        : null,
      autoIncidents: inc.auto,
      attack: att.current
        ? { id: att.current.id, cause: attackDef(att.current.attack)?.titre ?? '', since: att.current.startedAt, alerted: att.current.alerted }
        : null,
      autoAttacks: att.auto,
      attacks: att.history.slice(0, 6).map((r) => ({ id: r.id, cause: attackDef(r.attack)?.titre ?? '', closedBy: r.closed?.by ?? '', detail: r.closed?.result.detail ?? '' })),
      incidents: inc.history.slice(0, 6).map((r) => ({ id: r.id, cause: panneDef(r.panne)?.titre ?? '', cible: targetLabel(r.target), closedBy: r.closed?.by ?? '', detail: r.closed?.result.detail ?? '' })),
    }
  }
}

const clone = (v: unknown) => JSON.parse(snap(v)) as unknown
