<script setup lang="ts">
import { computed, ref } from 'vue'
import { useJiraStore } from '@/stores/jira'
import { useTestsStore, type StepResult } from '@/stores/tests'
import Icon from '../../../Icon.vue'
import Recette from './Recette.vue'

const view = ref<'lots' | 'manuel'>('lots')

const tests = useTestsStore()
const jira = useJiraStore()
const currentKey = ref(tests.cases[0]!.key)
const current = computed(() => tests.find(currentKey.value)!)

const RESULT: Record<StepResult, { label: string; color: string }> = {
  todo: { label: 'À exécuter', color: '#adb5bd' },
  pass: { label: 'Réussi', color: '#2f9e44' },
  fail: { label: 'Échec', color: '#e03131' },
  blocked: { label: 'Bloqué', color: '#f08c00' },
}
const ACTIONS: StepResult[] = ['pass', 'fail', 'blocked']
const total = computed(() => tests.cases.length)
const pct = (n: number) => (n / total.value) * 100 + '%'
</script>

<template>
  <div class="tm">
    <header>
      <Icon name="flask" :size="18" /><b>Gestion des tests</b>
      <nav class="views">
        <button :class="{ on: view === 'lots' }" @click="view = 'lots'">Recette des lots (PHP)</button>
        <button :class="{ on: view === 'manuel' }" @click="view = 'manuel'">Campagne manuelle IHM</button>
      </nav>
    </header>
    <Recette v-if="view === 'lots'" />
    <div v-if="view === 'manuel'" class="summary">
      <div class="progress">
        <i v-for="s in (['pass', 'fail', 'blocked', 'todo'] as const)" :key="s" :style="{ width: pct(tests.summary[s]), background: RESULT[s].color }" />
      </div>
      <span v-for="s in (['pass', 'fail', 'blocked', 'todo'] as const)" :key="s" class="leg"><i :style="{ background: RESULT[s].color }" />{{ RESULT[s].label }} : {{ tests.summary[s] }}</span>
    </div>
    <div v-if="view === 'manuel'" class="main">
      <aside class="list">
        <div class="lh">Cas de test ({{ total }})</div>
        <div v-for="c in tests.cases" :key="c.key" class="case" :class="{ on: c.key === currentKey }" @click="currentKey = c.key">
          <span class="dot" :style="{ background: RESULT[tests.status(c)].color }" :title="RESULT[tests.status(c)].label" />
          <div>
            <b>{{ c.key }}</b> {{ c.title }}
            <small>Couvre {{ c.story }}</small>
          </div>
        </div>
      </aside>
      <section class="detail">
        <div class="head">
          <div>
            <h2>{{ current.key }} — {{ current.title }}</h2>
            <div class="meta">
              Exigence : <b>{{ current.story }}</b> {{ jira.find(current.story)?.summary ?? '' }}
            </div>
          </div>
          <span class="status" :style="{ background: RESULT[tests.status(current)].color }">{{ RESULT[tests.status(current)].label }}</span>
        </div>
        <div class="pre"><b>Prérequis :</b> {{ current.precondition }}</div>
        <table>
          <thead><tr><th>#</th><th>Action</th><th>Résultat attendu</th><th>Résultat</th><th>Commentaire</th></tr></thead>
          <tbody>
            <tr v-for="(s, i) in current.steps" :key="i">
              <td class="n">{{ i + 1 }}</td>
              <td>{{ s.action }}</td>
              <td>{{ s.expected }}</td>
              <td class="res">
                <button
                  v-for="r in ACTIONS"
                  :key="r"
                  :class="{ on: s.result === r }"
                  :style="{ '--c': RESULT[r].color }"
                  @click="tests.setResult(current.key, i, s.result === r ? 'todo' : r)"
                >{{ RESULT[r].label }}</button>
              </td>
              <td><input v-model="s.comment" placeholder="Constat, anomalie…" /></td>
            </tr>
          </tbody>
        </table>
        <div class="actions">
          <button class="ghost" @click="tests.reset(current.key)">Réinitialiser l'exécution</button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.tm {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f8f9fb;
  color: #212529;
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 0.8rem;
}
header {
  height: 44px;
  flex: none;
  background: #5f3dc4;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
}
.dim {
  opacity: 0.75;
}
.views {
  margin-left: 18px;
  display: flex;
  gap: 4px;
}
.views button {
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: none;
  color: #fff;
  font: inherit;
  padding: 3px 10px;
  cursor: pointer;
}
.views button.on {
  background: #fff;
  color: #5f3dc4;
  font-weight: 700;
}
.summary {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 16px;
  background: #fff;
  border-bottom: 1px solid #e9ecef;
  flex: none;
}
.progress {
  width: 260px;
  height: 10px;
  border-radius: 5px;
  overflow: hidden;
  display: flex;
  background: #e9ecef;
}
.progress i {
  height: 100%;
  transition: width 0.3s;
}
.leg {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #495057;
}
.leg i,
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  flex: none;
}
.main {
  flex: 1;
  display: flex;
  min-height: 0;
}
.list {
  width: 280px;
  flex: none;
  background: #fff;
  border-right: 1px solid #e9ecef;
  overflow: auto;
}
.lh {
  padding: 10px 14px;
  font-weight: 700;
  color: #495057;
}
.case {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 9px 14px;
  cursor: pointer;
  border-left: 3px solid transparent;
}
.case .dot {
  margin-top: 3px;
}
.case small {
  display: block;
  color: #868e96;
}
.case:hover {
  background: #f8f9fa;
}
.case.on {
  background: #f3f0ff;
  border-left-color: #7048e8;
}
.detail {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 16px 20px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}
h2 {
  font-size: 1.1rem;
}
.meta {
  color: #868e96;
  margin-top: 4px;
}
.status {
  color: #fff;
  font-weight: 700;
  border-radius: 3px;
  padding: 3px 10px;
  white-space: nowrap;
}
.pre {
  background: #fff;
  border: 1px solid #e9ecef;
  border-radius: 4px;
  padding: 8px 12px;
  margin: 12px 0;
}
table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
  border: 1px solid #e9ecef;
}
th {
  text-align: left;
  background: #f1f3f5;
  padding: 7px 8px;
  color: #495057;
}
td {
  padding: 8px;
  border-top: 1px solid #f1f3f5;
  vertical-align: top;
}
.n {
  color: #868e96;
  width: 24px;
}
.res {
  white-space: nowrap;
}
.res button {
  border: 1px solid var(--c);
  color: var(--c);
  background: #fff;
  border-radius: 3px;
  padding: 3px 7px;
  font: inherit;
  font-size: 0.72rem;
  cursor: pointer;
  margin-right: 3px;
}
.res button.on {
  background: var(--c);
  color: #fff;
}
td input {
  width: 100%;
  font: inherit;
  border: 1px solid #dee2e6;
  border-radius: 3px;
  padding: 4px 6px;
}
.actions {
  margin-top: 12px;
}
.ghost {
  border: 1px solid #ced4da;
  background: #fff;
  border-radius: 4px;
  padding: 6px 12px;
  font: inherit;
  cursor: pointer;
}
</style>
