<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from './Icon.vue'

const game = useGameStore()
const mail = useMailStore()

const laptopOn = computed(() => game.pcOpen && game.device === 'laptop')
/** Le portable ne s'ouvre qu'assis : on grise l'emplacement debout. */
const laptopReady = computed(() => !!game.seat)

/** Même logique que les touches 1 / 2 (le moteur écoute le clavier ; ici on simule la touche). */
function press(key: '1' | '2') {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}
</script>

<template>
  <div v-if="!game.pcOpen" class="hotbar">
    <button class="slot" :class="{ on: laptopOn, off: !laptopReady && !laptopOn }" title="Ordinateur portable (touche 1)" @click="press('1')">
      <span class="k">1</span><Icon name="laptop" :size="24" /><small>Portable</small>
    </button>
    <button class="slot" :class="{ on: game.phoneOpen }" title="Téléphone (touche 2)" @click="press('2')">
      <span class="k">2</span><Icon name="phone" :size="24" /><small>Téléphone</small>
      <b v-if="mail.unread" class="count">{{ mail.unread }}</b>
    </button>
    <div class="slot badge" :style="{ '--rc': game.role.color }" :title="game.hasServerAccess ? 'Badge : accès salle serveurs' : 'Badge : open space et salles de réunion'">
      <Icon name="badge" :size="24" /><small>Badge {{ game.role.court }}</small>
      <i v-if="game.hasServerAccess" class="srv"><Icon name="server" :size="11" /></i>
    </div>
  </div>
</template>

<style scoped>
.hotbar {
  position: absolute;
  left: 50%;
  bottom: 40px;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  pointer-events: auto;
  z-index: 35;
}
.slot {
  position: relative;
  width: 74px;
  height: 64px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font: inherit;
  cursor: pointer;
}
.slot small {
  font-size: 0.62rem;
  color: var(--muted);
}
.slot:hover {
  border-color: var(--accent);
}
.slot.on {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}
.slot.off {
  opacity: 0.55;
}
.k {
  position: absolute;
  top: 3px;
  left: 5px;
  font-size: 0.6rem;
  font-weight: 800;
  color: var(--muted);
}
.count {
  position: absolute;
  top: 4px;
  right: 6px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 9px;
  background: #e03131;
  color: #fff;
  font-size: 0.62rem;
  display: grid;
  place-items: center;
}
.badge {
  cursor: default;
  border-bottom: 3px solid var(--rc);
}
.badge:hover {
  border-color: var(--border);
  border-bottom-color: var(--rc);
}
.srv {
  position: absolute;
  top: 4px;
  right: 6px;
  color: var(--accent);
}
</style>
