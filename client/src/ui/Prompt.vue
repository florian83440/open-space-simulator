<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '@/stores/game'
import { useInventoryStore } from '@/stores/inventory'
import { useSettingsStore } from '@/stores/settings'

const game = useGameStore()
const inv = useInventoryStore()
const settings = useSettingsStore()

/** Touche du portable dans la barre rapide (le joueur peut l'avoir déplacé). */
const laptopKey = computed(() => {
  const i = inv.hotbar.indexOf('laptop')
  return i >= 0 ? String(i + 1) : null
})
</script>

<template>
  <div v-if="game.seat && !game.uiOpen" class="apanel row prompt">
    <span>Assis · <strong>{{ game.seat.place }}</strong></span>
    <template v-if="settings.keyHints">
      <template v-if="game.seat.kind !== 'desk' && laptopKey"><span class="key">{{ laptopKey }}</span>portable</template>
      <span class="key">{{ settings.label('phone') }}</span>téléphone
      <span class="key">{{ settings.label('interact') }}</span>se lever
    </template>
  </div>
  <div v-else-if="game.prompt.label && !game.uiOpen" class="apanel row prompt" :class="{ off: !game.prompt.can }">
    <span v-if="game.prompt.can" class="key">{{ settings.label('interact') }}</span><span>{{ settings.text(game.prompt.label) }}</span>
  </div>
</template>

<style scoped>
.prompt {
  position: absolute;
  left: 50%;
  top: calc(50% + 30px);
  transform: translateX(-50%);
  gap: 10px;
  padding: 8px 14px 8px 8px;
  white-space: nowrap;
  pointer-events: none;
}
.prompt.off {
  padding-left: 14px;
  color: var(--ath-muted);
}
.key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex: none;
  background: var(--ath-accent);
  color: var(--ath-ink);
  font-weight: 700;
}
.key:not(:first-child) {
  margin-left: 6px;
}
</style>
