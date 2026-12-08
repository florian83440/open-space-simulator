<script setup lang="ts">
import type { PcApp } from '@/data/workstation'
import { useChatStore } from '@/stores/chat'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from '../Icon.vue'

defineProps<{ app: PcApp | undefined; offline?: boolean }>()
defineEmits<{ home: [] }>()
const clock = useClockStore()
const mail = useMailStore()
const chat = useChatStore()
const game = useGameStore()
</script>

<template>
  <div class="taskbar">
    <span class="tapp" title="Bureau" @click="$emit('home')">
      <span class="start"><i /><i /><i /><i /></span>
    </span>
    <span v-if="app" class="tapp on"><Icon :name="app.icon" />{{ app.nom }}</span>
    <span class="hint">Échap pour quitter le poste</span>
    <span class="net" :class="{ off: offline }" :title="offline ? 'Aucun accès réseau' : 'Connecté (réseau TechCorp)'"><Icon :name="offline ? 'alert' : 'pulse'" :size="15" />{{ offline ? 'Pas de réseau' : '' }}</span>
    <span class="chat" :class="{ on: chat.unread }" :title="chat.unread ? `${chat.unread} message(s) non lu(s)` : 'Chat'" @click="game.chatOpen ? game.closeChat() : game.openChat()"><Icon name="chat" :size="15" />{{ chat.unread || '' }}</span>
    <span v-if="mail.unread" class="mail" :title="`${mail.unread} courriel(s) non lu(s)`"><Icon name="mail" :size="15" />{{ mail.unread }}</span>
    <span class="clock"><b>{{ clock.label }}</b><small>{{ clock.dayLabel }}</small></span>
  </div>
</template>

<style scoped>
.net {
  display: flex;
  align-items: center;
  gap: 4px;
  opacity: 0.75;
}
.net.off {
  opacity: 1;
  color: #ff8a80;
  font-weight: 600;
}
.taskbar {
  height: 42px;
  background: rgba(8, 16, 32, 0.9);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  color: #cdd8e8;
  font-size: 0.76rem;
  flex: none;
}
.tapp {
  background: rgba(255, 255, 255, 0.14);
  border-radius: 0;
  padding: 5px 10px;
  cursor: pointer;
  display: flex;
  gap: 6px;
  align-items: center;
}
.tapp.on {
  background: rgba(255, 255, 255, 0.3);
  color: #fff;
}
.start {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
}
.start i {
  width: 7px;
  height: 7px;
  background: #5bc0ff;
  border-radius: 1px;
}
.hint {
  margin-left: auto;
  opacity: 0.6;
  margin-right: 10px;
}
.chat {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  margin-right: 6px;
  cursor: pointer;
  border-radius: 2px;
}
.chat:hover {
  background: rgba(255, 255, 255, 0.12);
}
.chat.on {
  background: #e8590c;
  color: #fff;
  font-weight: 600;
}
.mail {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #0f6cbd;
  color: #fff;
  border-radius: 2px;
  padding: 2px 8px;
  font-weight: 600;
}
.clock {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.15;
  padding-left: 8px;
}
.clock small {
  opacity: 0.7;
}
</style>
