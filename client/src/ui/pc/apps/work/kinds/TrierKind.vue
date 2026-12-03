<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Answer, TrierTask } from '@/logic/tasks'
import { stableShuffle } from '@/logic/random'

const props = defineProps<{ task: TrierTask; answer: Extract<Answer, { kind: 'trier' }>; locked: boolean }>()
const selected = ref<number | null>(null)
const order = computed(() => stableShuffle(props.task.items.map((_, i) => i), props.task.id))
const pool = computed(() => order.value.filter((i) => props.answer.placed[i] === null))
const inCat = (c: number) => order.value.filter((i) => props.answer.placed[i] === c)

function pick(i: number) {
  if (props.locked) return
  selected.value = selected.value === i ? null : i
}
function drop(c: number) {
  if (props.locked || selected.value === null) return
  props.answer.placed[selected.value] = c
  selected.value = null
}
function unplace(i: number) {
  if (!props.locked) props.answer.placed[i] = null
}
</script>

<template>
  <div class="trier">
    <div class="pool" :class="{ empty: !pool.length }">
      <span v-if="!pool.length" class="hint">Toutes les étiquettes sont rangées.</span>
      <button v-for="i in pool" :key="i" class="wk-chip" :class="{ sel: selected === i }" @click="pick(i)">{{ task.items[i]![0] }}</button>
    </div>
    <div class="cols">
      <div v-for="(c, ci) in task.cats" :key="ci" class="col" :class="{ hot: selected !== null }" @click="drop(ci)">
        <div class="ch">{{ c }}</div>
        <button v-for="i in inCat(ci)" :key="i" class="wk-chip placed" @click.stop="unplace(i)">{{ task.items[i]![0] }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pool {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px;
  border: 1px dashed #c3ccd9;
  background: #f8fafc;
  min-height: 48px;
  margin-bottom: 12px;
}
.hint {
  color: #8a94a6;
  font-size: 0.78rem;
}
.cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
}
.col {
  border: 1px solid #d6dce6;
  background: #fff;
  min-height: 120px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}
.col.hot {
  border-color: #12b5a6;
  background: #f0fbfa;
  cursor: pointer;
}
.ch {
  font-weight: 700;
  font-size: 0.74rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #44506a;
  margin-bottom: 2px;
}
</style>
