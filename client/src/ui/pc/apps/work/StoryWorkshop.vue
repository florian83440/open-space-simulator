<script setup lang="ts">
import RelayHint from './RelayHint.vue'
import { computed, ref, watch } from 'vue'
import { criteriaOptions, ESTIMATIONS, POINTS, signature, storyComplete, storyPieces, type PublishedStory } from '@/logic/project'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'
import { useProjectStore } from '@/stores/project'

const project = useProjectStore()
const game = useGameStore()

const open = computed(() => project.myLots.filter((l) => project.stages[l.id] === 'spec'))
const lotId = ref<string | null>(open.value[0]?.id ?? null)
const done = ref<{ titre: string; key: string; story: PublishedStory } | null>(null)
watch(open, (o) => {
  if (!o.some((l) => l.id === lotId.value) && !done.value) lotId.value = o[0]?.id ?? null
})
watch(lotId, (id) => id && project.storyDraft(id), { immediate: true })

const lot = computed(() => (lotId.value ? project.byId(lotId.value) : null))
const spec = computed(() => (lotId.value ? project.specs[lotId.value] : undefined))
const draft = computed(() => (lotId.value ? (project.storyDrafts[lotId.value] ?? null) : null))
const pieces = computed(() => (lot.value ? storyPieces(lot.value) : null))
const criteria = computed(() => (lot.value && spec.value ? criteriaOptions(lot.value, spec.value) : []))
const complete = computed(() => !!draft.value && storyComplete(draft.value))

function toggle(i: number) {
  const d = draft.value
  if (!d) return
  d.criteres = d.criteres.includes(i) ? d.criteres.filter((x) => x !== i) : [...d.criteres, i]
}

async function publish() {
  if (!lot.value || !complete.value || !useIncidentStore().requireNetwork()) return
  if (!confirm('Envoyer la story dans le sprint ? Le Dev et la QA commenceront à partir d’elle.')) return
  const { titre, key } = lot.value
  const story = await project.publishStory(lot.value.id)
  if (story) done.value = { titre, key, story }
}
function next() {
  done.value = null
  lotId.value = open.value[0]?.id ?? null
}
</script>

<template>
  <div class="ws">
    <div v-if="done" class="result">
      <h2>{{ done.key }} est dans le sprint : {{ done.titre }}</h2>
      <div class="score">Qualité de la story : <b>{{ Math.round(done.story.score * 100) }} %</b> · +{{ Math.round(POINTS.story * done.story.score) }} pts</div>
      <p>Le ticket est dans Jira, assigné au Dev ; le fichier et la fonction à écrire sont précisés dans la story. La QA peut préparer sa recette.</p>
      <button class="primary" @click="next">{{ open.length ? 'Story suivante ›' : 'Retour' }}</button>
    </div>

    <div v-else-if="!lot || !spec || !draft || !pieces" class="empty">
      <h2>Aucune spec en attente de story</h2>
      <p>Dès que le BA publie une spec (Confluence), elle arrive ici pour que tu la transformes en story prête pour le sprint.</p>
    </div>

    <template v-else>
      <div class="lots">
        <button v-for="l in open" :key="l.id" :class="{ on: l.id === lotId }" @click="lotId = l.id">{{ l.key }} · {{ l.titre }}</button>
      </div>
      <h2>Préparer la story « {{ lot.titre }} »</h2>
      <RelayHint :lot-id="lot.id" />

      <details class="spec" open>
        <summary>Spec publiée par le BA</summary>
        <ol>
          <li v-for="(r, i) in spec.regles" :key="i">{{ r.text }}</li>
        </ol>
        <ul class="muted">
          <li v-for="(e, i) in spec.exemples" :key="i">{{ e.label }} → {{ e.valeur }}</li>
        </ul>
      </details>

      <section>
        <h3>1. La user story</h3>
        <div class="story">
          <span>En tant que</span>
          <select v-model="draft.role"><option :value="null" disabled>…</option><option v-for="p in pieces.roles" :key="p" :value="p">{{ p }}</option></select>
          <span>je veux</span>
          <select v-model="draft.action"><option :value="null" disabled>…</option><option v-for="p in pieces.actions" :key="p" :value="p">{{ p }}</option></select>
          <span>afin de</span>
          <select v-model="draft.benefice"><option :value="null" disabled>…</option><option v-for="p in pieces.benefices" :key="p" :value="p">{{ p }}</option></select>
        </div>
      </section>

      <section>
        <h3>2. Critères d’acceptation de la story</h3>
        <p class="muted">Coche ce qui fait partie de cette story (ce que le client doit pouvoir vérifier à la livraison).</p>
        <label v-for="(c, i) in criteria" :key="i" class="crit">
          <input type="checkbox" :checked="draft.criteres.includes(i)" @change="toggle(i)" />{{ c.text }}
        </label>
      </section>

      <section>
        <h3>3. Estimation (points de complexité)</h3>
        <div class="est">
          <button v-for="e in ESTIMATIONS" :key="e" :class="{ on: draft.estimation === e }" @click="draft.estimation = e">{{ e }}</button>
        </div>
        <p class="muted">Contrat technique (fixé avec le Dev) : <code>{{ lot.code.file }}</code> — <code>{{ signature(lot) }}</code></p>
      </section>

      <div class="actions">
        <span class="muted">{{ complete ? 'Prête pour le sprint. Une seule tentative.' : 'Complète les 3 étapes.' }}</span>
        <button class="primary" :disabled="!complete || game.roleId !== 'po'" @click="publish">Envoyer dans le sprint</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ws {
  padding: 18px 22px 26px;
  color: #1b2430;
  max-width: 920px;
}
h2 {
  margin: 4px 0 6px;
  font-size: 1.15rem;
}
h3 {
  font-size: 0.82rem;
  margin: 18px 0 8px;
  color: #0e7f74;
}
.muted {
  color: #64748b;
  font-size: 0.8rem;
}
.lots,
.est {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.lots button,
.est button {
  border: 1px solid #c3ccd9;
  background: #fff;
  font: inherit;
  font-size: 0.78rem;
  padding: 4px 10px;
  cursor: pointer;
}
.lots button.on,
.est button.on {
  background: #12b5a6;
  border-color: #12b5a6;
  color: #042b27;
  font-weight: 700;
}
.spec {
  background: #f6f4fe;
  border: 1px solid #e0d8fb;
  padding: 8px 12px;
  font-size: 0.8rem;
  margin-top: 8px;
}
.spec summary {
  cursor: pointer;
  font-weight: 700;
}
.story {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 10px;
  align-items: center;
  font-size: 0.84rem;
}
select {
  font: inherit;
  font-size: 0.8rem;
  padding: 4px;
}
.crit {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 0.82rem;
  padding: 4px 0;
  cursor: pointer;
}
code {
  background: #eef1f5;
  padding: 1px 4px;
}
.actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 18px;
}
.primary {
  background: #12b5a6;
  border: none;
  color: #042b27;
  font: inherit;
  font-weight: 700;
  padding: 8px 16px;
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.4;
  cursor: default;
}
.result .score b {
  color: #0e7f74;
}
.result p,
.empty p {
  font-size: 0.84rem;
  color: #44506a;
}
</style>
