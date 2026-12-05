<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { runCommand } from '@/logic/network/cmd'
import type { NetStatus } from '@/logic/network/floor'
import { runShell } from '@/logic/network/shell'

/**
 * Invite de commandes Windows (ipconfig, ping…) ou terminal Linux (ip a, ping…) si `user` est donné :
 * les réponses découlent du réseau réel du poste.
 */
const props = defineProps<{ status: NetStatus; host: string; /** Utilisateur Linux : terminal bash. */ user?: string; wifi?: boolean }>()
const emit = defineEmits<{ ran: [line: string] }>()

const linux = computed(() => !!props.user)
const lines = ref<string[]>(
  props.user
    ? [`Bienvenue sur ${props.host} (GNU/Linux, poste TechCorp).`, 'Tape « help » pour la liste des commandes.', '']
    : ['Microsoft Windows [version 10.0]', '(c) TechCorp. Tape « help » pour la liste des commandes.', ''],
)
const input = ref('')
const history = ref<string[]>([])
let hIdx = -1
const screen = ref<HTMLElement | null>(null)
const field = ref<HTMLInputElement | null>(null)
const promptText = computed(() => (props.user ? `${props.user}@${props.host.toLowerCase()}:~$ ` : 'C:\\Users\\poste>'))

async function run() {
  const line = input.value
  input.value = ''
  hIdx = -1
  if (line.trim()) history.value.unshift(line)
  const cmd = line.trim()
  if (linux.value ? cmd === 'clear' : cmd.toLowerCase() === 'cls') lines.value = []
  else
    lines.value.push(
      promptText.value + line,
      ...(props.user ? runShell(props.status, line, { host: props.host.toLowerCase(), user: props.user, wifi: props.wifi }) : runCommand(props.status, line, props.host)),
    )
  if (lines.value.length > 400) lines.value.splice(0, lines.value.length - 400)
  if (cmd) emit('ran', line)
  await nextTick()
  screen.value?.scrollTo({ top: screen.value.scrollHeight })
}

function browse(d: 1 | -1) {
  hIdx = Math.max(-1, Math.min(history.value.length - 1, hIdx + d))
  input.value = hIdx < 0 ? '' : history.value[hIdx]!
}

onMounted(() => field.value?.focus())
</script>

<template>
  <div ref="screen" class="cmd" :class="{ linux }" @click="field?.focus()">
    <div v-for="(l, k) in lines" :key="k" class="ln">{{ l || '\u00a0' }}</div>
    <div class="ln in">
      <span class="ps">{{ promptText }}</span>
      <input
        ref="field"
        v-model="input"
        spellcheck="false"
        autocomplete="off"
        @keydown.enter.prevent="run"
        @keydown.up.prevent="browse(1)"
        @keydown.down.prevent="browse(-1)"
      />
    </div>
  </div>
</template>

<style scoped>
.cmd {
  height: 100%;
  min-height: 320px;
  background: #0c0c0c;
  color: #cccccc;
  font-family: Consolas, 'IBM Plex Mono', monospace;
  font-size: 0.82rem;
  line-height: 1.35;
  padding: 8px 10px;
  overflow-y: auto;
  cursor: text;
}
.cmd.linux {
  background: #2b2b2b;
  color: #e6e6e6;
  font-family: 'IBM Plex Mono', 'DejaVu Sans Mono', monospace;
}
.ln {
  white-space: pre-wrap;
  word-break: break-all;
  tab-size: 8;
}
.in {
  display: flex;
}
.linux .ps {
  color: #8ae234;
  white-space: pre;
}
.in input {
  flex: 1;
  background: transparent;
  border: 0;
  outline: 0;
  color: inherit;
  font: inherit;
  padding: 0;
}
</style>
