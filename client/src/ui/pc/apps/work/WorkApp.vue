<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { DEVICE_LABEL } from '@/logic/network/interventions'
import { useGameStore } from '@/stores/game'
import { useNetworkStore } from '@/stores/network'
import { useAdStore } from '@/stores/ad'
import { useEnvConfigStore } from '@/stores/envconfig'
import { useProjectStore } from '@/stores/project'
import { useTasksStore } from '@/stores/tasks'
import Intro from './Intro.vue'
import MyWork from './MyWork.vue'
import ProjectBoard from './ProjectBoard.vue'
import TaskView from './TaskView.vue'

const game = useGameStore()
const tasks = useTasksStore()
const net = useNetworkStore()
const adm = useAdStore()
const envc = useEnvConfigStore()
const project = useProjectStore()
const p = computed(() => tasks.current)
/** Revoir la présentation sans perdre la tâche en cours. */
const reviewIntro = ref(false)
type Tab = 'travail' | 'projet' | 'entrainement'
const tab = ref<Tab>('travail')
watch(
  () => game.roleId,
  () => {
    reviewIntro.value = false
    tab.value = 'travail'
  },
)
const showIntro = computed(() => !p.value.introSeen || reviewIntro.value)
const todo = computed(() => project.todoFor(game.roleId))
const TABS: { id: Tab; label: string }[] = [
  { id: 'travail', label: 'Mon travail' },
  { id: 'projet', label: 'Projet de l’équipe' },
  { id: 'entrainement', label: 'Entraînement' },
]
function startTraining() {
  tab.value = 'entrainement'
  tasks.start()
}
</script>

<template>
  <div class="work" :style="{ '--rc': game.role.color }">
    <aside class="side">
      <div class="who">
        <span class="sq">{{ game.role.court }}</span>
        <div><b>Mon poste</b><small>{{ game.role.nom }}</small></div>
      </div>
      <div class="stat"><span>Score de l’équipe</span><b>{{ project.score }}</b></div>
      <div class="stat"><span>Apport du rôle {{ game.role.court }}</span><b>{{ project.contrib[game.roleId] }}</b></div>
      <div class="stat"><span>Revenus (prod)</span><b>+{{ project.income }}/min</b></div>
      <div class="group">À faire sur le projet</div>
      <div v-if="!todo.length" class="none">Rien en attente pour ton rôle.</div>
      <div v-for="t in todo.slice(0, 8)" :key="t.lot.id" class="step cur">
        <span class="mark">›</span>{{ t.text }}
      </div>
      <div class="group">Entraînement · {{ p.points }} pts</div>
      <div v-for="(t, i) in tasks.tutos" :key="t.id" class="step" :class="{ done: p.done.includes(t.id) }">
        <span class="mark">{{ p.done.includes(t.id) ? '✓' : i + 1 }}</span>{{ t.titre }}
      </div>
      <template v-if="net.hasInterventions && net.current">
        <div class="group">Intervention sur site</div>
        <div class="onsite" :class="{ done: !!net.mine.result }">
          <b>{{ net.current.titre }}</b>
          <small>Ticket GLPI n° {{ net.mine.ticketId }} · {{ net.mine.result ? 'clôturée' : 'à faire' }}</small>
          <small>Où : salle serveurs, baie réseau R01 — {{ DEVICE_LABEL[net.current.device] }}</small>
        </div>
      </template>
      <template v-if="adm.current">
        <div class="group">Mission d’annuaire</div>
        <div class="onsite" :class="{ done: !!adm.mine.result }">
          <b>{{ adm.current.titre }}</b>
          <small>Ticket GLPI n° {{ adm.mine.ticketId }} · {{ adm.mine.result ? 'clôturée' : 'à faire' }}</small>
          <small>Où : appli Active Directory de ce poste</small>
        </div>
      </template>
      <template v-if="envc.current">
        <div class="group">Demande d’environnement</div>
        <div class="onsite" :class="{ done: !!envc.mine.result }">
          <b>{{ envc.current.titre }}</b>
          <small>De {{ envc.current.requester }} · {{ envc.mine.result ? 'clôturée' : 'à faire' }}</small>
          <small>Où : appli Pipelines › Environnements</small>
        </div>
      </template>
      <span class="spacer" />
      <button v-if="p.introSeen" class="link" @click="reviewIntro = !reviewIntro">
        {{ reviewIntro ? '← Retour' : 'Revoir la présentation du rôle' }}
      </button>
    </aside>
    <main class="main">
      <Intro v-if="showIntro" @start="reviewIntro = false; tab = 'travail'" />
      <template v-else>
        <nav class="tabs">
          <button v-for="t in TABS" :key="t.id" :class="{ on: tab === t.id }" @click="t.id === 'entrainement' ? startTraining() : (tab = t.id)">
            {{ t.label }}<span v-if="t.id === 'travail' && todo.length" class="n">{{ todo.length }}</span>
          </button>
        </nav>
        <MyWork v-if="tab === 'travail'" />
        <ProjectBoard v-else-if="tab === 'projet'" />
        <TaskView v-else-if="tasks.task && p.answer" />
        <div v-else class="empty">Aucune tâche d’entraînement disponible pour ce rôle.</div>
      </template>
    </main>
  </div>
</template>

<style scoped>
.onsite {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  background: #fff;
  border: 1px solid #e3e8ef;
  border-left: 3px solid var(--rc);
  font-size: 0.8rem;
}
.onsite small {
  color: #64748b;
}
.onsite.done {
  opacity: 0.6;
}
.work {
  height: 100%;
  display: flex;
  background: #fff;
  font-size: 0.86rem;
}
.side {
  width: 240px;
  flex: none;
  background: #f3f5f8;
  border-right: 1px solid #e3e8ef;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow: auto;
}
.who {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.who small {
  display: block;
  color: #64748b;
  font-size: 0.76rem;
}
.sq {
  min-width: 36px;
  padding: 0 5px;
  height: 36px;
  background: var(--rc);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 0.78rem;
}
.stat {
  display: flex;
  justify-content: space-between;
  background: #fff;
  border: 1px solid #e3e8ef;
  padding: 6px 9px;
  font-size: 0.78rem;
  color: #44506a;
}
.stat b {
  color: #0e7f74;
}
.group {
  font-size: 0.66rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-weight: 700;
  color: #64748b;
  margin: 12px 0 4px;
}
.step {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.78rem;
  color: #64748b;
  padding: 3px 0;
}
.step.done {
  color: #0e7f74;
}
.step.cur {
  color: #1b2430;
  font-weight: 700;
}
.mark {
  width: 18px;
  height: 18px;
  flex: none;
  border: 1px solid #c3ccd9;
  display: grid;
  place-items: center;
  font-size: 0.64rem;
  background: #fff;
}
.step.done .mark {
  background: #12b5a6;
  border-color: #12b5a6;
  color: #042b27;
}
.none {
  font-size: 0.76rem;
  color: #8a94a6;
}
.hist {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  font-size: 0.76rem;
  padding: 3px 0;
  border-bottom: 1px solid #e8ecf2;
}
.hist span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hist b {
  color: #0e7f74;
}
.spacer {
  flex: 1;
}
.link {
  border: none;
  background: none;
  color: #0e7f74;
  font: inherit;
  font-size: 0.78rem;
  text-align: left;
  cursor: pointer;
  text-decoration: underline;
  padding: 6px 0;
}
.main {
  flex: 1;
  min-width: 0;
  overflow: auto;
}
.empty {
  padding: 30px;
  color: #64748b;
}
.tabs {
  display: flex;
  gap: 2px;
  border-bottom: 1px solid #e3e8ef;
  padding: 0 14px;
  position: sticky;
  top: 0;
  background: #fff;
  z-index: 1;
}
.tabs button {
  border: none;
  background: none;
  font: inherit;
  font-size: 0.82rem;
  padding: 10px 12px;
  color: #64748b;
  cursor: pointer;
  border-bottom: 3px solid transparent;
}
.tabs button.on {
  color: #1b2430;
  font-weight: 700;
  border-bottom-color: #12b5a6;
}
.tabs .n {
  background: #e8590c;
  color: #fff;
  font-size: 0.66rem;
  padding: 0 5px;
  margin-left: 6px;
}
</style>

<style>
/* Étiquette cliquable commune aux tâches (trier, composer). */
.wk-chip {
  border: 1px solid #c3ccd9;
  background: #fff;
  padding: 5px 10px;
  font: inherit;
  font-size: 0.8rem;
  color: #1b2430;
  cursor: pointer;
  text-align: left;
}
.wk-chip:hover {
  border-color: #12b5a6;
}
.wk-chip.sel {
  border-color: #12b5a6;
  box-shadow: 0 0 0 2px #12b5a6;
}
.wk-chip.placed {
  background: #eef6f5;
  border-color: #9fd8d1;
}
</style>
