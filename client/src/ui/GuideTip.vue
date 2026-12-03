<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getPcApp } from '@/data/workstation'
import { isTyping } from '@/game/input'
import { guideFor } from '@/logic/guide'
import { isComplete } from '@/logic/tasks'
import { useGameStore } from '@/stores/game'
import { useTasksStore } from '@/stores/tasks'

const game = useGameStore()
const tasks = useTasksStore()
const open = ref(false)

const guide = computed(() => {
  const t = tasks.task
  const p = tasks.current
  return guideFor({
    role: game.roleId,
    pcOpen: game.pcOpen,
    pcApp: game.pcApp,
    pcAppName: getPcApp(game.pcApp)?.nom,
    prompt: game.prompt,
    seatedAt: game.seat && game.seat.kind !== 'desk' ? game.seat.place : null,
    introSeen: p.introSeen,
    tutoDone: tasks.tutoDone,
    tutoTotal: tasks.tutos.length,
    task: t ? { kind: t.kind, tuto: !!t.tuto, multi: t.kind === 'choisir' && t.answers.length > 1 } : null,
    complete: !!t && !!p.answer && isComplete(t, p.answer),
    validated: !!p.result,
  })
})

// T (hors saisie et hors UI) ou F1 : ouvrir / fermer l'aide.
function onKey(e: KeyboardEvent) {
  if (e.key === 'F1') {
    e.preventDefault()
    open.value = !open.value
  } else if (e.key.toLowerCase() === 't' && !isTyping() && !game.uiOpen) {
    open.value = !open.value
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="guide" :class="{ open }">
    <button class="pill" :title="open ? 'Masquer l’aide (T ou F1)' : 'Que faire ? (T ou F1)'" @click="open = !open">
      <span class="q">?</span>
      <span class="obj">{{ guide.objectif }}</span>
      <span class="kbd">{{ open ? '▲' : 'T' }}</span>
    </button>
    <div v-if="open" class="bubble">
      <p class="action">{{ guide.action }}</p>
      <ol>
        <li v-for="(s, i) in guide.etapes" :key="i" :class="{ done: s.done, cur: s.current }">
          <span class="mark">{{ s.done ? '✓' : i + 1 }}</span>{{ s.t }}
        </li>
      </ol>
      <p class="tip"><b>Où trouver l’info ?</b> {{ guide.astuce }}</p>
      <p class="foot">Le guide t’indique quoi faire et où cliquer, jamais la réponse.</p>
    </div>
  </div>
</template>

<style scoped>
.guide {
  position: fixed;
  top: 6px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: min(560px, 92vw);
  cursor: auto;
}
.pill {
  display: flex;
  align-items: center;
  gap: 9px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 5px 8px 5px 6px;
  color: var(--text);
  font: inherit;
  font-size: 0.74rem;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
}
.pill:hover {
  border-color: var(--accent);
}
.q {
  width: 20px;
  height: 20px;
  border-radius: 3px;
  background: var(--accent);
  color: var(--accent-ink);
  display: grid;
  place-items: center;
  font-weight: 800;
}
.obj {
  font-weight: 600;
}
.kbd {
  font-size: 0.6rem;
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 3px;
  padding: 0 5px;
}
.bubble {
  position: relative;
  margin-top: 8px;
  background: var(--panel);
  border: 1px solid var(--accent);
  border-radius: var(--radius);
  padding: 11px 13px;
  font-size: 0.74rem;
  line-height: 1.5;
  color: var(--text);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  width: min(520px, 92vw);
}
.bubble::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;
  width: 10px;
  height: 10px;
  background: var(--panel);
  border-left: 1px solid var(--accent);
  border-top: 1px solid var(--accent);
  transform: translateX(-50%) rotate(45deg);
}
.action {
  font-size: 0.8rem;
  margin-bottom: 8px;
}
ol {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-bottom: 8px;
}
li {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--muted);
}
li.done {
  color: #9fd8d1;
}
li.cur {
  color: var(--text);
  font-weight: 700;
}
.mark {
  width: 17px;
  height: 17px;
  flex: none;
  border-radius: 3px;
  border: 1px solid var(--border);
  display: grid;
  place-items: center;
  font-size: 0.62rem;
}
li.done .mark {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
li.cur .mark {
  border-color: var(--accent);
}
.tip {
  background: var(--panel-2);
  border-radius: 3px;
  padding: 6px 8px;
  margin-bottom: 6px;
}
.foot {
  font-size: 0.64rem;
  color: var(--muted);
}
</style>
