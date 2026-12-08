<script setup lang="ts">
import { occursOn } from '@/logic/recurrence'
import { computed } from 'vue'
import { initials } from '@/data/people'
import { levelOf } from '@/logic/hud'
import { hhmm } from '@/logic/rooms'
import { isInvited, useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'
import { findRequest } from '@/data/requests'
import { useRequestsStore } from '@/stores/requests'
import { useTasksStore } from '@/stores/tasks'

const game = useGameStore()
const tasks = useTasksStore()
const clock = useClockStore()
const calendar = useCalendarStore()
const project = useProjectStore()
const requests = useRequestsStore()

const me = computed(() => game.me)
const lvl = computed(() => levelOf(Math.max(0, project.contrib[game.roleId]) + tasks.current.points))

interface RoleTask {
  label: string
  meta: string
  done: boolean
}

/** Découverte du rôle, réunions du jour, travail en attente sur le projet (pas d'objectif chiffré). */
const roleTasks = computed<RoleTask[]>(() => {
  const p = tasks.current
  const list: RoleTask[] = [{ label: 'Découvrir ton rôle', meta: p.introSeen ? 'Fait' : 'Mon poste', done: p.introSeen }]
  const meetings = calendar.events
    .filter((e) => occursOn(e, clock.day) && isInvited(e, game.roleId, game.teamId))
    .sort((a, b) => a.start - b.start)
  for (const e of meetings) {
    const done = clock.minutes >= e.start + e.duration
    list.push({ label: e.title, meta: done ? 'Fait' : hhmm(e.start), done })
  }
  // Le SM planifie lui-même le daily (il n'est pas dans l'agenda de départ).
  if (game.roleId === 'sm' && !calendar.events.some((e) => e.type === 'daily' && game.concernsMe(e.team) && (e.repeat === 'daily' || e.day >= clock.day)))
    list.push({ label: 'Planifier le daily stand-up', meta: 'Outlook', done: false })
  // Demande du jour d'un collègue, du client ou de la direction.
  for (const q of requests.openFor(game.roleId)) {
    const r = findRequest(q.requestId)
    if (r) list.push({ label: `Répondre : ${r.subject}`, meta: r.channel === 'glpi' ? 'GLPI' : 'Outlook', done: false })
  }
  for (const t of project.todoFor(game.roleId).slice(0, 4)) list.push({ label: t.text, meta: t.lot.key, done: false })
  list.push({ label: 'Lots du projet en production', meta: `${project.delivered} / ${project.myLots.length}`, done: project.delivered === project.myLots.length })
  return list
})
const doneCount = computed(() => roleTasks.value.filter((t) => t.done).length)
</script>

<template>
  <div class="apanel row card">
    <div class="avatar atitle" :title="me.name">{{ initials(me.name) }}</div>
    <div class="col info">
      <div class="alabel">Ton rôle · Niv. {{ lvl.level }}</div>
      <div class="atitle name">{{ game.role.nom }}</div>
      <div class="row xp">
        <div class="abar" style="flex: 1"><div :style="{ width: `${(lvl.xp / lvl.xpMax) * 100}%`, background: 'var(--ath-accent)' }" /></div>
        <span>{{ lvl.xp }} / {{ lvl.xpMax }} XP</span>
      </div>
    </div>
  </div>
  <div class="apanel col tasks">
    <div class="row between"><span class="alabel">Tâches du rôle</span><span class="count">{{ doneCount }} / {{ roleTasks.length }}</span></div>
    <div class="col list">
      <div v-for="(t, i) in roleTasks" :key="i" class="row task" :class="{ done: t.done }">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" :stroke="t.done ? '#4ADE80' : '#6B7480'" :stroke-width="t.done ? 2.5 : 2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="1" />
          <path v-if="t.done" d="M8 12l3 3 5-6" />
        </svg>
        <span class="t">{{ t.label }}</span>
        <span class="meta">{{ t.meta }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.card {
  gap: 14px;
  padding: 14px;
}
.avatar {
  width: 52px;
  height: 52px;
  flex: none;
  background: var(--ath-accent);
  color: var(--ath-ink);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
}
.info {
  flex: 1;
  gap: 4px;
  min-width: 0;
}
.name {
  font-size: 19px;
}
.xp {
  gap: 8px;
}
.xp span {
  font-size: 11px;
  color: var(--ath-muted);
}
.tasks {
  padding: 12px 14px;
  gap: 8px;
}
.count {
  font-size: 12px;
  color: var(--ath-muted);
}
.list {
  gap: 8px;
}
.task {
  gap: 10px;
}
.task svg {
  flex: none;
}
.t {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.task.done .t {
  color: var(--ath-dim);
}
.meta {
  font-size: 12px;
  color: var(--ath-muted);
}
</style>
