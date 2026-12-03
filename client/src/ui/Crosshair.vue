<script setup lang="ts">
import { useGameStore } from '@/stores/game'

const game = useGameStore()
</script>

<template>
  <template v-if="!game.uiOpen">
    <div class="crosshair" :class="{ active: game.prompt.can }" />
    <div v-if="game.loaded && !game.pointerLocked && !game.prompt.label && !game.seat" class="apanel hint">Clique pour regarder autour de toi</div>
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
  background: #fff;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.4);
  transition: transform 0.12s, background 0.12s;
}
.crosshair.active {
  background: var(--ath-accent);
  transform: scale(1.5);
}
.hint {
  position: absolute;
  left: 50%;
  top: calc(50% + 30px);
  transform: translateX(-50%);
  padding: 8px 14px;
  white-space: nowrap;
  pointer-events: none;
}
</style>
