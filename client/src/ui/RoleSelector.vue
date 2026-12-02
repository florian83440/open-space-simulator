<script setup lang="ts">
import { ROLES } from '@/data/roles'
import { useGameStore } from '@/stores/game'

const game = useGameStore()
</script>

<template>
  <!-- Outil de test : en partie, le rôle sera tiré au hasard par le serveur. -->
  <div class="panel selector">
    <div class="label">Rôle (test) — change pour voir la différence</div>
    <div
      v-for="r in ROLES"
      :key="r.id"
      class="chip"
      :class="{ on: r.id === game.roleId }"
      :style="{ '--c': r.color }"
      @click="game.selectRole(r.id)"
    >
      <span class="swatch" :style="{ background: r.color }" />{{ r.court }}
    </div>
  </div>
</template>

<style scoped>
.selector {
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  justify-content: center;
  max-width: 92vw;
  cursor: auto;
}
.label {
  width: 100%;
  text-align: center;
  font-size: 0.56rem;
  color: var(--muted);
  margin-bottom: 2px;
  text-transform: uppercase;
  letter-spacing: 0.09em;
}
.chip {
  display: flex;
  align-items: center;
  gap: 5px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 3px 9px;
  font-size: 0.67rem;
  font-weight: 600;
  cursor: pointer;
  color: #c7c5c0;
}
.chip.on {
  border-color: var(--c);
  box-shadow: 0 0 0 2px var(--c) inset;
  color: #fff;
}
.swatch {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
</style>
