<script setup lang="ts">
import type { Answer, TrouverTask } from '@/logic/tasks'

const props = defineProps<{ task: TrouverTask; answer: Extract<Answer, { kind: 'trouver' }>; locked: boolean }>()

function pick(i: number) {
  if (!props.locked) props.answer.picked = i
}
</script>

<template>
  <div class="lines" :class="{ mono: task.mono }">
    <div v-for="(l, i) in task.lines" :key="i" class="line" :class="{ on: answer.picked === i, locked }" @click="pick(i)">
      <span class="n">{{ i + 1 }}</span><span class="t">{{ l }}</span>
    </div>
  </div>
</template>

<style scoped>
.lines {
  border: 1px solid #d6dce6;
  background: #fff;
}
.lines.mono {
  background: #1f1f1f;
  border-color: #1f1f1f;
  color: #d4d4d4;
  font-family: Consolas, 'Cascadia Code', monospace;
  font-size: 0.8rem;
}
.line {
  display: flex;
  gap: 12px;
  padding: 4px 10px;
  cursor: pointer;
  border-left: 3px solid transparent;
}
.line:hover:not(.locked) {
  background: rgba(18, 181, 166, 0.12);
}
.line.on {
  background: rgba(18, 181, 166, 0.22);
  border-left-color: #12b5a6;
}
.line.locked {
  cursor: default;
}
.n {
  width: 22px;
  text-align: right;
  color: #8a94a6;
  flex: none;
  user-select: none;
}
.t {
  white-space: pre;
  overflow-x: auto;
}
</style>
