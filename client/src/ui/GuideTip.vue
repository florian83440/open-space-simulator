<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getPcApp } from '@/data/workstation'
import { guideFor } from '@/logic/guide'
import { isComplete } from '@/logic/tasks'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'
import { useTasksStore } from '@/stores/tasks'
import { useWelcomeStore } from '@/stores/welcome'
import { useSettingsStore } from '@/stores/settings'

const game = useGameStore()
const tasks = useTasksStore()
const project = useProjectStore()
const welcome = useWelcomeStore()
const settings = useSettingsStore()
const open = ref(false)

/** Raccourcis, avec les touches choisies dans les paramètres. */
const SHORTCUTS = computed(() => {
  const k = settings.label
  return [
    [`${k('fwd')}${k('left')}${k('back')}${k('right')}`, 'se déplacer'],
    [k('run'), 'courir'],
    [`Souris / ${k('turnLeft')} ${k('turnRight')}`, 'regarder'],
    [k('interact'), 'interagir · parler · se lever'],
    ['1–6', 'barre rapide'],
    [k('bag'), 'sac'],
    [k('phone'), 'téléphone'],
    [k('chat'), 'chat'],
    [k('mute'), 'couper le son'],
    ['F1', 'que faire ?'],
  ]
})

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
    onboarding: !welcome.active ? null : welcome.state.step === 'depart' ? 'depart' : welcome.deskOpen ? 'poste' : 'ecoute',
    todo: (() => {
      const next = project.todoFor(game.roleId)[0]
      return next ? { text: next.text, app: next.app, appName: getPcApp(next.app)?.nom ?? next.app } : null
    })(),
  })
})

// F1 : ouvrir / fermer l'aide (T est la touche du téléphone).
function onKey(e: KeyboardEvent) {
  if (e.key === 'F1') {
    e.preventDefault()
    open.value = !open.value
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="guide">
    <button class="apanel row pill" :title="open ? 'Masquer l’aide (F1)' : 'Que faire ? (F1)'" @click="open = !open">
      <span class="q">?</span>
      <span class="obj">{{ settings.text(guide.objectif) }}</span>
      <span class="akbd">{{ open ? '▲' : 'F1' }}</span>
    </button>
    <div v-if="open" class="col bubble">
      <p class="action">{{ settings.text(guide.action) }}</p>
      <ol>
        <li v-for="(s, i) in guide.etapes" :key="i" :class="{ done: s.done, cur: s.current }">
          <span class="mark">{{ s.done ? '✓' : i + 1 }}</span>{{ settings.text(s.t) }}
        </li>
      </ol>
      <p class="tip"><b>Où trouver l’info ?</b> {{ settings.text(guide.astuce) }}</p>
      <div class="keys">
        <span v-for="[k, l] in SHORTCUTS" :key="k"><span class="akbd">{{ k }}</span> {{ l }}</span>
      </div>
      <p class="foot">Le guide t’indique quoi faire et où cliquer, jamais la réponse.</p>
    </div>
  </div>
</template>

<style scoped>
.guide {
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 560px;
}
.pill {
  gap: 10px;
  padding: 6px 10px 6px 6px;
  color: var(--ath-text);
  cursor: pointer;
}
.pill:hover {
  border-color: var(--ath-accent);
}
.q {
  width: 22px;
  height: 22px;
  flex: none;
  background: var(--ath-accent);
  color: var(--ath-ink);
  display: grid;
  place-items: center;
  font-weight: 700;
}
.obj {
  font-weight: 600;
}
.bubble {
  margin-top: 10px;
  width: 520px;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  padding: 12px 14px;
  line-height: 1.5;
  gap: 8px;
  pointer-events: auto;
  cursor: auto;
}
.action {
  font-size: 14px;
}
ol {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
}
li {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ath-muted);
}
li.done {
  color: var(--ath-ok);
}
li.cur {
  color: var(--ath-text);
  font-weight: 700;
}
.mark {
  width: 18px;
  height: 18px;
  flex: none;
  border: 2px solid var(--ath-border);
  display: grid;
  place-items: center;
  font-size: 10px;
}
li.done .mark {
  background: var(--ath-ok);
  border-color: var(--ath-ok);
  color: var(--ath-ink);
}
li.cur .mark {
  border-color: var(--ath-accent);
}
.tip {
  background: rgba(255, 255, 255, 0.05);
  padding: 6px 8px;
}
.keys {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 11px;
  color: var(--ath-muted);
}
.foot {
  font-size: 11px;
  color: var(--ath-dim);
}
</style>
