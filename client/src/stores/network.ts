import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { ADMIN_INTERVENTIONS } from '@/data/interventions/admin'
import { personForRole } from '@/data/people'
import { ROLES, type RoleId } from '@/data/roles'
import { exec as cliExec, newSession, prompt as cliPrompt, type CliSession } from '@/logic/network/cli'
import { baseFirewall, snapshot, type FirewallState } from '@/logic/network/firewall'
import {
  DEVICE_LABEL, initialFirewall, initialSwitch, scoreIntervention, type Device, type Intervention, type InterventionResult,
} from '@/logic/network/interventions'
import { baseSwitch, clone, type SwitchState } from '@/logic/network/switch'
import { pickNext } from '@/logic/tasks'
import { stamp } from '@/ui/pc/apps/common/format'
import { useClockStore } from './clock'
import { useGameStore } from './game'
import { useGlpiStore } from './glpi'
import { useTasksStore } from './tasks'

export const INTERVENTIONS: readonly Intervention[] = ADMIN_INTERVENTIONS

interface Progress {
  currentId: string | null
  ticketId: number | null
  result: InterventionResult | null
  done: string[]
}

/**
 * Équipements réseau de la salle serveurs (switch d'étage, pare-feu) et interventions physiques
 * de l'Admin : un bon d'intervention à la fois (ticket GLPI), à réaliser sur place à la baie,
 * clôturé une seule fois → score sans correction (compté dans les points du rôle).
 */
export const useNetworkStore = defineStore('network', () => {
  const game = useGameStore()
  const clock = useClockStore()
  const glpi = useGlpiStore()
  const tasks = useTasksStore()

  const sw = ref<SwitchState>(baseSwitch())
  const fw = ref<FirewallState>(baseFirewall())
  const initial = ref({ sw: baseSwitch(), fw: baseFirewall() })
  const session = ref<CliSession>(newSession())
  const term = ref<string[]>([])
  /** Port du panneau de brassage saisi (câble en main). */
  const holding = ref<number | null>(null)

  const fresh = (): Progress => ({ currentId: null, ticketId: null, result: null, done: [] })
  const progress = ref(Object.fromEntries(ROLES.map((r) => [r.id, fresh()])) as Record<RoleId, Progress>)
  const pool = computed(() => INTERVENTIONS.filter((i) => i.role === game.roleId))
  const hasInterventions = computed(() => pool.value.length > 0)
  const mine = computed<Progress>(() => progress.value[game.roleId])
  const current = computed(() => INTERVENTIONS.find((i) => i.id === mine.value.currentId) ?? null)
  const now = () => stamp(clock.minutes)

  function resetTerminal() {
    session.value = newSession()
    term.value = [`${DEVICE_LABEL.switch} — console série 9600 bauds`, 'Tape « ? » pour la liste des commandes.', '']
  }
  resetTerminal()

  function load(iv: Intervention) {
    const p = mine.value
    p.currentId = iv.id
    p.result = null
    if (iv.device === 'switch') {
      sw.value = initialSwitch(iv)
      resetTerminal()
    } else fw.value = initialFirewall(iv)
    initial.value = { sw: clone(sw.value), fw: clone(fw.value) }
    holding.value = null
    const me = personForRole(game.roleId).name
    const t = glpi.create(
      { type: 'Demande', title: `Intervention — ${iv.titre}`, description: `${iv.ticket}\n\nLieu : salle serveurs, baie réseau (${DEVICE_LABEL[iv.device]}).`, urgency: iv.urgency, category: 'Réseau', requester: iv.requester, group: 'admin' },
      now(),
    )
    glpi.assign(t.id, me, now())
    p.ticketId = t.id
  }

  /** Tire le prochain bon : tutos d'abord, puis difficulté croissante, sans répétition. */
  function ensure() {
    const p = mine.value
    if (!hasInterventions.value || (p.currentId && !p.result)) return
    const tuto = pool.value.find((i) => i.tuto && !p.done.includes(i.id))
    const next = tuto ?? pickNext(pool.value.filter((i) => !i.tuto), new Set(p.done), p.currentId)
    if (next) load(next)
  }

  /** Ouvre l'équipement de la baie (console ou interface web). */
  function open(d: Device) {
    ensure()
    game.equipment = d
  }
  function close() {
    game.equipment = null
    holding.value = null
  }

  // ----- Switch : console et brassage
  const promptText = computed(() => cliPrompt(sw.value, session.value))
  function run(line: string) {
    term.value.push(`${promptText.value} ${line}`)
    term.value.push(...cliExec(sw.value, session.value, line))
    if (term.value.length > 400) term.value.splice(0, term.value.length - 400)
  }
  /** Clic sur un port du panneau : prendre le câble, ou débrancher s'il est déjà brassé. */
  function clickPatch(pp: number) {
    if (sw.value.patch[pp]) {
      delete sw.value.patch[pp]
      holding.value = null
    } else holding.value = holding.value === pp ? null : pp
  }
  /** Clic sur un port du switch : y brancher le câble tenu, ou débrancher le câble présent. */
  function clickPort(n: number, uplink: boolean) {
    if (uplink) return
    const from = Object.entries(sw.value.patch).find(([, p]) => p === n)
    if (from) {
      delete sw.value.patch[Number(from[0])]
      return
    }
    if (holding.value == null) return
    sw.value.patch[holding.value] = n
    holding.value = null
  }

  // ----- Pare-feu
  function applyFirewall() {
    fw.value.applied = snapshot(fw.value)
  }

  // ----- Clôture
  const canSubmit = computed(() => !!current.value && !mine.value.result)
  function submit() {
    const iv = current.value
    const p = mine.value
    if (!iv || p.result) return
    const r = scoreIntervention(iv, { sw: sw.value, fw: fw.value }, initial.value)
    p.result = r
    p.done.push(iv.id)
    const tp = tasks.progress[game.roleId]
    tp.history.unshift({ id: iv.id, titre: `Intervention : ${iv.titre}`, tuto: false, detail: r.detail, pts: r.pts })
    tp.points += r.pts
    game.addPoints(r.pts)
    if (p.ticketId) {
      glpi.addFollowup(p.ticketId, personForRole(game.roleId).name, `Intervention réalisée sur ${DEVICE_LABEL[iv.device]}.`, now())
      glpi.setStatus(p.ticketId, 'solved', now())
    }
    game.toast(`Intervention clôturée : +${r.pts} pts`, 'server')
  }
  function next() {
    if (mine.value.result) {
      mine.value.result = null
      mine.value.currentId = null
      ensure()
    }
  }

  // Le bon d'intervention arrive dans GLPI dès qu'on prend le rôle.
  watch(() => game.roleId, ensure, { immediate: true })

  return {
    sw, fw, session, term, holding, promptText, current, mine, hasInterventions, canSubmit,
    ensure, open, close, run, clickPatch, clickPort, applyFirewall, submit, next,
  }
})
