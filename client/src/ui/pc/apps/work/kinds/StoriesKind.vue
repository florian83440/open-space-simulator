<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Answer, StoriesTask } from '@/logic/tasks'
import { stableShuffle } from '@/logic/random'

type Col = 'role' | 'action' | 'benefit'
const COLS: { id: Col; label: string; ph: string }[] = [
  { id: 'role', label: 'Rôles', ph: 'rôle' },
  { id: 'action', label: 'Actions', ph: 'action' },
  { id: 'benefit', label: 'Bénéfices', ph: 'bénéfice' },
]

const props = defineProps<{ task: StoriesTask; answer: Extract<Answer, { kind: 'stories' }>; locked: boolean }>()
const selected = ref<{ col: number; i: number } | null>(null)

const pools = computed(() =>
  COLS.map((c, ci) => {
    const used = new Set(props.answer.rows.map((r) => r[ci]))
    return stableShuffle(props.task.columns[c.id].map((_, i) => i), `${props.task.id}-${c.id}`).filter((i) => !used.has(i))
  }),
)
const text = (ci: number, i: number) => props.task.columns[COLS[ci]!.id][i]

function pick(col: number, i: number) {
  if (props.locked) return
  selected.value = selected.value?.col === col && selected.value.i === i ? null : { col, i }
}
function clickSlot(r: number, col: number) {
  if (props.locked) return
  const row = props.answer.rows[r]!
  if (row[col] !== null) row[col] = null
  else if (selected.value?.col === col) {
    row[col] = selected.value.i
    selected.value = null
  }
}
</script>

<template>
  <div>
    <div class="brief">Brief client — <b>{{ task.brief }}</b></div>
    <div class="stories">
      <div v-for="(row, r) in answer.rows" :key="r" class="story">
        <span class="lab">En tant que</span>
        <span class="slot c0" :class="{ full: row[0] !== null, hot: row[0] === null && selected?.col === 0 }" @click="clickSlot(r, 0)">{{ row[0] !== null ? text(0, row[0]) : COLS[0]!.ph }}</span>
        <span class="lab">, je veux</span>
        <span class="slot c1" :class="{ full: row[1] !== null, hot: row[1] === null && selected?.col === 1 }" @click="clickSlot(r, 1)">{{ row[1] !== null ? text(1, row[1]) : COLS[1]!.ph }}</span>
        <span class="slot c2" :class="{ full: row[2] !== null, hot: row[2] === null && selected?.col === 2 }" @click="clickSlot(r, 2)">{{ row[2] !== null ? text(2, row[2]) : COLS[2]!.ph }}</span>
      </div>
    </div>
    <div class="pool">
      <div v-for="(c, ci) in COLS" :key="c.id" class="prow">
        <span class="pt">{{ c.label }}</span>
        <button
          v-for="i in pools[ci]"
          :key="i"
          class="frag"
          :class="['c' + ci, { sel: selected?.col === ci && selected.i === i }]"
          @click="pick(ci, i)"
        >{{ text(ci, i) }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.brief {
  font-size: 0.82rem;
  margin-bottom: 10px;
}
.stories {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}
.story {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  padding: 9px 11px;
  font-size: 0.82rem;
  line-height: 1.7;
}
.lab {
  color: #6b7689;
}
.slot {
  min-width: 88px;
  text-align: center;
  border: 1px dashed #b7c0cf;
  padding: 2px 9px;
  cursor: pointer;
  color: #8a94a6;
  font-weight: 600;
}
.slot.full {
  border-style: solid;
  color: #fff;
}
.slot.c0.full {
  background: #9333ea;
  border-color: #9333ea;
}
.slot.c1.full {
  background: #2b6cb0;
  border-color: #2b6cb0;
}
.slot.c2.full {
  background: #0e9f6e;
  border-color: #0e9f6e;
}
.slot.hot {
  border-color: #12b5a6;
  box-shadow: 0 0 0 2px #12b5a688;
  color: #0e7f74;
}
.pool {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.prow {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.pt {
  width: 74px;
  font-size: 0.66rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  font-weight: 700;
}
.frag {
  border: 1px solid #d6dce6;
  padding: 4px 11px;
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
  background: #fff;
  color: #2d3748;
}
.frag.c0 {
  border-left: 3px solid #9333ea;
}
.frag.c1 {
  border-left: 3px solid #2b6cb0;
}
.frag.c2 {
  border-left: 3px solid #0e9f6e;
}
.frag.sel {
  box-shadow: 0 0 0 2px #12b5a6;
  border-color: #12b5a6;
}
</style>
