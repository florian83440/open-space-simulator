import { defineStore, storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { getColleague } from '@/data/colleagues'
import { SUPPORT_FIELD } from '@/data/interventions/support'
import { personForRole } from '@/data/people'
import {
  act, fieldTime, scoreField, startField, type ActionId, type FieldIntervention, type FieldResult, type FieldState,
} from '@/logic/fieldwork'
import { pickNext } from '@/logic/tasks'
import { stamp } from '@/ui/pc/apps/common/format'
import { useClockStore } from './clock'
import { useGameStore } from './game'
import { useGlpiStore } from './glpi'
import { useParcStore } from './parc'
import { useTasksStore } from './tasks'

/** Rôles qui ont la clé du stock informatique. */
export const STOCK_ACCESS = ['support', 'admin'] as const

/**
 * Interventions physiques du technicien support : une par jour (ticket GLPI chez le support), à
 * réaliser au poste de l'utilisateur avec le matériel du stock. Clôture unique (résolu ou escalade)
 * → score « n / m points de contrôle », jamais la correction.
 */
export const useFieldworkStore = defineStore('fieldwork', () => {
  const game = useGameStore()
  const clock = useClockStore()
  const glpi = useGlpiStore()
  const parc = useParcStore()
  const tasks = useTasksStore()
  const now = () => stamp(clock.minutes)

  const currentId = ref<string | null>(null)
  const ticketId = ref<number | null>(null)
  const state = ref<FieldState | null>(null)
  const result = ref<FieldResult | null>(null)
  const done = ref<string[]>([])
  /** Dernier jour où une intervention est arrivée. */
  const lastDay = ref(-1)
  /** Ce que le technicien a vu ou fait au poste (journal). */
  const journal = ref<string[]>([])
  /** Panneau ouvert : au poste de l'utilisateur ou au stock. */
  const panel = storeToRefs(game).fieldPanel

  const current = computed<FieldIntervention | null>(() => SUPPORT_FIELD.find((i) => i.id === currentId.value) ?? null)
  const active = computed(() => !!current.value && !result.value)
  const ticket = computed(() => (ticketId.value ? glpi.find(ticketId.value) : undefined))
  const me = () => personForRole(game.roleId).name
  const hands = computed(() => (state.value?.hands ? parc.find(state.value.hands) ?? null : null))

  function load(iv: FieldIntervention) {
    const c = getColleague(iv.colleague)!
    currentId.value = iv.id
    result.value = null
    journal.value = []
    // Le matériel reste là où on l'a laissé d'une intervention à l'autre (pas forcément là où le dit GLPI).
    const prev = state.value
    state.value = startField(iv, c.name, parc.records, prev?.place)
    if (prev) state.value.broken.push(...prev.broken)
    const t = glpi.create(
      { type: iv.type, title: iv.titre, description: `${iv.ticket}\n\n— ${c.name}, ${c.team} (${iv.printer ? `imprimante ${iv.printer}, coin impression` : 'à son poste'})`, urgency: iv.urgency, category: iv.category, requester: c.name, group: 'support' },
      now(),
    )
    ticketId.value = t.id
    lastDay.value = clock.day
    game.toast(`GLPI n° ${t.id} : ${iv.titre} — ${iv.printer ? `imprimante ${iv.printer} (coin impression)` : `${c.name} t’attend à son poste`}`, 'ticket')
  }

  /** Prochaine intervention : tutos d'abord, puis difficulté croissante, sans répétition. */
  function deliver() {
    if (game.roleId !== 'support' || active.value || lastDay.value >= clock.day) return
    if (clock.minutes < fieldTime(clock.day)) return
    const tuto = SUPPORT_FIELD.find((i) => i.tuto && !done.value.includes(i.id))
    const next = tuto ?? pickNext(SUPPORT_FIELD.filter((i) => !i.tuto), new Set(done.value), currentId.value)
    if (next) load(next)
  }
  watch(() => [clock.day, clock.minutes, game.roleId], deliver, { immediate: true })

  /** G sur le collègue concerné : on intervient à son poste. */
  function openDesk(colleagueId: string): boolean {
    if (game.roleId !== 'support' || !active.value || current.value?.printer || current.value?.colleague !== colleagueId) return false
    panel.value = 'desk'
    return true
  }
  /** L'imprimante visée est-elle celle de l'intervention en cours ? */
  const printerTarget = (printerId: string) => game.roleId === 'support' && active.value && current.value?.printer === printerId
  /** G sur l'imprimante concernée : on intervient au coin impression. */
  function openPrinter(printerId: string): boolean {
    if (!printerTarget(printerId)) return false
    panel.value = 'desk'
    return true
  }
  const canStock = computed(() => (STOCK_ACCESS as readonly string[]).includes(game.roleId))
  function openStock() {
    if (canStock.value) panel.value = 'stock'
  }
  function close() {
    panel.value = null
  }

  function doAction(a: ActionId) {
    const iv = current.value
    const s = state.value
    if (!iv || !s || result.value) return
    journal.value.unshift(act(iv, s, a, parc.records))
  }
  function take(id: string) {
    const s = state.value
    if (!s || s.hands || s.place[id]?.at !== 'stock') return
    s.place[id] = { at: 'hands' }
    s.hands = id
  }
  function deposit() {
    const s = state.value
    if (!s?.hands) return
    s.place[s.hands] = { at: 'stock' }
    s.hands = null
  }
  /** Matériel physiquement présent au stock (la vraie étagère, pas la fiche GLPI). */
  const inStock = computed(() => {
    const s = state.value
    return parc.records.filter((r) => (s ? s.place[r.id]?.at === 'stock' : r.location === 'Stock informatique'))
  })

  function finish() {
    const iv = current.value
    const s = state.value
    const t = ticket.value
    if (!iv || !s || !t || result.value) return
    const r = scoreField(iv, s, {
      records: parc.records,
      followup: t.followups.some((f) => f.author === me() && f.text.length >= 10),
      group: t.group,
    })
    result.value = r
    done.value.push(iv.id)
    const p = tasks.progress[game.roleId]
    p.history.unshift({ id: iv.id, titre: `Intervention : ${iv.titre}`, tuto: !!iv.tuto, detail: r.detail, pts: r.pts })
    p.points += r.pts
    game.addPoints(r.pts)
    if (s.hands) deposit()
    panel.value = null
    game.toast(`Intervention clôturée : ${r.detail} — +${r.pts} pts`, 'ticket')
  }
  /** Clôture depuis GLPI : le ticket passe en « Résolu ». */
  function solve() {
    const t = ticket.value
    if (!t || !active.value) return
    if (t.assignee !== me()) glpi.assign(t.id, me(), now())
    glpi.setStatus(t.id, 'solved', now())
    finish()
  }
  // Ticket passé en « Résolu » ou « Clos » à la main : même clôture.
  watch(() => ticket.value?.status, (st) => {
    if ((st === 'solved' || st === 'closed') && active.value) finish()
  })
  // Une escalade (niveau 3 ou sécurité) clôt aussi l'intervention du support.
  watch(() => ticket.value?.group, (g) => {
    if (g && g !== 'support' && active.value) finish()
  })

  return {
    currentId, ticketId, state, result, done, journal, panel, current, active, ticket, hands, inStock, canStock,
    deliver, openDesk, printerTarget, openPrinter, openStock, close, doAction, take, deposit, solve,
  }
})
