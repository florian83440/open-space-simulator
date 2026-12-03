<script setup lang="ts">
import { useGameStore } from '@/stores/game'
import { computed } from 'vue'
import { EPICS, ISSUE_TYPES, PRIORITIES, STATUSES } from '@/data/apps/jira'
import { personForRole } from '@/data/people'
import { ROLES } from '@/data/roles'
import { useJiraStore } from '@/stores/jira'
import Avatar from '../common/Avatar.vue'
import { TypeIcon } from './JiraBits'

const props = defineProps<{ issueKey: string }>()
const emit = defineEmits<{ close: [] }>()
const jira = useJiraStore()
const game = useGameStore()
const issue = computed(() => jira.find(props.issueKey))
</script>

<template>
  <div v-if="issue" class="overlay" @click.self="emit('close')">
    <div class="modal">
      <header>
        <span class="crumb">
          <span v-if="issue.epic">{{ EPICS.find((e) => e.key === issue!.epic)?.name }} / </span>
          <TypeIcon :type="issue.type" /> {{ issue.key }}
        </span>
        <button class="x" @click="emit('close')">✕</button>
      </header>
      <div class="cols">
        <div class="left">
          <input v-model="issue.summary" class="summary" />
          <label class="lab">Description</label>
          <textarea v-model="issue.description" placeholder="Ajouter une description…" />
          <label class="lab">Activité</label>
          <p class="activity">Créé par {{ personForRole(issue.reporter, issue.team ?? game.teamId).name }}.</p>
        </div>
        <aside class="right">
          <select v-model="issue.status" class="status" :class="issue.status">
            <option v-for="s in STATUSES" :key="s.id" :value="s.id">{{ s.label }}</option>
          </select>
          <div class="details">
            <div class="dh">Détails</div>
            <label>Responsable</label>
            <div class="person">
              <Avatar v-if="issue.assignee" :name="personForRole(issue.assignee, issue.team ?? game.teamId).name" :color="personForRole(issue.assignee, issue.team ?? game.teamId).color" :size="22" />
              <select v-model="issue.assignee">
                <option :value="null">Non attribué</option>
                <option v-for="r in ROLES" :key="r.id" :value="r.id">{{ personForRole(r.id, issue.team ?? game.teamId).name }}</option>
              </select>
            </div>
            <label>Rapporteur</label>
            <div class="person"><Avatar :name="personForRole(issue.reporter, issue.team ?? game.teamId).name" :color="personForRole(issue.reporter, issue.team ?? game.teamId).color" :size="22" />{{ personForRole(issue.reporter, issue.team ?? game.teamId).name }}</div>
            <label>Type</label>
            <select v-model="issue.type">
              <option v-for="t in ISSUE_TYPES" :key="t.id" :value="t.id">{{ t.label }}</option>
            </select>
            <label>Priorité</label>
            <select v-model="issue.priority">
              <option v-for="p in PRIORITIES" :key="p.id" :value="p.id">{{ p.label }}</option>
            </select>
            <label>Story points</label>
            <select v-model="issue.points">
              <option :value="null">Aucun</option>
              <option v-for="n in [1, 2, 3, 5, 8, 13]" :key="n" :value="n">{{ n }}</option>
            </select>
            <label>Epic</label>
            <select v-model="issue.epic">
              <option :value="null">Aucun</option>
              <option v-for="e in EPICS" :key="e.key" :value="e.key">{{ e.name }}</option>
            </select>
            <label>Sprint</label>
            <span>{{ issue.sprint ? 'TS Sprint 12' : 'Backlog' }}</span>
            <label>Étiquettes</label>
            <span>{{ issue.labels.join(', ') || 'Aucune' }}</span>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  background: rgba(9, 30, 66, 0.54);
  display: grid;
  place-items: center;
  z-index: 10;
}
.modal {
  width: min(900px, 94%);
  max-height: 92%;
  overflow: auto;
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 8px 24px rgba(9, 30, 66, 0.4);
  padding: 16px 22px 22px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #44546f;
}
.x {
  border: none;
  background: none;
  font-size: 1rem;
  cursor: pointer;
}
.cols {
  display: flex;
  gap: 26px;
}
.left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.summary {
  font: inherit;
  font-size: 1.35rem;
  font-weight: 600;
  border: 2px solid transparent;
  border-radius: 3px;
  padding: 4px 6px;
  color: #172b4d;
}
.summary:hover,
.summary:focus {
  border-color: #dfe1e6;
  outline: none;
}
.lab {
  font-weight: 600;
  margin-top: 10px;
}
textarea {
  font: inherit;
  min-height: 180px;
  border: 1px solid #dfe1e6;
  border-radius: 3px;
  padding: 8px 10px;
  line-height: 1.5;
  resize: vertical;
}
.activity {
  color: #626f86;
}
.right {
  width: 280px;
  flex: none;
}
.status {
  font: inherit;
  font-weight: 700;
  border: none;
  border-radius: 3px;
  padding: 6px 10px;
  background: #dfe1e6;
  color: #44546f;
  margin-bottom: 12px;
  cursor: pointer;
}
.status.progress,
.status.review {
  background: #0c66e4;
  color: #fff;
}
.status.done {
  background: #1f845a;
  color: #fff;
}
.details {
  border: 1px solid #dfe1e6;
  border-radius: 3px;
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 10px 8px;
  padding: 12px;
  align-items: center;
}
.dh {
  grid-column: 1 / -1;
  font-weight: 600;
  border-bottom: 1px solid #dfe1e6;
  padding-bottom: 8px;
}
.details label {
  color: #626f86;
}
.details select {
  font: inherit;
  border: 1px solid transparent;
  background: none;
  border-radius: 3px;
  padding: 3px 2px;
  color: #172b4d;
  cursor: pointer;
}
.details select:hover {
  border-color: #dfe1e6;
}
.person {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
