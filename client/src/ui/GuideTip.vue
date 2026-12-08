<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getPcApp, type PcAppId } from '@/data/workstation'
import { findRequest } from '@/data/requests'
import { guideFor, type Mission } from '@/logic/guide'
import { isComplete } from '@/logic/tasks'
import { useAdStore } from '@/stores/ad'
import { useAttackStore } from '@/stores/attack'
import { useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useEnvConfigStore } from '@/stores/envconfig'
import { useFieldworkStore } from '@/stores/fieldwork'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'
import { useNetworkStore } from '@/stores/network'
import { useRequestsStore } from '@/stores/requests'
import { useProjectStore } from '@/stores/project'
import { useTasksStore } from '@/stores/tasks'
import { useWelcomeStore } from '@/stores/welcome'
import { useSettingsStore } from '@/stores/settings'

const game = useGameStore()
const tasks = useTasksStore()
const project = useProjectStore()
const welcome = useWelcomeStore()
const settings = useSettingsStore()
const incident = useIncidentStore()
const attack = useAttackStore()
const network = useNetworkStore()
const adStore = useAdStore()
const fieldwork = useFieldworkStore()
const envconfig = useEnvConfigStore()
const requests = useRequestsStore()
const calendar = useCalendarStore()
const clock = useClockStore()

/** Sur le poste : posé en bas, au-dessus de la barre des tâches (la bulle s'ouvre vers le haut). */
const props = defineProps<{ docked?: boolean }>()
const open = ref(false)

const appName = (id: PcAppId) => getPcApp(id)?.nom ?? id

/** Travail du rôle hors lots du projet : urgences d'abord. Où aller, jamais quoi répondre. */
const missions = computed<Mission[]>(() => {
  const r = game.roleId
  const out: Mission[] = []
  const panne = incident.current
  if (panne && !panne.closed) {
    if (r === 'support' && !panne.diagnosis) out.push({ kind: 'incident-support', text: 'Diagnostiquer la panne réseau', app: 'glpi', appName: appName('glpi'), urgent: true })
    if (r === 'admin') out.push({ kind: 'incident-admin', text: 'Rétablir le réseau de l’open space', place: 'en salle serveurs', urgent: true })
  }
  const atk = attack.current
  if (r === 'cyber' && atk && atk.alerted && !atk.closed) out.push({ kind: 'attack', text: 'Répondre à l’alerte de sécurité', app: 'siem', appName: appName('siem'), urgent: true })
  if (r === 'sm' && !calendar.events.some((e) => e.type === 'daily' && game.concernsMe(e.team) && (e.repeat === 'daily' || e.day >= clock.day)))
    out.push({ kind: 'daily-sm', text: 'Planifier le daily de l’équipe', app: 'outlook', appName: appName('outlook') })
  if (r === 'support' && fieldwork.active && fieldwork.current)
    out.push({ kind: 'fieldwork', text: `Intervention : ${fieldwork.current.titre}`, place: 'chez l’utilisateur (voir le ticket GLPI)' })
  if (r === 'admin' && network.current && !network.mine.result)
    out.push({ kind: 'network', text: `Bon d’intervention : ${network.current.titre}`, place: 'en salle serveurs' })
  if ((r === 'admin' || r === 'support') && adStore.current && !adStore.mine.result)
    out.push({ kind: 'ad', text: `Annuaire : ${adStore.current.titre}`, app: 'ad', appName: appName('ad') })
  if (r === 'devops' && envconfig.current && !envconfig.mine.result)
    out.push({ kind: 'envconfig', text: `Environnements : ${envconfig.current.titre}`, app: 'pipelines', appName: appName('pipelines') })
  for (const it of requests.openFor(r)) {
    const req = findRequest(it.requestId)
    if (!req) continue
    const app = req.channel === 'glpi' ? 'glpi' : 'outlook'
    out.push({ kind: 'request', text: `Répondre à : ${req.subject}`, app, appName: appName(app) })
  }
  return out
})

/** Raccourcis, avec les touches choisies dans les paramètres. */
const SHORTCUTS = computed(() => {
  const k = settings.label
  return [
    [`${k('fwd')}${k('left')}${k('back')}${k('right')}`, 'se déplacer'],
    [k('run'), 'courir'],
    [`Souris / ${k('turnLeft')} ${k('turnRight')}`, 'regarder'],
    [k('interact'), 'interagir · parler · se lever'],
    ['1–6', 'barre rapide'],
    [k('bag'), 'sac'],
    [k('phone'), 'téléphone'],
    [k('mute'), 'couper le son'],
    ['F1', 'que faire ?'],
  ]
})

const guide = computed(() => {
  const t = tasks.task
  const p = tasks.current
  return guideFor({
    role: game.roleId,
    pcOpen: game.pcOpen,
    pcApp: game.pcApp,
    pcAppName: getPcApp(game.pcApp)?.nom,
    prompt: game.prompt,
    seatedAt: game.seat && game.seat.kind !== 'desk' ? game.seat.place : null,
    introSeen: p.introSeen,
    tutoDone: tasks.tutoDone,
    tutoTotal: tasks.tutos.length,
    task: t ? { kind: t.kind, tuto: !!t.tuto, multi: t.kind === 'choisir' && t.answers.length > 1 } : null,
    complete: !!t && !!p.answer && isComplete(t, p.answer),
    validated: !!p.result,
    onboarding: !welcome.active ? null : welcome.state.step === 'depart' ? 'depart' : welcome.deskOpen ? 'poste' : 'ecoute',
    todo: (() => {
      const next = project.todoFor(game.roleId)[0]
      return next ? { text: next.text, app: next.app, appName: getPcApp(next.app)?.nom ?? next.app } : null
    })(),
    missions: missions.value,
  })
})

// F1 : ouvrir / fermer l'aide (T est la touche du téléphone).
function onKey(e: KeyboardEvent) {
  if (e.key === 'F1') {
    e.preventDefault()
    open.value = !open.value
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="guide" :class="{ docked: props.docked }">
    <button class="apanel row pill" :title="open ? 'Masquer l’aide (F1)' : 'Que faire ? (F1)'" @click="open = !open">
      <span class="q">?</span>
      <span class="obj">{{ settings.text(guide.objectif) }}</span>
      <span class="akbd">{{ open ? '▲' : 'F1' }}</span>
    </button>
    <div v-if="open" class="col bubble">
      <p class="action">{{ settings.text(guide.action) }}</p>
      <template v-if="guide.comment.length">
        <span class="how">Comment faire</span>
        <ol class="steps">
          <li v-for="(s, i) in guide.comment" :key="i"><span class="mark">{{ i + 1 }}</span>{{ settings.text(s) }}</li>
        </ol>
      </template>
      <ol v-else>
        <li v-for="(s, i) in guide.etapes" :key="i" :class="{ done: s.done, cur: s.current }">
          <span class="mark">{{ s.done ? '✓' : i + 1 }}</span>{{ settings.text(s.t) }}
        </li>
      </ol>
      <p class="tip"><b>Où trouver l’info ?</b> {{ settings.text(guide.astuce) }}</p>
      <div v-if="!props.docked" class="keys">
        <span v-for="[k, l] in SHORTCUTS" :key="k"><span class="akbd">{{ k }}</span> {{ l }}</span>
      </div>
      <p class="foot">Le guide t’indique quoi faire et où cliquer, jamais la réponse.</p>
    </div>
  </div>
</template>

<style scoped>
.guide {
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 560px;
}
.pill {
  gap: 10px;
  padding: 6px 10px 6px 6px;
  color: var(--ath-text);
  cursor: pointer;
}
.pill:hover {
  border-color: var(--ath-accent);
}
.q {
  width: 22px;
  height: 22px;
  flex: none;
  background: var(--ath-accent);
  color: var(--ath-ink);
  display: grid;
  place-items: center;
  font-weight: 700;
}
.obj {
  font-weight: 600;
}
/* Sur le poste : en bas, au-dessus de la barre des tâches ; la bulle s'ouvre vers le haut. */
.guide.docked {
  top: auto;
  bottom: calc(1vh + 50px);
  flex-direction: column-reverse;
}
.guide.docked .bubble {
  margin: 0 0 10px;
}
.how {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ath-accent);
}
ol.steps li {
  align-items: flex-start;
  color: var(--ath-text);
}
.bubble {
  margin-top: 10px;
  width: 520px;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  padding: 12px 14px;
  line-height: 1.5;
  gap: 8px;
  pointer-events: auto;
  cursor: auto;
}
.action {
  font-size: 14px;
}
ol {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
}
li {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ath-muted);
}
li.done {
  color: var(--ath-ok);
}
li.cur {
  color: var(--ath-text);
  font-weight: 700;
}
.mark {
  width: 18px;
  height: 18px;
  flex: none;
  border: 2px solid var(--ath-border);
  display: grid;
  place-items: center;
  font-size: 10px;
}
li.done .mark {
  background: var(--ath-ok);
  border-color: var(--ath-ok);
  color: var(--ath-ink);
}
li.cur .mark {
  border-color: var(--ath-accent);
}
.tip {
  background: rgba(255, 255, 255, 0.05);
  padding: 6px 8px;
}
.keys {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 11px;
  color: var(--ath-muted);
}
.foot {
  font-size: 11px;
  color: var(--ath-dim);
}
</style>
