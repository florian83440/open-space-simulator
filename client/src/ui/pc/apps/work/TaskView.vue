<script setup lang="ts">
import { computed, type Component } from 'vue'
import { PROJECT } from '@/data/tasks'
import { KIND_HELP } from '@/logic/guide'
import { maxPoints, type TaskKind } from '@/logic/tasks'
import { useTasksStore } from '@/stores/tasks'
import ChoisirKind from './kinds/ChoisirKind.vue'
import CompleterKind from './kinds/CompleterKind.vue'
import ComposerKind from './kinds/ComposerKind.vue'
import OrdonnerKind from './kinds/OrdonnerKind.vue'
import StoriesKind from './kinds/StoriesKind.vue'
import TrierKind from './kinds/TrierKind.vue'
import TrouverKind from './kinds/TrouverKind.vue'

const KINDS: Record<TaskKind, Component> = {
  trier: TrierKind,
  ordonner: OrdonnerKind,
  composer: ComposerKind,
  completer: CompleterKind,
  choisir: ChoisirKind,
  trouver: TrouverKind,
  stories: StoriesKind,
}
const KIND_LABEL: Record<TaskKind, string> = {
  trier: 'Trier',
  ordonner: 'Ordonner',
  composer: 'Composer',
  completer: 'Compléter',
  choisir: 'Choisir',
  trouver: 'Trouver l’erreur',
  stories: 'Atelier user stories',
}

const tasks = useTasksStore()
const task = computed(() => tasks.task!)
const p = computed(() => tasks.current)
const scoreClass = computed(() => {
  const s = p.value.result?.score ?? 0
  return s >= 0.99 ? 'great' : s >= 0.5 ? 'ok' : 'low'
})
</script>

<template>
  <div class="tv">
    <div class="meta">
      <span v-if="task.tuto" class="tag tuto">Tuto {{ tasks.tutoDone + (p.result ? 0 : 1) }}/{{ tasks.tutos.length }}</span>
      <span v-else class="tag">Difficulté <i v-for="n in 3" :key="n" :class="{ on: n <= task.difficulte }" /></span>
      <span class="tag kind">{{ KIND_LABEL[task.kind] }}</span>
      <span class="proj">Projet {{ PROJECT.name }}</span>
      <span class="max">jusqu’à {{ maxPoints(task) }} pts</span>
    </div>
    <h2>{{ task.titre }}</h2>
    <p class="consigne">{{ task.consigne }}</p>

    <div v-if="task.tuto && !p.result" class="coach">
      <b>Comment faire :</b> {{ KIND_HELP[task.kind] }} Puis clique sur « Valider ».
    </div>

    <pre v-if="task.support" class="support" :class="{ mono: task.mono }">{{ task.support }}</pre>

    <component :is="KINDS[task.kind]" :key="task.id" :task="task" :answer="p.answer" :locked="!!p.result" />

    <div class="actions">
      <button v-if="!p.result" class="valid" :disabled="!tasks.canValidate" @click="tasks.validate()">Valider</button>
      <span v-if="!p.result && !tasks.canValidate" class="wait">Termine la tâche pour pouvoir valider (une seule tentative).</span>
      <div v-if="p.result" class="result" :class="scoreClass">
        <b>Score : {{ Math.round(p.result.score * 100) }} %</b>
        <span>{{ p.result.detail }}</span>
        <span class="pts">+{{ p.result.pts }} pts</span>
      </div>
      <button v-if="p.result" class="next" @click="tasks.next()">
        {{ task.tuto && tasks.tutoDone >= tasks.tutos.length ? 'Tuto terminé — tâches du jour' : 'Tâche suivante' }} ›
      </button>
    </div>
  </div>
</template>

<style scoped>
.tv {
  padding: 18px 22px 26px;
  max-width: 900px;
  color: #1b2430;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 0.72rem;
}
.tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #eef1f6;
  color: #44506a;
  padding: 2px 8px;
  font-weight: 700;
}
.tag i {
  width: 7px;
  height: 7px;
  background: #c3ccd9;
  display: inline-block;
}
.tag i.on {
  background: #12b5a6;
}
.tag.tuto {
  background: #12b5a6;
  color: #042b27;
}
.tag.kind {
  background: #fff;
  border: 1px solid #d6dce6;
}
.proj {
  color: #64748b;
}
.max {
  margin-left: auto;
  color: #0e7f74;
  font-weight: 700;
}
h2 {
  font-size: 1.15rem;
  margin-bottom: 4px;
}
.consigne {
  font-size: 0.9rem;
  margin-bottom: 12px;
}
.coach {
  background: #fff8e1;
  border-left: 3px solid #f0a500;
  padding: 8px 11px;
  font-size: 0.8rem;
  line-height: 1.5;
  margin-bottom: 12px;
}
.support {
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  padding: 10px 12px;
  font-family: inherit;
  font-size: 0.82rem;
  line-height: 1.55;
  white-space: pre-wrap;
  margin-bottom: 12px;
}
.support.mono {
  font-family: Consolas, 'Cascadia Code', monospace;
}
.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  flex-wrap: wrap;
}
.valid {
  background: #12b5a6;
  color: #042b27;
  border: none;
  padding: 9px 20px;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
.valid:disabled {
  opacity: 0.4;
  cursor: default;
}
.wait {
  font-size: 0.76rem;
  color: #64748b;
}
.result {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  font-size: 0.86rem;
  border-left: 4px solid;
}
.result.great {
  background: #e6f7f0;
  border-color: #1a9e6b;
}
.result.ok {
  background: #fff8e1;
  border-color: #f0a500;
}
.result.low {
  background: #fdecec;
  border-color: #e03131;
}
.pts {
  font-weight: 800;
  color: #0e7f74;
}
.next {
  margin-left: auto;
  background: #fff;
  border: 1px solid #12b5a6;
  color: #0e7f74;
  padding: 8px 14px;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
</style>
