<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import { useChatStore } from '@/stores/chat'

const chat = useChatStore()
const input = useTemplateRef<HTMLInputElement>('input')

// Focus différé : sinon la frappe de « H » qui ouvre le chat s'écrirait dans le champ.
onMounted(() => setTimeout(() => input.value?.focus(), 40))
</script>

<template>
  <div class="chat">
    <div class="log">
      <div v-if="!chat.log.length" class="msg empty">
        Chat d'équipe (local pour l'instant). Entrée pour envoyer, Échap pour fermer.
      </div>
      <div v-for="(m, i) in chat.log" :key="i" class="msg"><b>{{ m.who }} :</b> {{ m.text }}</div>
    </div>
    <form @submit.prevent="chat.send()">
      <input ref="input" v-model="chat.input" placeholder="Écris un message…" autocomplete="off" />
      <button class="send" type="submit">Envoyer</button>
    </form>
  </div>
</template>

<style scoped>
.chat {
  position: absolute;
  left: 24px;
  bottom: 24px;
  width: 360px;
  background: var(--ath-panel);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  pointer-events: auto;
  overflow: hidden;
  cursor: auto;
}
.log {
  max-height: 200px;
  overflow: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.msg b {
  color: var(--ath-accent);
}
.msg.empty {
  color: var(--ath-muted);
  font-size: 12px;
}
form {
  display: flex;
  border-top: 2px solid var(--ath-border);
}
input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--ath-text);
  padding: 10px 12px;
  outline: none;
  font: inherit;
}
.send {
  background: var(--ath-accent);
  color: var(--ath-ink);
  border: none;
  padding: 0 15px;
  cursor: pointer;
  font-weight: 700;
}
</style>
