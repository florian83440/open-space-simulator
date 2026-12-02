<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCodeStore } from '@/stores/code'
import { highlight, languageOf } from './highlight'

const props = defineProps<{ path: string }>()
const emit = defineEmits<{ cursor: [line: number, col: number] }>()
const code = useCodeStore()

const text = computed(() => code.content(props.path))
const html = computed(() => highlight(text.value, languageOf(props.path)) + '\n')
const lines = computed(() => text.value.split('\n').length)

const pre = ref<HTMLElement>()
const gutter = ref<HTMLElement>()
const area = ref<HTMLTextAreaElement>()
const cursor = ref({ line: 1, col: 1 })

function sync() {
  const a = area.value!
  pre.value!.scrollTop = a.scrollTop
  pre.value!.scrollLeft = a.scrollLeft
  gutter.value!.scrollTop = a.scrollTop
}

function updateCursor() {
  const a = area.value!
  const before = a.value.slice(0, a.selectionStart)
  const rows = before.split('\n')
  cursor.value = { line: rows.length, col: rows[rows.length - 1]!.length + 1 }
  emit('cursor', cursor.value.line, cursor.value.col)
}

function onKey(e: KeyboardEvent) {
  const a = area.value!
  if (e.key === 'Tab') {
    e.preventDefault()
    const s = a.selectionStart
    const v = a.value.slice(0, s) + '  ' + a.value.slice(a.selectionEnd)
    code.edit(props.path, v)
    requestAnimationFrame(() => a.setSelectionRange(s + 2, s + 2))
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    code.save(props.path)
  }
}
</script>

<template>
  <div class="editor">
    <div ref="gutter" class="gutter"><div v-for="n in lines" :key="n" :class="{ cur: n === cursor.line }">{{ n }}</div></div>
    <div class="surface">
      <!-- eslint-disable-next-line vue/no-v-html : le HTML vient de highlight(), qui échappe tout -->
      <pre ref="pre" class="hl" aria-hidden="true" v-html="html" />
      <textarea
        ref="area"
        :value="text"
        spellcheck="false"
        autocomplete="off"
        wrap="off"
        @input="code.edit(path, ($event.target as HTMLTextAreaElement).value); updateCursor()"
        @scroll="sync"
        @keydown="onKey"
        @keyup="updateCursor"
        @click="updateCursor"
      />
    </div>
  </div>
</template>

<style scoped>
.editor {
  flex: 1;
  display: flex;
  min-height: 0;
  background: #1f1f1f;
  font-family: Consolas, 'Cascadia Code', 'Courier New', monospace;
  font-size: 13px;
  line-height: 19px;
}
.gutter {
  width: 52px;
  flex: none;
  overflow: hidden;
  text-align: right;
  padding: 6px 14px 6px 0;
  color: #6e7681;
  user-select: none;
}
.gutter .cur {
  color: #cccccc;
}
.surface {
  flex: 1;
  position: relative;
  min-width: 0;
}
.hl,
textarea {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 6px 10px;
  font: inherit;
  line-height: inherit;
  white-space: pre;
  tab-size: 2;
  overflow: auto;
  border: none;
}
.hl {
  color: #cccccc;
  pointer-events: none;
  overflow: hidden;
}
textarea {
  background: transparent;
  color: transparent;
  caret-color: #aeafad;
  resize: none;
  outline: none;
}
textarea::selection {
  background: #264f78;
  color: transparent;
}
.hl :deep(.t-kw) {
  color: #569cd6;
}
.hl :deep(.t-str) {
  color: #ce9178;
}
.hl :deep(.t-com) {
  color: #6a9955;
}
.hl :deep(.t-num) {
  color: #b5cea8;
}
.hl :deep(.t-fn) {
  color: #dcdcaa;
}
.hl :deep(.t-key) {
  color: #9cdcfe;
}
</style>
