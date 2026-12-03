<script setup lang="ts">
import { watch } from 'vue'
import { upcoming } from '@/logic/rooms'
import { useCalendarStore } from '@/stores/calendar'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from './Icon.vue'

const game = useGameStore()
const mail = useMailStore()
const clock = useClockStore()
const calendar = useCalendarStore()

// Nouveau courrier : notification façon smartphone (sauf au changement de rôle de test).
watch(
  () => [mail.unread, game.roleId] as const,
  ([n, role], [prev, prevRole]) => {
    if (role === prevRole && n > prev) game.toast(`Nouveau mail (${n} non lu${n > 1 ? 's' : ''}) — touche 2 pour lire`, 'mail')
  },
)

// Rappel 5 minutes avant une réunion où le joueur est invité.
watch(
  () => clock.minutes,
  (m) => {
    for (const e of upcoming(calendar.events, clock.day, m))
      if (e.attendees.includes(game.roleId)) game.toast(`Dans 5 min : ${e.title} — ${e.room}`, 'cal')
  },
)

// Au démarrage : courrier en attente.
watch(
  () => game.loaded,
  (ok) => {
    if (ok && mail.unread) game.toast(`${mail.unread} mails non lus sur ton téléphone (touche 2)`, 'mail')
  },
)
</script>

<template>
  <TransitionGroup name="toast" tag="div" class="toasts">
    <div v-for="t in game.toasts" :key="t.id" class="toast">
      <Icon :name="t.icon" :size="16" />
      <span>{{ t.text }}</span>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.toasts {
  position: absolute;
  top: 54px;
  right: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
  pointer-events: none;
  z-index: 45;
}
.toast {
  display: flex;
  align-items: center;
  gap: 9px;
  max-width: 340px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius);
  padding: 8px 12px;
  font-size: 0.78rem;
  color: var(--text);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
}
.toast .icon {
  color: var(--accent);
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
