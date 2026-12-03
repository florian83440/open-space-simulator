<script setup lang="ts">
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from './Icon.vue'

const game = useGameStore()
const mail = useMailStore()

function toggle() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 't' }))
}
</script>

<template>
  <button class="apanel phone-btn" :class="{ on: game.phoneOpen }" aria-label="Ouvrir le téléphone" title="Téléphone (T)" @click="toggle">
    <Icon name="phone" :size="24" />
    <span class="l">Tél · T</span>
    <span v-if="mail.unread" class="badge">{{ mail.unread }}</span>
  </button>
</template>

<style scoped>
.phone-btn {
  position: absolute;
  right: 24px;
  bottom: 24px;
  width: 64px;
  height: 76px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0;
  color: var(--ath-text);
  cursor: pointer;
}
.phone-btn.on {
  background: rgba(245, 184, 61, 0.25);
}
.l {
  font-size: 11px;
}
.badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  background: var(--ath-danger);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
