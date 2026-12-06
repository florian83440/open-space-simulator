<script setup lang="ts">
import { watch } from 'vue'
import { upcoming } from '@/logic/rooms'
import { isInvited, useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from './Icon.vue'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()

const game = useGameStore()
const mail = useMailStore()
const clock = useClockStore()
const calendar = useCalendarStore()

// Nouveau courrier : notification façon smartphone (sauf au changement de rôle de test).
watch(
  () => [mail.unread, game.roleId] as const,
  ([n, role], [prev, prevRole]) => {
    if (role === prevRole && n > prev) game.toast(`Nouveau mail (${n} non lu${n > 1 ? 's' : ''}) — touche [[phone]] pour lire`, 'mail')
  },
)

// Rappel 5 minutes avant une réunion où le joueur est invité.
watch(
  () => clock.minutes,
  (m) => {
    for (const e of upcoming(calendar.events, clock.day, m))
      if (isInvited(e, game.roleId, game.teamId)) game.toast(`Dans 5 min : ${e.title} — ${e.room}`, 'cal')
  },
)

// Au démarrage : courrier en attente.
watch(
  () => game.loaded,
  (ok) => {
    if (ok && mail.unread) game.toast(`${mail.unread} mails non lus sur ton téléphone (touche [[phone]])`, 'mail')
  },
)
</script>

<template>
  <TransitionGroup name="toast" tag="div" class="toasts">
    <div v-for="t in game.toasts" :key="t.id" class="toast">
      <Icon :name="t.icon" :size="16" />
      <span>{{ settings.text(t.text) }}</span>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.toasts {
  position: absolute;
  /* À gauche de la colonne horloge / équipe (300 px + marges). */
  top: 24px;
  right: 334px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-end;
  pointer-events: none;
  z-index: 45;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 300px;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-border);
  border-left: 4px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  padding: 8px 12px;
  font-size: 12px;
  line-height: 1.35;
  color: var(--ath-text);
}
.toast .icon {
  color: var(--ath-accent);
}
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(20px);
}
</style>
