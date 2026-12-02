<script setup lang="ts">
import { useGameStore } from '@/stores/game'

const game = useGameStore()
</script>

<template>
  <div v-if="game.prompt.label && !game.uiOpen" class="prompt" :class="{ off: !game.prompt.can }">
    <span v-if="game.prompt.can" class="key">G</span>{{ game.prompt.label }}
  </div>
</template>

<style scoped>
.prompt {
  position: absolute;
  left: 50%;
  top: calc(50% + 64px);
  transform: translateX(-50%);
  background: var(--panel);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 9px 16px;
  font-size: 0.84rem;
  pointer-events: none;
  white-space: nowrap;
}
.prompt.off {
  opacity: 0.62;
}
.key {
  font-weight: 800;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 3px;
  padding: 1px 9px;
  margin-right: 8px;
}
</style>
