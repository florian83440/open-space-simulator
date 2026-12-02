<script setup lang="ts">
import { JIRA_BOARD } from '@/data/workstation'

const COLUMNS = [
  { title: 'À faire', cards: JIRA_BOARD.todo, tag: { background: '#ffe3cc', color: '#9a4b0a' } },
  { title: 'En cours', cards: JIRA_BOARD.doing, tag: { background: '#dbe7ff', color: '#143c7a' } },
  { title: 'Terminé', cards: JIRA_BOARD.done, tag: null },
]
</script>

<template>
  <div class="board">
    <div v-for="col in COLUMNS" :key="col.title" class="col">
      <h4>{{ col.title }}</h4>
      <div v-for="c in col.cards" :key="c.k" class="card">
        <b>{{ c.k }}</b> · {{ c.t }}
        <template v-if="col.tag"><br /><span class="tag" :style="col.tag">{{ c.p }}</span></template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  display: flex;
  gap: 10px;
  padding: 12px;
  height: 100%;
}
.col {
  flex: 1;
  background: #f4f6fa;
  border: 1px solid #e3e8ef;
  border-radius: 8px;
  padding: 8px;
  min-width: 0;
  overflow: auto;
}
h4 {
  font-size: 0.7rem;
  text-transform: uppercase;
  color: #64748b;
  margin-bottom: 7px;
  letter-spacing: 0.04em;
}
.card {
  background: #fff;
  border: 1px solid #e3e8ef;
  border-radius: 7px;
  padding: 7px 9px;
  margin-bottom: 6px;
  font-size: 0.78rem;
}
.tag {
  display: inline-block;
  font-size: 0.64rem;
  font-weight: 700;
  border-radius: 4px;
  padding: 1px 6px;
  margin-top: 4px;
}
</style>
