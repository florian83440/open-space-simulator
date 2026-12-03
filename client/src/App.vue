<script setup lang="ts">
import { useGameStore } from '@/stores/game'
import GameCanvas from '@/ui/GameCanvas.vue'
import Hud from '@/ui/Hud.vue'
import DailyRoom from '@/ui/daily/DailyRoom.vue'
import EquipmentView from '@/ui/equipment/EquipmentView.vue'

const game = useGameStore()
</script>

<template>
  <div class="loader" :class="{ hide: game.loaded }"><div class="spinner" /></div>
  <GameCanvas />
  <Hud />
  <EquipmentView />
  <DailyRoom />
</template>

<style scoped>
.loader {
  position: fixed;
  inset: 0;
  background: #0e1118;
  display: grid;
  place-items: center;
  z-index: 50;
  transition: opacity 0.5s;
}
.loader.hide {
  opacity: 0;
  pointer-events: none;
}
.spinner {
  width: 46px;
  height: 46px;
  border: 4px solid #2a3137;
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
