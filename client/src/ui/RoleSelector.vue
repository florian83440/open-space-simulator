<script setup lang="ts">
import { ROLES } from '@/data/roles'
import { useGameStore } from '@/stores/game'

const game = useGameStore()
</script>

<template>
  <!-- Outil de test : en partie, le rôle sera tiré au hasard par le serveur. -->
  <div class="apanel col selector">
    <span class="alabel">Rôle (test)</span>
    <div class="row chips">
      <button
        v-for="r in ROLES"
        :key="r.id"
        class="chip"
        :class="{ on: r.id === game.roleId }"
        :style="{ '--c': r.color }"
        :title="r.nom"
        @click="game.selectRole(r.id)"
      >
        <span class="swatch" />{{ r.court }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.selector {
  padding: 8px 10px;
  gap: 6px;
  cursor: auto;
}
.chips {
  gap: 4px;
  flex-wrap: wrap;
}
.chip {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid transparent;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ath-muted);
  cursor: pointer;
}
.chip:hover {
  color: var(--ath-text);
}
.chip.on {
  border-color: var(--c);
  color: var(--ath-text);
}
.swatch {
  width: 8px;
  height: 8px;
  background: var(--c);
}
</style>
