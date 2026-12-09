<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { shuffledIndexes, val } from '@/logic/campaign'
import { useCampaignStore } from '@/stores/campaign'

// Réponse guidée sous un mail (mode Campagne) : choisir sa réponse, une seule fois, jamais la correction.
const props = defineProps<{ subject: string }>()
const camp = useCampaignStore()
const task = computed(() => (camp.active ? camp.replyTaskFor(props.subject) : null))
const ui = computed(() => (task.value?.ui?.type === 'choice' ? task.value.ui : null))
const options = computed(() => (ui.value ? val(ui.value.options, camp.ctx()) : []))
const order = computed(() => (task.value ? shuffledIndexes(`${camp.mission?.id}:${task.value.id}`, options.value.length) : []))
const picked = ref<number | null>(null)
watch(task, () => (picked.value = null))
/** Réponse déjà envoyée sous ce mail (on la remontre, sans note). */
const sent = computed(() => {
  const t = camp.mission?.tasks.find((x) => x.ui?.type === 'choice' && x.ui.mail && props.subject.includes(x.ui.mail) && camp.progress[x.id])
  if (!t || t.ui?.type !== 'choice') return null
  return val(t.ui.options, camp.ctx())[camp.progress[t.id]!.answer as number]?.text ?? null
})
</script>

<template>
  <div v-if="ui && task" class="reply">
    <div class="head">Répondre — mission {{ camp.mission?.n }}</div>
    <p class="ask">{{ val(ui.prompt, camp.ctx()) }}</p>
    <label v-for="i in order" :key="i" class="opt" :class="{ on: picked === i }">
      <input v-model="picked" type="radio" :value="i" name="camp-reply" />
      <span>{{ options[i]!.text }}</span>
    </label>
    <button class="send" :disabled="picked === null" @click="picked !== null && camp.submit(task.id, picked)">Envoyer la réponse</button>
    <p class="note">Une seule réponse possible : relis bien avant d’envoyer.</p>
  </div>
  <div v-else-if="sent" class="reply">
    <p class="sent">✓ Réponse envoyée</p>
    <blockquote>{{ sent }}</blockquote>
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
  font-size: 12px;
  color: #5c6b7f;
}
.sent {
  color: #1a7f37;
  font-weight: 600;
  margin: 0 0 6px;
}
blockquote {
  margin: 0;
  padding-left: 10px;
  border-left: 3px solid #c7d6ea;
  color: #44506a;
}
</style>
