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
  left: 12px;
  bottom: 68px;
  width: min(360px, 82vw);
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  pointer-events: auto;
  overflow: hidden;
  cursor: auto;
}
.log {
  max-height: 170px;
  overflow: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.8rem;
  color: #d8d6d0;
}
.msg b {
  color: var(--accent);
}
.msg.empty {
  color: #8a94a6;
}
form {
  display: flex;
  border-top: 1px solid var(--border);
}
input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text);
  padding: 10px 12px;
  outline: none;
  font: inherit;
}
.send {
  background: var(--accent);
  color: var(--accent-ink);
  border: none;
  padding: 0 15px;
  cursor: pointer;
  font-weight: 700;
}
</style>
