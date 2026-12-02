<script setup lang="ts">
import { useWorkstationStore } from '@/stores/workstation'
import Icon from '../../Icon.vue'

const ws = useWorkstationStore()
// Seul app.js est éditable pour l'instant : les autres fichiers y ramènent.
const FILES = ['app.js', 'index.html', 'style.css']
</script>

<template>
  <div class="vs">
    <div class="tree">
      <div class="heading">EXPLORATEUR</div>
      <div v-for="f in FILES" :key="f" class="file" :class="{ on: f === ws.vsFile }" @click="ws.vsFile = 'app.js'">
        <Icon name="file" :size="14" class="fi" />{{ f }}
      </div>
    </div>
    <div class="main">
      <div class="tab">app.js</div>
      <textarea v-model="ws.codeText" spellcheck="false" />
    </div>
  </div>
</template>

<style scoped>
.vs {
  display: flex;
  height: 100%;
}
.tree {
  width: 160px;
  background: #1e2430;
  color: #c9d1d9;
  font-size: 0.78rem;
  padding: 8px;
  flex: none;
}
.heading {
  font-size: 0.62rem;
  color: #8a94a6;
  letter-spacing: 0.07em;
  margin-bottom: 6px;
}
.file {
  display: flex;
  align-items: center;
  padding: 4px 6px;
  border-radius: 5px;
  cursor: pointer;
}
.file.on {
  background: #2a3344;
}
.fi {
  margin-right: 5px;
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tab {
  background: #252c38;
  color: #cbd5e1;
  font-size: 0.76rem;
  padding: 5px 12px;
  border-bottom: 1px solid #0d1117;
}
textarea {
  flex: 1;
  width: 100%;
  padding: 11px;
  border: none;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.82rem;
  line-height: 1.5;
  background: #0d1117;
  color: #e6edf3;
  resize: none;
  outline: none;
}
</style>
