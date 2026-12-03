<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { DEVICE_LABEL } from '@/logic/network/interventions'
import { useGameStore } from '@/stores/game'
import { useNetworkStore } from '@/stores/network'
import { useTasksStore } from '@/stores/tasks'
import Intro from './Intro.vue'
import TaskView from './TaskView.vue'

const game = useGameStore()
const tasks = useTasksStore()
const net = useNetworkStore()
const p = computed(() => tasks.current)
/** Revoir la présentation sans perdre la tâche en cours. */
const reviewIntro = ref(false)
watch(() => game.roleId, () => (reviewIntro.value = false))
const showIntro = computed(() => !p.value.introSeen || reviewIntro.value)
</script>

<template>
  <div class="work" :style="{ '--rc': game.role.color }">
    <aside class="side">
      <div class="who">
        <span class="sq">{{ game.role.court }}</span>
        <div><b>Mon poste</b><small>{{ game.role.nom }}</small></div>
      </div>
      <div class="stat"><span>Points ({{ game.role.court }})</span><b>{{ p.points }}</b></div>
      <div class="stat"><span>Total de la partie</span><b>{{ game.points }}</b></div>
      <div class="group">Tuto</div>
      <div v-for="(t, i) in tasks.tutos" :key="t.id" class="step" :class="{ done: p.done.includes(t.id), cur: p.currentId === t.id && !p.result }">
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
      <div class="group">Tâches réalisées</div>
      <div v-if="!p.history.filter((h) => !h.tuto).length" class="none">Aucune pour l’instant.</div>
      <div v-for="(h, k) in p.history.filter((h) => !h.tuto).slice(0, 12)" :key="k" class="hist">
        <span>{{ h.titre }}</span><b>+{{ h.pts }}</b>
      </div>
      <span class="spacer" />
      <button v-if="p.introSeen" class="link" @click="reviewIntro = !reviewIntro">
        {{ reviewIntro ? '← Retour à ma tâche' : 'Revoir la présentation du rôle' }}
      </button>
    </aside>
    <main class="main">
      <Intro v-if="showIntro" @start="reviewIntro = false" />
      <TaskView v-else-if="tasks.task && p.answer" />
      <div v-else class="empty">Aucune tâche disponible pour ce rôle.</div>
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
