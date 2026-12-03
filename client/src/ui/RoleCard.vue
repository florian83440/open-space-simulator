<script setup lang="ts">
import { useGameStore } from '@/stores/game'

const game = useGameStore()
</script>

<template>
  <div class="panel card">
    <div class="title">Open Space Simulator <span class="version">V4</span></div>
    <div class="role" :style="{ '--rc': game.role.color }">
      <div class="name"><span class="dot" />{{ game.role.nom }}</div>
      <div class="mission">{{ game.role.mission }}</div>
      <div class="hint">Vise un poste libre et appuie sur <b>G</b> pour t'installer. Assis ailleurs, sors ton portable (<b>1</b>) ; ton téléphone (<b>2</b>) a tes mails et ton agenda.</div>
    </div>
  </div>
</template>

<style scoped>
.card {
  top: 0;
  left: 0;
  max-width: 244px;
}
.title {
  font-family: var(--font-title);
  font-size: 0.8rem;
  letter-spacing: 0.01em;
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--text);
}
.version {
  font-size: 0.56rem;
  font-weight: 700;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 3px;
  padding: 1px 7px;
  letter-spacing: 0.02em;
}
.role {
  margin-top: 7px;
  border-radius: 3px;
  padding: 7px 9px;
  background: var(--panel-2);
  border-left: 3px solid var(--rc);
}
.name {
  font-weight: 700;
  font-size: 0.8rem;
  display: flex;
  align-items: center;
  gap: 7px;
  color: #f2f0eb;
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 2px;
  background: var(--rc);
}
.mission {
  font-size: 0.69rem;
  color: #9aa0a6;
  margin-top: 3px;
  line-height: 1.4;
}
.hint {
  font-size: 0.67rem;
  color: var(--muted);
  margin-top: 6px;
  line-height: 1.35;
}
.hint b {
  color: var(--text);
  background: #363b42;
  border-radius: 3px;
  padding: 0 5px;
}
</style>
