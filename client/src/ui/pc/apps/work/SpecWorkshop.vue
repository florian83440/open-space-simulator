<script setup lang="ts">
import RelayHint from './RelayHint.vue'
import { computed, ref, watch } from 'vue'
import { formulationOptions, POINTS, RAW_FORMULATION, SENTENCE_KINDS, specComplete, type PublishedSpec } from '@/logic/project'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'
import { useProjectStore } from '@/stores/project'

const project = useProjectStore()
const game = useGameStore()

const open = computed(() => project.myLots.filter((l) => project.stages[l.id] === 'besoin'))
const lotId = ref<string | null>(open.value[0]?.id ?? null)
watch(open, (o) => {
  if (!o.some((l) => l.id === lotId.value) && !done.value) lotId.value = o[0]?.id ?? null
})
const lot = computed(() => (lotId.value ? project.byId(lotId.value) : null))
// Le brouillon est créé hors d'un computed (pas d'écriture dans un calcul).
watch(lotId, (id) => id && project.specDraft(id), { immediate: true })
const draft = computed(() => (lotId.value ? (project.specDrafts[lotId.value] ?? null) : null))
const options = computed(() => (lot.value ? formulationOptions(lot.value) : []))
const complete = computed(() => !!lot.value && !!draft.value && specComplete(lot.value, draft.value))
const ruleIdx = computed(() => (draft.value ? draft.value.classes.flatMap((c, i) => (c === 'regle' ? [i] : [])) : []))

/** Résultat affiché après publication (le score, jamais la correction). */
const done = ref<{ titre: string; spec: PublishedSpec } | null>(null)

async function publish() {
  if (!lot.value || !complete.value || !useIncidentStore().requireNetwork()) return
  if (!confirm('Publier la spec dans Confluence ? Une seule publication : l’équipe travaillera à partir de ce texte.')) return
  const titre = lot.value.titre
  const spec = await project.publishSpec(lot.value.id)
  if (spec) done.value = { titre, spec }
}
function next() {
  done.value = null
  lotId.value = open.value[0]?.id ?? null
}
const isBool = computed(() => lot.value?.code.returns === 'bool')
</script>

<template>
  <div class="ws">
    <div v-if="done" class="result">
      <h2>Spec publiée : {{ done.titre }}</h2>
      <div class="score">Qualité de la spec : <b>{{ Math.round(done.spec.score * 100) }} %</b> · +{{ Math.round(POINTS.spec * done.spec.score) }} pts</div>
      <p>
        Elle est dans Confluence (Spécifications). Le PO va en tirer une story, la QA ses tests et le Dev son code : ce que tu as écrit
        est ce qu’ils vont construire. S’ils ont un doute, ils viendront te voir.
      </p>
      <button class="primary" @click="next">{{ open.length ? 'Demande suivante ›' : 'Retour' }}</button>
    </div>

    <div v-else-if="!lot" class="empty">
      <h2>Aucune demande du client à spécifier</h2>
      <p>Les demandes arrivent par mail (Outlook). La suivante arrivera dès qu’une spec en cours sera publiée.</p>
    </div>

    <template v-else-if="draft">
      <div class="lots">
        <button v-for="l in open" :key="l.id" :class="{ on: l.id === lotId }" @click="lotId = l.id">{{ l.key }} · {{ l.titre }}</button>
      </div>
      <h2>Spécifier « {{ lot.titre }} »</h2>
      <RelayHint :lot-id="lot.id" />
      <p class="consigne">
        Transforme la demande du client en spec claire et testable. Ce que tu publies est ce que l’équipe construira.
      </p>

      <section>
        <h3>1. Trier les phrases du mail</h3>
        <div v-for="(s, i) in lot.mail.sentences" :key="i" class="sentence">
          <span class="txt">« {{ s.text }} »</span>
          <span class="kinds">
            <button
              v-for="k in SENTENCE_KINDS"
              :key="k.id"
              :class="{ on: draft.classes[i] === k.id }"
              @click="draft.classes[i] = draft.classes[i] === k.id ? null : k.id"
            >{{ k.label }}</button>
          </span>
        </div>
      </section>

      <section>
        <h3>2. Rédiger les règles de gestion</h3>
        <p v-if="!ruleIdx.length" class="muted">Classe d’abord des phrases en « Règle de gestion ».</p>
        <div v-for="i in ruleIdx" :key="i" class="rule">
          <span class="txt">« {{ lot.mail.sentences[i]!.text }} »</span>
          <select v-model="draft.formulations[i]">
            <option :value="undefined" disabled>Choisir la formulation de la règle…</option>
            <option :value="RAW_FORMULATION">Reprendre la phrase du client telle quelle</option>
            <option v-for="o in options" :key="o.value" :value="o.value">{{ o.text }}</option>
          </select>
        </div>
      </section>

      <section>
        <h3>3. Chiffrer les exemples (critères d’acceptation)</h3>
        <p class="muted">Pour chaque situation, calcule le résultat que la fonction doit donner d’après la demande du client.</p>
        <div v-for="(r, i) in lot.rules" :key="r.id" class="ex">
          <span class="txt">Étant donné {{ r.exemple.label.charAt(0).toLowerCase() + r.exemple.label.slice(1) }}, alors le résultat est</span>
          <select v-if="isBool" v-model="draft.exemples[i]">
            <option value="" disabled>…</option>
            <option value="oui">accepté (oui)</option>
            <option value="non">refusé (non)</option>
          </select>
          <input v-else v-model="draft.exemples[i]" inputmode="decimal" placeholder="valeur" @keydown.stop />
        </div>
      </section>

      <div class="actions">
        <span class="muted">{{ complete ? 'Prête à publier. Une seule publication : relis-toi.' : 'Complète les 3 étapes pour publier.' }}</span>
        <button class="primary" :disabled="!complete || game.roleId !== 'ba'" @click="publish">Publier la spec</button>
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
.consigne,
.muted {
  color: #64748b;
  font-size: 0.8rem;
}
.lots {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.lots button,
.kinds button {
  border: 1px solid #c3ccd9;
  background: #fff;
  font: inherit;
  font-size: 0.76rem;
  padding: 4px 9px;
  cursor: pointer;
}
.lots button.on,
.kinds button.on {
  background: #12b5a6;
  border-color: #12b5a6;
  color: #042b27;
  font-weight: 700;
}
.sentence,
.rule,
.ex {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid #eef1f5;
}
.txt {
  flex: 1;
  font-size: 0.82rem;
}
.kinds {
  display: flex;
  gap: 4px;
  flex: none;
}
select {
  flex: 1.3;
  max-width: 520px;
  font: inherit;
  font-size: 0.78rem;
  padding: 4px;
}
.ex select {
  flex: none;
  width: 160px;
}
input {
  width: 110px;
  font: inherit;
  padding: 4px 6px;
  border: 1px solid #c3ccd9;
}
.actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 18px;
  gap: 10px;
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
.result .score {
  font-size: 1rem;
  margin: 8px 0;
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
