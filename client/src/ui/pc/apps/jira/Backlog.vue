<script setup lang="ts">
import { useGameStore } from '@/stores/game'
import { computed } from 'vue'
import type { Issue } from '@/data/apps/jira'
import { personForRole } from '@/data/people'
import { useJiraStore } from '@/stores/jira'
import Avatar from '../common/Avatar.vue'
import { epicOf, PriorityIcon, statusLabel, TypeIcon } from './JiraBits'

const emit = defineEmits<{ open: [key: string] }>()
const jira = useJiraStore()
const game = useGameStore()

const points = (list: Issue[]) => list.reduce((s, i) => s + (i.points ?? 0), 0)
const sections = computed(() => [
  { id: 'sprint', title: `TS Sprint 12 · ${game.team.court}`, sub: '7 déc. – 18 déc.', list: jira.sprintSeenBy(game.roleId, game.teamId) },
  { id: 'backlog', title: 'Backlog', sub: `${jira.backlogIssues.length} tickets`, list: jira.backlogIssues },
])
</script>

<template>
  <div class="backlog">
    <h1>Backlog</h1>
    <div v-for="s in sections" :key="s.id" class="section">
      <div class="shead">
        <b>{{ s.title }}</b><span class="sub">{{ s.sub }}</span>
        <span class="spacer" />
        <span class="jira-points" title="Story points">{{ points(s.list) }}</span>
        <button v-if="s.id === 'sprint'" class="ghost" disabled>Terminer le sprint</button>
      </div>
      <div v-if="!s.list.length" class="empty">Aucun ticket.</div>
      <div v-for="(i, idx) in s.list" :key="i.key" class="row" @click="emit('open', i.key)">
        <TypeIcon :type="i.type" />
        <span class="key">{{ i.key }}</span>
        <span class="sum">{{ i.summary }}</span>
        <span v-if="epicOf(i.epic)" class="jira-epic" :style="{ background: epicOf(i.epic)!.color }">{{ epicOf(i.epic)!.name }}</span>
        <span class="jira-lozenge" :class="i.status">{{ statusLabel(i.status) }}</span>
        <span class="jira-points">{{ i.points ?? '-' }}</span>
        <PriorityIcon :priority="i.priority" />
        <Avatar v-if="i.assignee" :name="personForRole(i.assignee, i.team ?? game.teamId).name" :color="personForRole(i.assignee, i.team ?? game.teamId).color" :size="22" />
        <span v-else class="noav" />
        <span class="tools" @click.stop>
          <button title="Monter" :disabled="idx === 0" @click="jira.move(i.key, -1)">▲</button>
          <button title="Descendre" :disabled="idx === s.list.length - 1" @click="jira.move(i.key, 1)">▼</button>
          <button
            class="send"
            :title="i.sprint ? 'Renvoyer au backlog' : 'Ajouter au sprint'"
            @click="jira.update(i.key, { sprint: !i.sprint })"
          >{{ i.sprint ? '↓ Backlog' : '↑ Sprint' }}</button>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backlog {
  flex: 1;
  overflow: auto;
  padding-bottom: 20px;
}
h1 {
  font-size: 1.3rem;
  font-weight: 600;
  margin-bottom: 12px;
}
.section {
  background: #f7f8f9;
  border-radius: 6px;
  padding: 8px;
  margin-bottom: 14px;
}
.shead {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 6px 8px;
}
.sub {
  color: #626f86;
}
.spacer {
  flex: 1;
}
.ghost {
  font: inherit;
  border: none;
  background: #e9ebee;
  border-radius: 3px;
  padding: 5px 10px;
  color: #44546f;
}
.empty {
  padding: 10px;
  color: #626f86;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border: 1px solid #f1f2f4;
  padding: 7px 10px;
  cursor: pointer;
  margin-bottom: -1px;
}
.row:hover {
  background: #f1f2f4;
}
.key {
  color: #44546f;
  font-weight: 600;
  width: 46px;
  flex: none;
}
.sum {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.noav {
  width: 22px;
}
.tools {
  display: flex;
  gap: 2px;
}
.tools button {
  border: 1px solid #dfe1e6;
  background: #fff;
  border-radius: 3px;
  font: inherit;
  font-size: 0.68rem;
  padding: 2px 6px;
  cursor: pointer;
  color: #44546f;
}
.tools button:disabled {
  opacity: 0.35;
  cursor: default;
}
.tools .send {
  width: 70px;
}
</style>
