<script setup lang="ts">
import type { PcApp } from '@/data/workstation'
import { useChatStore } from '@/stores/chat'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from '../Icon.vue'

/** Barre du haut d'un bureau Linux (façon GNOME) : Activités, appli active, horloge, état du réseau. */
defineProps<{ app: PcApp | undefined; offline?: boolean }>()
defineEmits<{ home: [] }>()
const clock = useClockStore()
const mail = useMailStore()
const chat = useChatStore()
const game = useGameStore()
</script>

<template>
  <div class="gbar">
    <span class="left">
      <span class="act" title="Vue d’ensemble des applications" @click="$emit('home')">Activités</span>
      <span v-if="app" class="cur"><Icon :name="app.icon" :size="14" />{{ app.nom }}</span>
    </span>
    <span class="clock">{{ clock.dayLabel }} {{ clock.label }}</span>
    <span class="right">
      <span class="hint">Échap pour quitter le poste</span>
      <span class="chat" :class="{ on: chat.unread }" :title="chat.unread ? `${chat.unread} message(s) non lu(s)` : 'Chat'" @click="game.chatOpen ? game.closeChat() : game.openChat()"><Icon name="chat" :size="14" />{{ chat.unread || '' }}</span>
      <span v-if="mail.unread" class="mail" :title="`${mail.unread} courriel(s) non lu(s)`"><Icon name="mail" :size="14" />{{ mail.unread }}</span>
      <span class="net" :class="{ off: offline }" :title="offline ? 'Aucun accès réseau' : 'Filaire connecté (réseau TechCorp)'">
        <Icon :name="offline ? 'alert' : 'pulse'" :size="14" />{{ offline ? 'Pas de réseau' : '' }}
      </span>
      <span class="pow" title="Session">⏻</span>
    </span>
  </div>
</template>

<style scoped>
.gbar {
  height: 30px;
  flex: none;
  background: #111214;
  color: #eceff1;
  font-size: 0.76rem;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 0 6px;
  user-select: none;
}
.left,
.right {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.right {
  justify-content: flex-end;
}
.act,
.clock,
.pow {
  padding: 3px 10px;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
}
.act:hover,
.clock:hover,
.pow:hover {
  background: rgba(255, 255, 255, 0.14);
}
.cur {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  opacity: 0.85;
  white-space: nowrap;
}
.hint {
  opacity: 0.5;
  margin-right: 8px;
  white-space: nowrap;
}
.chat {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  cursor: pointer;
  border-radius: 10px;
}
.chat:hover {
  background: rgba(255, 255, 255, 0.15);
}
.chat.on {
  background: #e8590c;
  font-weight: 600;
}
.mail {
  display: flex;
  align-items: center;
  gap: 3px;
  background: #3584e4;
  border-radius: 10px;
  padding: 1px 8px;
  font-weight: 600;
}
.net {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 4px;
}
.net.off {
  color: #ff7b72;
  font-weight: 600;
}
</style>
