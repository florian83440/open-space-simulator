<script setup lang="ts">
import { useGameStore } from '@/stores/game'

const game = useGameStore()
</script>

<template>
  <template v-if="!game.uiOpen">
    <div class="crosshair" :class="{ active: game.prompt.can }" />
    <div v-if="game.loaded && !game.pointerLocked" class="hint">Clique pour regarder autour de toi</div>
  </template>
</template>

<style scoped>
.crosshair {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.45);
  transition: transform 0.12s, background 0.12s;
}
.crosshair.active {
  background: var(--accent);
  transform: scale(1.6);
}
.hint {
  position: absolute;
  left: 50%;
  top: calc(50% + 26px);
  transform: translateX(-50%);
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 6px 12px;
  font-size: 0.78rem;
  color: var(--text);
  white-space: nowrap;
}
</style>
