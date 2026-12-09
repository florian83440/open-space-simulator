import { defineStore } from 'pinia'
import { computed, ref, watch, watchEffect } from 'vue'
import { missionById } from '@/data/campaign/missions'
import { backlog } from '@/data/campaign/mission2'
import { personForRole } from '@/data/people'
import type { RoleId } from '@/data/roles'
import { isTeamRole } from '@/data/teams'
import {
  advance, CAMPAIGN, currentTask, groupScores, missionScore, scoreAnswer, stars, taskStates, val,
  type CTask, type Ctx, type MissionId, type Progress,
} from '@/logic/campaign'
import { useCalendarStore } from './calendar'
import { useClockStore } from './clock'
import { useDocsStore } from './docs'
import { useGameStore } from './game'
import { useGlpiStore } from './glpi'
import { useJiraStore } from './jira'
import { useMailStore } from './mail'
import { useProjectStore } from './project'
import { useWelcomeStore } from './welcome'

/** Résultats gardés sur le poste (étoiles de chaque mission, choix repris par la suite). */
export interface CampaignResult {
  score: number
  stars: number
  /** Estimation de TS-70 par le PO en mission 1 (reprise en mission 2). */
  estimation?: number
}
const SAVE_KEY = 'oss-campaign'
export function loadResults(): Partial<Record<MissionId, CampaignResult>> {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

const TEAM = 'a' as const

/**
 * Mission de la campagne en cours (docs/campagne.md) : déroule le script, valide les tâches sur l'état des
 * autres stores, fait avancer l'horloge d'un acte à l'autre et joue les effets scriptés (mails, tickets,
 * pages). Inactif en jeu libre.
 */
export const useCampaignStore = defineStore('campaign', () => {
  const game = useGameStore()
  const welcome = useWelcomeStore()
  const mail = useMailStore()
  const calendar = useCalendarStore()
  const clock = useClockStore()
  const docs = useDocsStore()
  const jira = useJiraStore()
  const glpi = useGlpiStore()
  const project = useProjectStore()

  const mission = CAMPAIGN.mission ? (missionById(CAMPAIGN.mission) ?? null) : null
  const active = !!mission
  const progress = ref<Progress>({})
  /** Dernier acte commencé. */
  const act = ref(-1)
  const results = ref(loadResults())
  /** Fenêtre de la tâche ouverte (dans le store du jeu : elle capte les entrées comme les autres UI). */
  const windowOpen = computed({ get: () => game.missionOpen, set: (v: boolean) => (game.missionOpen = v) })

  const stamp = () => `${clock.dayLabel.slice(0, 3)}. ${clock.label}`
  const first = (r: RoleId) => personForRole(r, TEAM).name.split(' ')[0]!

  /** Réunions déjà là au départ : seules celles créées pendant la mission comptent. */
  const known = new Set<string>()

  // ── Départ : horloge pilotée par le script, agenda dégagé ──────────────────────────────
  if (mission) {
    clock.pause()
    game.selectTeam(TEAM)
    // Les sprint plannings du jeu libre occupent les salles du lundi matin : c'est la mission qui les organise.
    calendar.events = calendar.events.filter((e) => e.type !== 'planning')
    if (mission.id === 'm2') setupSprint12()
  }
  for (const e of calendar.events) known.add(e.id)

  function ctx(): Ctx {
    return {
      role: game.roleId,
      welcomeStep: welcome.state.step,
      seat: game.seat?.kind ?? null,
      mailRead: (role, match) => (mail.boxes[isTeamRole(role) ? `${role}:${TEAM}` : role] ?? []).some((m) => m.read && m.subject.includes(match)),
      events: calendar.events.filter((e) => !known.has(e.id) && (!e.team || e.team === TEAM)),
      spec: (id) => project.specs[id],
      story: (id) => project.stories[id],
      page: (id) => !!docs.find(id),
      answer: (id) => (id === 'm1.estimation' ? results.value.m1?.estimation : progress.value[id]?.answer),
    }
  }

  // Les tâches « événement » se valident d'elles-mêmes dès que le jeu montre le travail fait.
  watchEffect(() => {
    if (!mission) return
    for (const t of advance(mission, progress.value, ctx())) if (t.effect) runEffect(t.effect)
  })

  const current = computed<CTask | null>(() => (mission ? currentTask(mission, progress.value, ctx()) : null))
  const states = computed(() => (mission ? taskStates(mission, progress.value, ctx()) : []))
  const complete = computed(() => !!mission && !current.value)
  const score = computed(() => (mission ? missionScore(mission, progress.value, ctx()) : 0))
  const groups = computed(() => (mission ? groupScores(mission, progress.value, ctx()) : {}))
  const actTitle = computed(() => mission?.acts.find((a) => a.n === current.value?.act)?.title ?? '')

  // Entrée dans un nouvel acte : l'horloge avance au moment du script, puis les effets de l'acte.
  watch(
    () => current.value?.act,
    (n) => {
      if (!mission || n === undefined) return
      for (const a of mission.acts.filter((x) => x.n > act.value && x.n <= n)) {
        const at = a.at?.(ctx())
        if (at) clock.goTo(at.day, at.minute)
        if (a.effect) runEffect(a.effect)
      }
      act.value = Math.max(act.value, n)
    },
    { immediate: true },
  )

  /** La tâche en cours est-elle celle d'un autre rôle (bascule en solo) ? */
  const otherRole = computed(() => {
    const t = current.value
    return t && t.role !== 'all' && t.role !== game.roleId ? t.role : null
  })
  function switchRole() {
    if (otherRole.value) game.selectRole(otherRole.value)
  }
  /** Le joueur est au bon endroit pour faire la tâche interactive. */
  const placeOk = computed(() => {
    const w = current.value?.where
    return w === 'pc' ? game.pcOpen : w === 'meeting' ? game.seat?.kind === 'meeting' : true
  })
  /** Tâche à faire dans la fenêtre de mission (pas dans un mail). */
  const windowTask = computed(() => {
    // Mission finie : le bilan reste affiché.
    if (mission && complete.value) return mission.tasks.at(-1)!
    const t = current.value
    return t?.ui && !(t.ui.type === 'choice' && t.ui.mail) && !otherRole.value ? t : null
  })
  // Une scène (dialogue, atelier, daily…) s'ouvre d'elle-même quand on est au bon endroit.
  watch([windowTask, placeOk], ([t, ok]) => {
    if (t && ok) windowOpen.value = true
    else if (!t) windowOpen.value = false
  })

  /** Tâche à faire sous ce mail (réponse guidée dans Outlook). */
  function replyTaskFor(subject: string): CTask | null {
    const t = current.value
    return t?.ui?.type === 'choice' && t.ui.mail && subject.includes(t.ui.mail) && !otherRole.value ? t : null
  }

  /** Réponse à la tâche interactive en cours (une seule fois). */
  function submit(taskId: string, answer?: unknown) {
    const t = current.value
    if (!mission || !t || t.id !== taskId || !t.ui || otherRole.value) return
    const c = ctx()
    progress.value[t.id] = { answer, score: scoreAnswer(t.ui, answer, c) }
    if (t.effect) runEffect(t.effect)
    if (t.ui.type === 'bilan') save()
  }

  function save() {
    if (!mission) return
    const prev = results.value[mission.id]
    const r: CampaignResult = { score: score.value, stars: stars(true, score.value) }
    if (mission.id === 'm1') r.estimation = project.stories.etudiant?.estimation
    // On garde le meilleur score, mais les choix de la dernière partie (ils passent à la mission suivante).
    results.value[mission.id] = prev && prev.score > r.score ? { ...r, score: prev.score, stars: prev.stars } : r
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(results.value))
    } catch {
      // Pas de stockage (tests, navigation privée) : le résultat reste pour la session.
    }
  }

  // ── Effets scriptés ─────────────────────────────────────────────────────────────────────

  function runEffect(id: string) {
    const c = ctx()
    switch (id) {
      case 'm1:cr':
        return publishWorkshopReport(c)
      case 'm1:relance':
        return mail.deliver({
          from: 'client', to: ['po'], team: TEAM, important: true,
          subject: 'Remise étudiante : où en est-on ?',
          body: `Bonjour ${first('po')},\n\nMerci pour l’atelier de mardi. Notre agence attend une date pour lancer sa campagne : pouvez-vous me confirmer ce que vous allez faire, et quand ?\n\nCordialement,\nMarc Lefèvre\nResponsable digital — TechShop`,
        })
      case 'm2:mail':
        return mail.deliver({
          from: 'manager', to: ['sm', 'po'], team: TEAM, important: true,
          subject: 'Sprint 12 : on démarre aujourd’hui',
          body: `Bonjour ${first('sm')}, bonjour ${first('po')},\n\nLe sprint 12 démarre aujourd’hui, avec la remise étudiante (TS-70) que le client attend pour la rentrée.\n\n${first('sm')}, organise-le : les rituels de l’équipe ne sont pas encore dans l’agenda. Le sprint planning a lieu aujourd’hui à 10 h 30.\n${first('po')}, le backlog doit être prêt pour le planning.\n\nPour la capacité : la vélocité des 3 derniers sprints est de 21, 18 et 24 points. Karim est en congé mercredi, Julie en formation jeudi.\n\nBonne semaine,\nClaire`,
        })
      case 'm2:sprint': {
        const ids = (c.answer('2.4') as string[] | undefined) ?? []
        for (const key of ids) jira.update(key, { sprint: true, team: TEAM })
        return
      }
      case 'm2:glpi': {
        const [g, d] = (c.answer('4.1') as number[] | undefined) ?? [0, 0]
        const descs = MISSION_DESC()
        const t = glpi.create(
          {
            type: 'Incident', title: 'Compte verrouillé sur la base de dev — Karim Benali', description: descs[d ?? 0] ?? '',
            urgency: 'Haute', category: 'Compte / accès', requester: personForRole('sm', TEAM).name, group: (['support', 'admin', 'securite'] as const)[g ?? 0],
          },
          stamp(),
        )
        // Mauvais groupe : le ticket fait un détour avant d'arriver au support.
        if (g !== 0) {
          clock.goTo(clock.day, clock.minutes + 60)
          glpi.escalate(t.id, 'support', 'Thomas Girard', 'Un compte utilisateur verrouillé relève du support, pas de l’infrastructure.', stamp())
        }
        clock.goTo(clock.day, clock.minutes + 30)
        glpi.assign(t.id, 'Yanis Morel', stamp())
        glpi.addFollowup(t.id, 'Yanis Morel', 'Compte déverrouillé, mot de passe inchangé. Karim peut se reconnecter.', stamp())
        glpi.setStatus(t.id, 'solved', stamp())
        return
      }
      case 'm2:julie':
        if (c.answer('4.3') === 0)
          mail.deliver({
            from: 'client', to: ['po', 'qa', 'ba'], team: TEAM,
            subject: 'Re : TS-70, carte qui expire le jour de la commande',
            body: `Bonjour ${first('po')},\n\nBonne question : la carte est valide jusqu’à sa date de fin incluse. Une commande passée ce jour-là a donc droit à la remise.\n\nCordialement,\nMarc Lefèvre`,
          })
        return
      case 'm2:client':
        mail.deliver({
          from: 'client', to: ['dev', 'sm'], team: TEAM, important: true,
          subject: 'Remise enseignants vite fait',
          body: `Bonjour Karim (Inès en copie),\n\nPendant que vous y êtes, ajoutez la remise enseignants vite fait, c’est 5 minutes. On aimerait l’annoncer en même temps que la remise étudiante.\n\nMerci !\nMarc Lefèvre`,
        })
        mail.deliver({
          from: 'sm', to: ['po'], team: TEAM,
          subject: 'TR : Remise enseignants vite fait',
          body: `${first('po')}, Marc a écrit directement à Karim pour ajouter la remise enseignants au sprint. C’est toi qui décides du contenu du produit : peux-tu lui répondre ?\n\n${first('sm')}`,
        })
        return
      case 'm2:retro':
        return publishRetro(c)
    }
  }

  /** Descriptions du ticket GLPI (mission 2, tâche 4.1), dans l'ordre des options. */
  const MISSION_DESC = () => {
    const t = mission?.tasks.find((x) => x.id === '4.1')
    return t?.ui?.type === 'form' ? t.ui.fields[1]!.options.map((o) => o.text) : []
  }

  function publishWorkshopReport(c: Ctx) {
    const qa = ['2.2', '2.3'].flatMap((id) => {
      const ui = mission!.tasks.find((x) => x.id === id)?.ui
      if (ui?.type !== 'questions') return []
      return ((c.answer(id) as number[] | undefined) ?? []).map((i) => ui.options[i]!)
    })
    docs.upsert({
      id: 'cr-atelier-ts70', title: 'CR — Atelier client remise étudiante', parent: 'cr', author: personForRole('ba', TEAM).name, updatedAt: stamp(),
      html: `<p>Atelier de cadrage avec Marc Lefèvre (TechShop), en visio. Présents : ${personForRole('ba', TEAM).name} (BA), ${personForRole('po', TEAM).name} (PO).</p><h2>Questions et réponses</h2><ul>${qa
        .map((x) => `<li><strong>${esc(x.text)}</strong><br>${esc(x.reply ?? '')}</li>`)
        .join('')}</ul>`,
    })
  }

  function publishRetro(c: Ctx) {
    const t = mission!.tasks.find((x) => x.id === '5.4')
    const opts = t?.ui?.type === 'choice' ? val(t.ui.options, c) : []
    const action = opts[c.answer('5.4') as number]?.text ?? ''
    docs.upsert({
      id: 'retro-sprint12', title: 'Rétro — Sprint 12', parent: 'cr', author: personForRole('sm', TEAM).name, updatedAt: stamp(),
      html: `<h2>Post-its</h2><ul><li>Le daily était court</li><li>Je suis resté bloqué une demi-journée</li><li>Le client m’a écrit directement</li><li>La question sur la date d’expiration aurait dû être vue avant</li><li>Bonne ambiance</li></ul><h2>Action retenue</h2><p>${esc(action)}</p>`,
    })
  }

  /** Mission 2 : le backlog de Courrier Sud existe dans Jira (TS-70 avec l'estimation du PO en mission 1). */
  function setupSprint12() {
    for (const it of backlog(ctx()))
      jira.add({
        key: it.id, type: it.id === 'TS-71' ? 'bug' : 'story', summary: it.label.split(' · ')[1]!, description: it.ready ? 'Spec publiée, critères d’acceptation validés.' : 'À préciser : pas encore prêt.',
        status: 'todo', priority: it.id === 'TS-71' ? 'highest' : 'medium', assignee: null, reporter: 'po', points: it.points || null, epic: null, sprint: false, labels: [], team: TEAM,
      } as never)
  }

  return {
    active, mission, progress, act, results, current, states, complete, score, groups, actTitle, otherRole, placeOk, windowTask, windowOpen,
    switchRole, replyTaskFor, submit, ctx,
  }
})

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)
