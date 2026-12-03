<script setup lang="ts">
import { computed } from 'vue'
import { parseCompleter, type Answer, type CompleterTask } from '@/logic/tasks'
import { stableShuffle } from '@/logic/random'

const props = defineProps<{ task: CompleterTask; answer: Extract<Answer, { kind: 'completer' }>; locked: boolean }>()
const parsed = computed(() => parseCompleter(props.task.text))
/** Options de chaque trou, dans un ordre mélangé (la 1ʳᵉ de la donnée est la bonne). */
const shuffled = computed(() => parsed.value.blanks.map((b, k) => stableShuffle(b.options.map((_, i) => i), `${props.task.id}-${k}`)))

function set(k: number, v: string) {
  props.answer.picks[k] = v === '' ? null : Number(v)
}
</script>

<template>
  <div class="cmp" :class="{ mono: task.mono }">
    <template v-for="(p, i) in parsed.parts" :key="i">
      <span v-if="typeof p === 'string'">{{ p }}</span>
      <select
        v-else
        :value="answer.picks[p.blank] ?? ''"
        :disabled="locked"
        :class="{ empty: answer.picks[p.blank] === null }"
        @change="set(p.blank, ($event.target as HTMLSelectElement).value)"
      >
        <option value="">— choisir —</option>
        <option v-for="o in shuffled[p.blank]" :key="o" :value="o">{{ parsed.blanks[p.blank]!.options[o] }}</option>
      </select>
    </template>
  </div>
</template>

<style scoped>
.cmp {
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  padding: 14px;
  font-size: 0.9rem;
  line-height: 2.2;
  white-space: pre-wrap;
}
.cmp.mono {
  font-family: Consolas, 'Cascadia Code', monospace;
  font-size: 0.84rem;
  background: #1f1f1f;
  color: #d4d4d4;
  border-color: #1f1f1f;
}
select {
  font: inherit;
  font-weight: 700;
  border: 1px solid #12b5a6;
  background: #e9f8f6;
  color: #0e5f57;
  padding: 1px 4px;
  cursor: pointer;
}
select.empty {
  border-style: dashed;
  background: #fff;
  color: #8a94a6;
  font-weight: 400;
}
</style>
