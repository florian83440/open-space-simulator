<script setup lang="ts">
import { reactive } from 'vue'
import { ISSUE_TYPES, PRIORITIES, type IssuePriority, type IssueType } from '@/data/apps/jira'
import { useGameStore } from '@/stores/game'
import { useJiraStore } from '@/stores/jira'

const emit = defineEmits<{ close: []; created: [key: string] }>()
const jira = useJiraStore()
const game = useGameStore()

const form = reactive({ type: 'story' as IssueType, summary: '', description: '', priority: 'medium' as IssuePriority })

async function submit() {
  if (!form.summary.trim()) return
  const issue = await jira.create({ ...form, summary: form.summary.trim(), reporter: game.roleId })
  emit('close')
  emit('created', issue.key)
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <form class="modal" @submit.prevent="submit">
      <h2>Créer un ticket</h2>
      <label>Projet</label>
      <div class="ro">TechShop (TS)</div>
      <label>Type de ticket</label>
      <select v-model="form.type">
        <option v-for="t in ISSUE_TYPES.filter((t) => t.id !== 'epic')" :key="t.id" :value="t.id">{{ t.label }}</option>
      </select>
      <label>Résumé <em>*</em></label>
      <input v-model="form.summary" />
      <label>Description</label>
      <textarea v-model="form.description" />
      <label>Priorité</label>
      <select v-model="form.priority">
        <option v-for="p in PRIORITIES" :key="p.id" :value="p.id">{{ p.label }}</option>
      </select>
      <footer>
        <button type="button" class="ghost" @click="emit('close')">Annuler</button>
        <button type="submit" class="primary" :disabled="!form.summary.trim()">Créer</button>
      </footer>
    </form>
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
  width: min(560px, 94%);
  background: #fff;
  border-radius: 4px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
h2 {
  font-size: 1.15rem;
  margin-bottom: 8px;
}
label {
  font-weight: 600;
  color: #44546f;
  font-size: 0.74rem;
  margin-top: 6px;
}
em {
  color: #c9372c;
}
.ro {
  color: #172b4d;
}
input,
select,
textarea {
  font: inherit;
  border: 2px solid #dfe1e6;
  border-radius: 3px;
  padding: 6px 8px;
  background: #f7f8f9;
}
textarea {
  min-height: 110px;
  resize: vertical;
}
footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}
footer button {
  font: inherit;
  border-radius: 3px;
  padding: 6px 14px;
  cursor: pointer;
  border: none;
}
.ghost {
  background: none;
  color: #44546f;
}
.primary {
  background: #0c66e4;
  color: #fff;
  font-weight: 600;
}
.primary:disabled {
  opacity: 0.45;
}
</style>
