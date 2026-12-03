<script setup lang="ts">
import { computed, ref } from 'vue'
import { STATUSES, type IssueStatus } from '@/data/apps/jira'
import { personForRole } from '@/data/people'
import type { RoleId } from '@/data/roles'
import { useGameStore } from '@/stores/game'
import { useJiraStore } from '@/stores/jira'
import Avatar from '../common/Avatar.vue'
import { epicOf, PriorityIcon, TypeIcon } from './JiraBits'

const emit = defineEmits<{ open: [key: string] }>()
const jira = useJiraStore()
const game = useGameStore()

const query = ref('')
const onlyMine = ref(false)
const person = ref<RoleId | null>(null)
const dragKey = ref<string | null>(null)
const over = ref<IssueStatus | null>(null)

const assignees = computed(() => [...new Set(jira.sprintSeenBy(game.roleId, game.teamId).map((i) => i.assignee).filter(Boolean))] as RoleId[])

const filtered = computed(() =>
  jira.sprintSeenBy(game.roleId, game.teamId).filter((i) => {
    if (onlyMine.value && i.assignee !== game.roleId) return false
    if (person.value && i.assignee !== person.value) return false
    const q = query.value.trim().toLowerCase()
    return !q || (i.key + ' ' + i.summary).toLowerCase().includes(q)
  }),
)
const column = (s: IssueStatus) => filtered.value.filter((i) => i.status === s)

function drop(s: IssueStatus) {
  if (dragKey.value) jira.setStatus(dragKey.value, s)
  dragKey.value = null
  over.value = null
}
</script>

<template>
  <div class="board">
    <div class="titlebar">
      <h1>Tableau TS — Sprint 12</h1>
      <span class="goal">Objectif : panier persistant et recette du calcul de remise</span>
    </div>
    <div class="filters">
      <label class="q"><input v-model="query" placeholder="Rechercher sur ce tableau" /></label>
      <div class="avatars">
        <span v-for="a in assignees" :key="a" class="av" :class="{ on: person === a }" @click="person = person === a ? null : a">
          <Avatar :name="personForRole(a, game.teamId).name" :color="personForRole(a, game.teamId).color" :size="28" />
        </span>
      </div>
      <button class="quick" :class="{ on: onlyMine }" @click="onlyMine = !onlyMine">Mes tickets</button>
    </div>
    <div class="columns">
      <div
        v-for="s in STATUSES"
        :key="s.id"
        class="col"
        :class="{ over: over === s.id }"
        @dragover.prevent="over = s.id"
        @dragleave="over = over === s.id ? null : over"
        @drop.prevent="drop(s.id)"
      >
        <div class="colhead">{{ s.label }} <span>{{ column(s.id).length }}</span></div>
        <div
          v-for="i in column(s.id)"
          :key="i.key"
          class="card"
          draggable="true"
          @dragstart="dragKey = i.key"
          @dragend="dragKey = null; over = null"
          @click="emit('open', i.key)"
        >
          <div class="sum">{{ i.summary }}</div>
          <span v-if="epicOf(i.epic)" class="jira-epic" :style="{ background: epicOf(i.epic)!.color }">{{ epicOf(i.epic)!.name }}</span>
          <div class="foot">
            <TypeIcon :type="i.type" />
            <span class="key" :class="{ done: i.status === 'done' }">{{ i.key }}</span>
            <span class="spacer" />
            <span v-if="i.points !== null" class="jira-points">{{ i.points }}</span>
            <PriorityIcon :priority="i.priority" />
            <Avatar v-if="i.assignee" :name="personForRole(i.assignee, i.team ?? game.teamId).name" :color="personForRole(i.assignee, i.team ?? game.teamId).color" :size="22" />
            <span v-else class="unassigned" title="Non attribué">?</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.titlebar {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-bottom: 10px;
}
h1 {
  font-size: 1.3rem;
  font-weight: 600;
}
.goal {
  color: #626f86;
}
.filters {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.q input {
  border: 1px solid #dfe1e6;
  border-radius: 3px;
  padding: 6px 10px;
  font: inherit;
  width: 220px;
}
.avatars {
  display: flex;
}
.av {
  margin-left: -4px;
  border: 2px solid #fff;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
}
.av.on {
  border-color: #0c66e4;
}
.quick {
  border: none;
  background: none;
  font: inherit;
  color: #44546f;
  padding: 6px 10px;
  border-radius: 3px;
  cursor: pointer;
}
.quick.on {
  background: #e9f2ff;
  color: #0c66e4;
  font-weight: 600;
}
.columns {
  flex: 1;
  display: flex;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding-bottom: 12px;
}
.col {
  flex: 1;
  min-width: 190px;
  background: #f7f8f9;
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: background 0.1s;
}
.col.over {
  background: #e9f2ff;
}
.colhead {
  font-size: 0.7rem;
  font-weight: 700;
  color: #626f86;
  text-transform: uppercase;
  padding: 4px 4px 6px;
}
.colhead span {
  margin-left: 4px;
}
.card {
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 1px 1px rgba(9, 30, 66, 0.25), 0 0 1px rgba(9, 30, 66, 0.31);
  padding: 9px 10px;
  cursor: grab;
  display: flex;
  flex-direction: column;
  gap: 7px;
  align-items: flex-start;
}
.card:hover {
  background: #f1f2f4;
}
.sum {
  line-height: 1.35;
}
.foot {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}
.key {
  color: #44546f;
  font-weight: 600;
  font-size: 0.74rem;
}
.key.done {
  text-decoration: line-through;
}
.spacer {
  flex: 1;
}
.unassigned {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #dfe1e6;
  color: #626f86;
  display: grid;
  place-items: center;
  font-size: 0.7rem;
}
</style>
