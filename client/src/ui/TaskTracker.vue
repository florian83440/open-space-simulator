<script setup lang="ts">
import { computed } from 'vue'
import { PEOPLE, personForRole } from '@/data/people'
import { progressColor } from '@/logic/hud'
import { isComplete, maxPoints } from '@/logic/tasks'
import { useGameStore } from '@/stores/game'
import { useGlpiStore } from '@/stores/glpi'
import { useJiraStore } from '@/stores/jira'
import { useProjectStore } from '@/stores/project'
import type { Stage } from '@/logic/project'
import { useTasksStore } from '@/stores/tasks'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()

interface Tracked {
  key: string
  title: string
  /** 0..1 */
  progress: number
  desc: string
  from: string
  due: string
  rewardLabel: string
  reward: string
}

const MAX_ITEMS = 4
const COLOR = { warn: 'var(--ath-warn)', accent: 'var(--ath-accent)', ok: 'var(--ath-ok)' }
const JIRA_PROGRESS = { todo: 0, progress: 0.5, review: 0.8, done: 1 } as const
const GLPI_PROGRESS: Record<string, number> = { new: 0, assigned: 0.3, planned: 0.5, waiting: 0.6 }

const game = useGameStore()
const tasks = useTasksStore()
const jira = useJiraStore()
const glpi = useGlpiStore()

const manager = PEOPLE.manager!.name
const client = PEOPLE.client!.name
const project = useProjectStore()
const STAGE_PROGRESS: Record<Stage, number> = { attente: 0, besoin: 0.1, spec: 0.3, pret: 0.5, valide: 0.8, livre: 1, incident: 0.6 }

/** Ce qui est en cours pour le rôle : la tâche de « Mon poste », ses tickets Jira et GLPI. */
const items = computed<Tracked[]>(() => {
  const list: Tracked[] = []
  const p = tasks.current
  const t = tasks.task
  if (!p.introSeen) {
    list.push({
      key: 'intro', title: 'Prendre ton poste', progress: 0,
      desc: 'Installe-toi à un poste libre (vise-le et appuie sur [[interact]]), puis ouvre « Mon poste » pour découvrir ton rôle.',
      from: manager, due: 'Ce matin', rewardLabel: 'Récompense', reward: 'Accès à tes tâches',
    })
  }
  // Le projet d'abord : ce que l'équipe attend de ce rôle, lot par lot.
  const todo = project.todoFor(game.roleId)
  for (const it of todo) {
    const st = project.stages[it.lot.id]!
    list.push({
      key: `lot-${it.lot.id}`, title: it.text, progress: STAGE_PROGRESS[st], desc: `${it.lot.key} — ${it.lot.titre}. Étape actuelle : ${project.stageInfo(st).label}.`,
      from: st === 'besoin' ? client : 'L’équipe projet', due: 'À ton rythme', rewardLabel: 'Valeur pour le client', reward: `${it.lot.valeur} pts/min en production`,
    })
  }
  if (p.introSeen && t && !todo.length) {
    const progress = p.result ? 1 : p.answer && isComplete(t, p.answer) ? 0.75 : 0.25
    list.push({
      key: t.id, title: `Entraînement : ${t.titre}`, progress, desc: t.consigne, from: t.tuto ? 'Tutoriel' : manager, due: 'Facultatif',
      rewardLabel: 'Récompense', reward: `jusqu'à +${maxPoints(t)} XP`,
    })
  }
  const lotKeys = new Set(todo.map((x) => x.lot.key))
  for (const i of jira.sprintSeenBy(game.roleId, game.teamId)) {
    if (i.assignee !== game.roleId || i.status === 'done' || lotKeys.has(i.key)) continue
    list.push({
      key: i.key, title: `${i.key} · ${i.summary}`, progress: JIRA_PROGRESS[i.status], desc: i.description,
      from: personForRole(i.reporter, i.team ?? game.teamId).name, due: `Fin du sprint`,
      rewardLabel: 'Estimation', reward: i.points ? `${i.points} points` : 'non estimé',
    })
  }
  const me = game.me.name
  for (const k of glpi.tickets) {
    if (k.assignee !== me || !(k.status in GLPI_PROGRESS)) continue
    list.push({
      key: `glpi-${k.id}`, title: `#${k.id} · ${k.title}`, progress: GLPI_PROGRESS[k.status]!, desc: k.description,
      from: k.requester, due: `Urgence ${k.urgency.toLowerCase()}`, rewardLabel: 'Catégorie', reward: k.category,
    })
  }
  return list.slice(0, MAX_ITEMS)
})
</script>

<template>
  <div class="apanel col tracker">
    <div class="row between"><span class="alabel">Suivi de tâches</span><span class="hint">Survole pour le détail</span></div>
    <div class="col" style="gap: 10px">
      <div v-for="k in items" :key="k.key" class="col item">
        <div class="row between" style="gap: 10px">
          <span class="ttl">{{ k.title }}</span>
          <span :style="{ color: COLOR[progressColor(k.progress)] }">{{ Math.round(k.progress * 100) }}%</span>
        </div>
        <div class="abar" style="height: 5px">
          <div :style="{ width: `${k.progress * 100}%`, background: COLOR[progressColor(k.progress)] }" />
        </div>
        <div class="tooltip" role="tooltip">
          <span class="atitle" style="font-size: 15px">{{ k.title }}</span>
          <span class="desc">{{ settings.text(k.desc) }}</span>
          <div class="row meta"><span>Demandé par {{ k.from }}</span><span>Échéance : {{ k.due }}</span></div>
          <span class="reward">{{ k.rewardLabel }} : {{ k.reward }}</span>
        </div>
      </div>
      <div v-if="!items.length" class="empty">Rien en cours. Ouvre « Mon poste » pour la suite.</div>
    </div>
  </div>
</template>

<style scoped>
.tracker {
  position: absolute;
  left: 24px;
  bottom: 24px;
  width: 360px;
  padding: 14px;
  gap: 10px;
  /* L'info-bulle passe au-dessus de la barre rapide. */
  z-index: 5;
}
.hint {
  font-size: 11px;
  color: var(--ath-dim);
}
.item {
  position: relative;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.03);
  gap: 6px;
}
.item:hover {
  background: rgba(255, 255, 255, 0.08);
}
.ttl {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tooltip {
  display: none;
  position: absolute;
  left: calc(100% + 14px);
  bottom: 0;
  width: 260px;
  padding: 12px 14px;
  background: var(--ath-ink);
  border: 2px solid var(--ath-accent);
  box-shadow: 4px 4px 0 rgba(0, 0, 0, 0.5);
  flex-direction: column;
  gap: 6px;
  z-index: 5;
}
.item:hover .tooltip {
  display: flex;
}
.desc {
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 6;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.meta {
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ath-muted);
}
.reward {
  font-size: 12px;
  font-weight: 600;
  color: var(--ath-accent);
}
.empty {
  font-size: 12px;
  color: var(--ath-dim);
}
</style>
