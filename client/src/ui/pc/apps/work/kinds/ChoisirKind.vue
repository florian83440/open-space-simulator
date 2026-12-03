<script setup lang="ts">
import { computed } from 'vue'
import type { Answer, ChoisirTask } from '@/logic/tasks'
import { stableShuffle } from '@/logic/random'

const props = defineProps<{ task: ChoisirTask; answer: Extract<Answer, { kind: 'choisir' }>; locked: boolean }>()
const multi = computed(() => props.task.answers.length > 1)
const order = computed(() => stableShuffle(props.task.options.map((_, i) => i), props.task.id))

function toggle(i: number) {
  if (props.locked) return
  const c = props.answer.checked
  if (!multi.value) c.splice(0, c.length, i)
  else if (c.includes(i)) c.splice(c.indexOf(i), 1)
  else c.push(i)
}
</script>

<template>
  <div class="choix">
    <div class="hint">{{ multi ? 'Plusieurs réponses possibles.' : 'Une seule réponse.' }}</div>
    <button v-for="i in order" :key="i" class="opt" :class="{ on: answer.checked.includes(i) }" :disabled="locked" @click="toggle(i)">
      <span class="box" :class="{ round: !multi }">{{ answer.checked.includes(i) ? (multi ? '✓' : '●') : '' }}</span>
      <span>{{ task.options[i] }}</span>
    </button>
  </div>
</template>

<style scoped>
.choix {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hint {
  font-size: 0.72rem;
  color: #64748b;
}
.opt {
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  background: #fff;
  border: 1px solid #d6dce6;
  padding: 9px 11px;
  font: inherit;
  font-size: 0.84rem;
  color: #1b2430;
  cursor: pointer;
}
.opt:hover:not(:disabled) {
  border-color: #12b5a6;
}
.opt.on {
  border-color: #12b5a6;
  background: #eefaf8;
}
.opt:disabled {
  cursor: default;
}
.box {
  width: 18px;
  height: 18px;
  flex: none;
  border: 1.5px solid #8a94a6;
  display: grid;
  place-items: center;
  font-size: 0.7rem;
  color: #0e7f74;
}
.box.round {
  border-radius: 50%;
}
.opt.on .box {
  border-color: #12b5a6;
}
</style>
