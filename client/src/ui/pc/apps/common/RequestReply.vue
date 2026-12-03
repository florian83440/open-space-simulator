<script setup lang="ts">
import { computed, ref } from 'vue'
import { findRequest } from '@/data/requests'
import { replyOrder } from '@/logic/requests'
import { useRequestsStore } from '@/stores/requests'

// Demande à traiter (mail ou ticket GLPI) : choisir la réponse à envoyer, une seule fois.
// On affiche les points obtenus, jamais la bonne réponse.
const props = defineProps<{ requestKey: string; ticket?: boolean }>()
const store = useRequestsStore()
const item = computed(() => store.find(props.requestKey))
const req = computed(() => (item.value ? findRequest(item.value.requestId) : undefined))
const order = computed(() => (req.value ? replyOrder(req.value) : []))
const picked = ref<number | null>(null)
</script>

<template>
  <div v-if="item && req" class="reply">
    <div class="head">{{ ticket ? 'Traiter le ticket' : 'Répondre à la demande' }}</div>
    <template v-if="item.answer === null">
      <p class="ask">{{ req.ask }}</p>
      <label v-for="i in order" :key="i" class="opt" :class="{ on: picked === i }">
        <input v-model="picked" type="radio" :value="i" name="reply" />
        <span>{{ req.replies[i]![0] }}</span>
      </label>
      <button class="send" :disabled="picked === null" @click="picked !== null && store.answer(requestKey, picked)">
        {{ ticket ? 'Enregistrer le traitement' : 'Envoyer la réponse' }}
      </button>
      <p class="note">Une seule réponse possible : relis bien avant d’envoyer.</p>
    </template>
    <template v-else>
      <p class="sent">✓ {{ ticket ? 'Traitement enregistré' : 'Réponse envoyée' }} — {{ item.pts }} / 10 points</p>
      <blockquote>{{ req.replies[item.answer]![0] }}</blockquote>
    </template>
  </div>
</template>

<style scoped>
.reply {
  margin-top: 16px;
  border: 1px solid #c7d6ea;
  background: #f4f8fd;
  padding: 12px 14px;
}
.head {
  font-weight: 700;
  color: #0f4c9e;
  margin-bottom: 6px;
}
.ask {
  margin: 0 0 8px;
  font-weight: 600;
}
.opt {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 7px 8px;
  border: 1px solid #d5dde8;
  background: #fff;
  margin-bottom: 6px;
  cursor: pointer;
  line-height: 1.4;
}
.opt.on {
  border-color: #0f6cbd;
  background: #eaf2fc;
}
.opt input {
  margin-top: 3px;
}
.send {
  margin-top: 4px;
  background: #0f6cbd;
  color: #fff;
  border: 0;
  padding: 7px 14px;
  font-weight: 600;
  cursor: pointer;
}
.send:disabled {
  opacity: 0.5;
  cursor: default;
}
.note {
  color: #5b6573;
  font-size: 0.75rem;
  margin: 6px 0 0;
}
.sent {
  color: #2b8a3e;
  font-weight: 600;
  margin: 0 0 6px;
}
blockquote {
  margin: 0;
  padding: 6px 10px;
  border-left: 3px solid #adb5bd;
  color: #39424e;
}
</style>
