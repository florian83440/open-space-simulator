<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Answer, ComposerTask } from '@/logic/tasks'
import { stableShuffle } from '@/logic/random'

const props = defineProps<{ task: ComposerTask; answer: Extract<Answer, { kind: 'composer' }>; locked: boolean }>()
const selected = ref<number | null>(null)
const order = computed(() => stableShuffle(props.task.pieces.map((_, i) => i), props.task.id))
const pool = computed(() => order.value.filter((i) => !props.answer.slots.includes(i)))

function pick(i: number) {
  if (!props.locked) selected.value = selected.value === i ? null : i
}
function clickSlot(s: number) {
  if (props.locked) return
  if (props.answer.slots[s] !== null) props.answer.slots[s] = null
  else if (selected.value !== null) {
    props.answer.slots[s] = selected.value
    selected.value = null
  }
}
</script>

<template>
  <div class="comp">
    <div class="sentence">
      <div v-for="(label, s) in task.slots" :key="s" class="part">
        <span class="lab">{{ label }}</span>
        <span
          class="slot"
          :class="{ full: answer.slots[s] !== null, hot: answer.slots[s] === null && selected !== null }"
          @click="clickSlot(s)"
        >{{ answer.slots[s] !== null ? task.pieces[answer.slots[s]!]![0] : '…' }}</span>
      </div>
    </div>
    <div class="pool">
      <button v-for="i in pool" :key="i" class="wk-chip" :class="{ sel: selected === i }" @click="pick(i)">{{ task.pieces[i]![0] }}</button>
    </div>
  </div>
</template>

<style scoped>
.sentence {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  padding: 12px;
  margin-bottom: 12px;
}
.part {
  display: flex;
  align-items: center;
  gap: 10px;
}
.lab {
  width: 110px;
  flex: none;
  font-weight: 700;
  font-size: 0.8rem;
  color: #44506a;
}
.slot {
  flex: 1;
  min-height: 32px;
  border: 1px dashed #b7c0cf;
  padding: 6px 10px;
  cursor: pointer;
  color: #8a94a6;
  font-size: 0.82rem;
  background: #fff;
}
.slot.full {
  border: 1px solid #2b6cb0;
  background: #2b6cb0;
  color: #fff;
  font-weight: 600;
}
.slot.hot {
  border-color: #12b5a6;
  box-shadow: 0 0 0 2px #12b5a655;
}
.pool {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
