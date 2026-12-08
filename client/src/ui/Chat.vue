<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { getRole } from '@/data/roles'
import { ZONES } from '@/data/teams'
import { net } from '@/net/client'
import { useChatStore } from '@/stores/chat'
import { useGameStore } from '@/stores/game'
import { useSettingsStore } from '@/stores/settings'

const chat = useChatStore()
const game = useGameStore()
const settings = useSettingsStore()
const input = useTemplateRef<HTMLInputElement>('input')
const log = useTemplateRef<HTMLDivElement>('log')

/** Nom du canal équipe : l'espace du joueur (équipe ou pôle). */
const teamLabel = computed(() => ZONES[game.zoneId].nom)
const roleColor = (r?: string) => (r ? getRole(r as Parameters<typeof getRole>[0]).color : undefined)

const toBottom = () => nextTick(() => log.value && (log.value.scrollTop = log.value.scrollHeight))
watch(() => chat.log.length, toBottom)

// Focus différé : sinon la frappe de la touche qui ouvre le chat s'écrirait dans le champ.
onMounted(() => {
  chat.markRead()
  toBottom()
  setTimeout(() => input.value?.focus(), 40)
})
watch(() => chat.unread, () => chat.markRead())
</script>

<template>
  <div class="chat">
    <div class="head">
      <button v-for="s in (['equipe', 'entreprise'] as const)" :key="s" :class="{ on: chat.scope === s }" @click="chat.scope = s">
        {{ s === 'equipe' ? teamLabel : 'Toute l’entreprise' }}
      </button>
      <span class="x" title="Fermer (Échap)" @click="game.closeChat()">✕</span>
    </div>
    <div ref="log" class="log">
      <div v-if="!chat.log.length" class="msg empty">
        {{
          net.online
            ? `Écris à ton équipe (${teamLabel}) ou à toute l’entreprise. Entrée pour envoyer, Échap pour fermer.`
            : 'Partie solo : personne d’autre ne lira tes messages. En partie en ligne, ils partent à ton équipe ou à toute l’entreprise.'
        }}
      </div>
      <div v-for="(m, i) in chat.log" :key="m.id ?? `l${i}`" class="msg" :class="{ mine: m.mine }">
        <span v-if="m.scope === 'entreprise'" class="all" title="Message à toute l’entreprise">tous</span>
        <b :style="{ color: roleColor(m.role) }">{{ m.mine ? 'Moi' : m.who }}<small v-if="m.role && !m.mine"> ({{ getRole(m.role).court }})</small> :</b>
        {{ m.text }}
      </div>
    </div>
    <form @submit.prevent="chat.send()">
      <input
        ref="input"
        v-model="chat.input"
        :placeholder="chat.scope === 'equipe' ? `Message à ${teamLabel}…` : 'Message à toute l’entreprise…'"
        maxlength="280"
        autocomplete="off"
      />
      <button class="send" type="submit">Envoyer</button>
    </form>
    <p class="foot">{{ settings.text('[[chat]] ouvre le chat, Échap le ferme.') }}</p>
  </div>
</template>

<style scoped>
.chat {
  position: absolute;
  left: 24px;
  bottom: 24px;
  width: 400px;
  background: var(--ath-panel);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  pointer-events: auto;
  overflow: hidden;
  cursor: auto;
}
.head {
  display: flex;
  border-bottom: 2px solid var(--ath-border);
}
.head button {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--ath-muted);
  padding: 8px 6px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.head button.on {
  color: var(--ath-ink);
  background: var(--ath-accent);
  font-weight: 700;
}
.x {
  padding: 8px 12px;
  cursor: pointer;
  color: var(--ath-muted);
}
.x:hover {
  color: var(--ath-text);
}
.log {
  height: 220px;
  overflow: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.msg {
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.msg b {
  color: var(--ath-accent);
}
.msg small {
  font-weight: 400;
  opacity: 0.8;
}
.msg.mine b {
  color: var(--ath-text);
}
.all {
  font-size: 10px;
  text-transform: uppercase;
  border: 1px solid var(--ath-muted);
  color: var(--ath-muted);
  padding: 0 4px;
  margin-right: 4px;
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
.foot {
  margin: 0;
  padding: 4px 12px 6px;
  font-size: 11px;
  color: var(--ath-muted);
}
</style>
