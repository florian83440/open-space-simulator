<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { personForRole } from '@/data/people'
import { getRole } from '@/data/roles'
import { getPcApp } from '@/data/workstation'
import { useCampaignStore } from '@/stores/campaign'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useSettingsStore } from '@/stores/settings'

// Guide de mission (remplace le guide F1 pendant la campagne) : la tâche du moment, comment la faire et où,
// la bascule de rôle en solo, et la liste des tâches de la mission. Jamais la réponse.
const props = defineProps<{ docked?: boolean }>()
const camp = useCampaignStore()
const game = useGameStore()
const clock = useClockStore()
const settings = useSettingsStore()
const open = ref(true)
/** Liste complète des tâches de la mission (repliée par défaut pour ne pas masquer la scène). */
const all = ref(false)

const t = computed(() => camp.current)
const roleName = (r: string) => `${getRole(r as never).nom} (${personForRole(r as never, 'a').name.split(' ')[0]})`
const where = computed(() => {
  const x = t.value
  if (!x) return ''
  if (x.where === 'meeting') return 'en salle de réunion, assis'
  if (x.app) return `dans ${getPcApp(x.app)?.nom ?? x.app}${x.where === 'pc' || x.check ? ', sur ton poste' : ''}`
  return ''
})
const canOpen = computed(() => !!camp.windowTask && camp.placeOk && !camp.windowOpen)
const counts = computed(() => {
  const s = camp.states.filter((x) => x.state !== 'skipped')
  return { done: s.filter((x) => x.state === 'done').length, all: s.length }
})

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
  <div class="guide" :class="{ docked: props.docked }">
    <button class="apanel row pill" @click="open = !open">
      <span class="q">M{{ camp.mission?.n }}</span>
      <span class="obj">{{ t ? t.title : 'Mission terminée' }}</span>
      <span class="akbd">{{ open ? '▲' : 'F1' }}</span>
    </button>
    <div v-if="open" class="col bubble">
      <div class="head">
        <span>{{ camp.mission?.title }} · {{ camp.actTitle || 'Bilan' }}</span>
        <span>{{ clock.dayLabel }} {{ clock.label }} · {{ counts.done }} / {{ counts.all }}</span>
      </div>
      <template v-if="t">
        <div v-if="camp.otherRole" class="switch">
          <span>🔁 Cette tâche est celle du {{ roleName(camp.otherRole) }}. En duo, c’est à ton binôme ; seul, joue ce rôle.</span>
          <button @click="camp.switchRole()">Jouer {{ getRole(camp.otherRole).court }}</button>
        </div>
        <p v-if="where" class="where">Où : {{ where }}</p>
        <ol class="steps">
          <li v-for="(s, i) in t.how" :key="i"><span class="mark">{{ i + 1 }}</span>{{ settings.text(s) }}</li>
        </ol>
        <button v-if="canOpen" class="go" @click="camp.windowOpen = true">Faire la tâche</button>
        <p v-else-if="camp.windowTask && !camp.placeOk" class="hint">
          {{ t.where === 'meeting' ? 'Assieds-toi en salle de réunion : la tâche s’ouvrira.' : 'Installe-toi à ton poste : la tâche s’ouvrira.' }}
        </p>
      </template>
      <button class="more" @click="all = !all">{{ all ? '▲ Masquer les tâches de la mission' : '▼ Toutes les tâches de la mission' }}</button>
      <ol v-if="all" class="tasks">
        <li v-for="s in camp.states.filter((x) => x.state !== 'skipped')" :key="s.task.id" :class="s.state">
          <span class="mark">{{ s.state === 'done' ? '✓' : '' }}</span>
          <span class="who">{{ s.task.role === 'all' ? '' : getRole(s.task.role).court }}</span>{{ s.task.title }}
        </li>
      </ol>
      <p class="foot">Rôle joué : {{ game.role.nom }}. Le guide dit où aller et comment faire, jamais la réponse.</p>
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
  max-width: 600px;
}
.guide.docked {
  top: auto;
  bottom: calc(1vh + 50px);
  flex-direction: column-reverse;
}
.guide.docked .bubble {
  margin: 0 0 10px;
}
.pill {
  gap: 10px;
  padding: 6px 10px 6px 6px;
  color: var(--ath-text);
  cursor: pointer;
  pointer-events: auto;
}
.q {
  padding: 0 6px;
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
  width: 560px;
  max-height: 60vh;
  overflow: auto;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  padding: 12px 14px;
  line-height: 1.5;
  gap: 8px;
  pointer-events: auto;
}
.head {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ath-accent);
}
.switch {
  display: flex;
  align-items: center;
  gap: 10px;
  border-left: 3px solid var(--ath-violet);
  padding: 4px 8px;
}
.switch button,
.go {
  flex: none;
  background: var(--ath-accent);
  color: var(--ath-ink);
  border: 0;
  padding: 6px 12px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.go {
  align-self: flex-start;
}
.where {
  color: var(--ath-info);
  margin: 0;
}
.hint {
  color: var(--ath-info);
  margin: 0;
}
ol {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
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
.more {
  align-self: flex-start;
  background: none;
  border: 0;
  padding: 0;
  color: var(--ath-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.tasks {
  border-top: 1px solid var(--ath-border);
  padding-top: 8px;
  font-size: 12px;
}
.tasks li {
  color: var(--ath-dim);
}
.tasks li.done {
  color: var(--ath-ok);
}
.tasks li.done .mark {
  background: var(--ath-ok);
  border-color: var(--ath-ok);
  color: var(--ath-ink);
}
.tasks li.current {
  color: var(--ath-text);
  font-weight: 700;
}
.tasks li.current .mark {
  border-color: var(--ath-accent);
}
.tasks .who {
  width: 44px;
  flex: none;
  color: var(--ath-muted);
}
.foot {
  font-size: 11px;
  color: var(--ath-dim);
  margin: 0;
}
</style>
