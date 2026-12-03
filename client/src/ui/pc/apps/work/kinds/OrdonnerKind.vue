<script setup lang="ts">
import type { Answer, OrdonnerTask } from '@/logic/tasks'

const props = defineProps<{ task: OrdonnerTask; answer: Extract<Answer, { kind: 'ordonner' }>; locked: boolean }>()

function move(i: number, d: -1 | 1) {
  const o = props.answer.order
  const j = i + d
  if (props.locked || j < 0 || j >= o.length) return
  ;[o[i], o[j]] = [o[j]!, o[i]!]
}
</script>

<template>
  <div class="ord">
    <div v-if="task.ends" class="end">{{ task.ends[0] }} ↑</div>
    <div v-for="(id, i) in answer.order" :key="id" class="row">
      <span class="rank">{{ i + 1 }}</span>
      <span class="text" :class="{ mono: task.mono }">{{ task.items[id] }}</span>
      <span class="arrows">
        <button :disabled="locked || i === 0" title="Monter" @click="move(i, -1)">▲</button>
        <button :disabled="locked || i === answer.order.length - 1" title="Descendre" @click="move(i, 1)">▼</button>
      </span>
    </div>
    <div v-if="task.ends" class="end">{{ task.ends[1] }} ↓</div>
  </div>
</template>

<style scoped>
.ord {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.end {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  font-weight: 700;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  padding: 8px 10px;
}
.rank {
  width: 24px;
  height: 24px;
  flex: none;
  display: grid;
  place-items: center;
  background: #12b5a6;
  color: #042b27;
  font-weight: 800;
  font-size: 0.8rem;
}
.text {
  flex: 1;
  font-size: 0.84rem;
  font-weight: 600;
  white-space: pre-wrap;
}
.mono {
  font-family: Consolas, 'Cascadia Code', monospace;
  font-weight: 400;
  font-size: 0.8rem;
}
.arrows {
  display: flex;
  gap: 4px;
}
.arrows button {
  width: 28px;
  height: 26px;
  border: 1px solid #d6dce6;
  background: #fff;
  cursor: pointer;
  color: #44506a;
}
.arrows button:disabled {
  opacity: 0.3;
  cursor: default;
}
</style>
