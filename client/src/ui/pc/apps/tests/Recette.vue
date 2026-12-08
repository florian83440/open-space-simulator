<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { personForRole } from '@/data/people'
import { parseValue, POINTS, signature, testFile, testFileSource, type ParamType } from '@/logic/project'
import { warmUpPhp } from '@/php/runner'
import { useCodeStore } from '@/stores/code'
import { useGameStore } from '@/stores/game'
import { MIN_CASES, useProjectStore } from '@/stores/project'

const project = useProjectStore()
const code = useCodeStore()
const game = useGameStore()
onMounted(warmUpPhp)

const lots = computed(() => project.myLots.filter((l) => project.canTest(l.id)))
const lotId = ref<string | null>(lots.value[0]?.id ?? null)
watch(lots, (l) => {
  if (!l.some((x) => x.id === lotId.value)) lotId.value = l[0]?.id ?? null
})
watch(lotId, (id) => id && project.suite(id), { immediate: true })
const lot = computed(() => (lotId.value ? project.byId(lotId.value) : null))
const cases = computed(() => (lotId.value ? (project.suites[lotId.value] ?? []) : []))
const spec = computed(() => (lotId.value ? project.specs[lotId.value] : undefined))
const run = computed(() => (lotId.value ? project.qaRuns[lotId.value] : undefined))
const busy = computed(() => !!(lotId.value && project.qaBusy[lotId.value]))
const validation = computed(() => (lotId.value ? project.validations[lotId.value] : undefined))
const stage = computed(() => (lotId.value ? project.stages[lotId.value]! : 'attente'))
const isQa = computed(() => game.roleId === 'qa')

const HINT: Record<ParamType, string> = {
  float: 'nombre (ex. 49,99)',
  int: 'entier (ex. 3)',
  string: 'texte (espaces compris)',
  bool: 'oui / non',
  lignes: 'prix HT x quantité ; … (ex. 10x2; 5x1)',
}
const invalid = (type: ParamType, raw: string) => raw.trim() !== '' && !parseValue(type, raw).ok
const resultOf = (id: string) => run.value?.result.cases.find((c) => c.id === id)
const failing = computed(() => run.value?.result.cases.filter((c) => !c.ok).length ?? 0)
const stale = computed(() => !!run.value && run.value.hash !== code.log[0]?.hash)
const preview = computed(() => (lot.value ? testFileSource(lot.value, cases.value, personForRole('qa', game.teamId).name) : ''))
const showPhp = ref(false)
const msg = ref('')

async function exec() {
  if (!lotId.value) return
  msg.value = ''
  await project.runQa(lotId.value)
}
async function publish() {
  if (!lotId.value) return
  const hash = await project.publishTests(lotId.value)
  msg.value = hash ? `Recette versionnée (commit ${hash}) : le pipeline va la jouer.` : 'Aucun cas valide à publier.'
}
async function validate() {
  if (!lotId.value) return
  const v = await project.validate(lotId.value)
  msg.value = v ? `Recette validée.` : 'Validation impossible.'
}
async function bug() {
  if (!lotId.value) return
  const key = await project.reportBug(lotId.value)
  msg.value = key ? `Anomalie ${key} créée dans Jira et assignée au Dev.` : ''
}

/** Pourquoi le bouton « Valider » est grisé (la forme, pas le fond). */
const blocker = computed(() => {
  const id = lotId.value
  if (!id || !lot.value) return ''
  if (!['pret', 'incident'].includes(stage.value)) return stage.value === 'spec' ? 'La story n’est pas encore dans le sprint.' : ''
  if (project.phpCases(id).length < MIN_CASES) return `Il faut au moins ${MIN_CASES} cas valides.`
  if (project.testsDirty(id)) return 'Publie d’abord ta recette dans le dépôt.'
  if (!run.value || stale.value) return 'Exécute la recette sur le dernier commit.'
  if (failing.value) return 'Des cas échouent : déclare l’anomalie au Dev, ou vérifie tes cas avec la spec.'
  if (!project.canValidate(id)) return 'Le Dev n’a pas encore commité de code pour ce lot.'
  return ''
})
</script>

<template>
  <div class="rc">
    <aside class="list">
      <div class="lh">Lots à recetter</div>
      <div v-if="!lots.length" class="none">Aucune spec publiée pour l’instant.</div>
      <div v-for="l in lots" :key="l.id" class="lot" :class="{ on: l.id === lotId }" @click="lotId = l.id">
        <b>{{ l.key }}</b> {{ l.titre }}
        <small>{{ project.stageInfo(project.stages[l.id]!).label }}{{ project.published[l.id]?.length ? ` · ${project.published[l.id]!.length} cas publiés` : '' }}</small>
      </div>
    </aside>

    <section v-if="lot" class="detail">
      <h2>{{ lot.key }} — {{ lot.titre }}</h2>
      <div class="contract">
        Fonction testée : <code>{{ signature(lot) }}</code> dans <code>{{ lot.code.file }}</code> · recette : <code>{{ testFile(lot) }}</code>
      </div>

      <details v-if="spec" class="spec">
        <summary>Rappel de la spec (Confluence)</summary>
        <ol><li v-for="(r, i) in spec.regles" :key="i">{{ r.text }}</li></ol>
        <ul><li v-for="(e, i) in spec.exemples" :key="i">{{ e.label }} → {{ e.valeur }}</li></ul>
      </details>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th v-for="p in lot.code.params" :key="p.name">{{ p.label }}<small>{{ HINT[p.type] }}</small></th>
            <th>Résultat attendu<small>{{ HINT[lot.code.returns] }}</small></th>
            <th>Obtenu</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(c, i) in cases" :key="c.id" :class="{ ok: resultOf(c.id)?.ok, ko: resultOf(c.id) && !resultOf(c.id)!.ok }">
            <td class="n">{{ i + 1 }}</td>
            <td v-for="(p, k) in lot.code.params" :key="p.name">
              <input v-model="c.args[k]" :class="{ bad: invalid(p.type, c.args[k] ?? '') }" :disabled="!isQa" @keydown.stop />
            </td>
            <td><input v-model="c.expected" :class="{ bad: invalid(lot.code.returns, c.expected) }" :disabled="!isQa" @keydown.stop /></td>
            <td class="got">
              <template v-if="resultOf(c.id)">{{ resultOf(c.id)!.ok ? '✓' : resultOf(c.id)!.error ?? resultOf(c.id)!.got }}</template>
            </td>
            <td><button v-if="isQa" class="x" title="Supprimer" @click="project.removeCase(lot.id, c.id)">×</button></td>
          </tr>
        </tbody>
      </table>
      <button v-if="isQa" class="ghost" @click="project.addCase(lot.id)">+ Ajouter un cas</button>

      <div v-if="run" class="run" :class="{ stale }">
        Dernière exécution : commit {{ run.hash }} ({{ run.at }}) — {{ run.result.cases.length - failing }} / {{ run.result.cases.length }} cas OK
        <span v-if="run.result.load"> · erreur au chargement du code : {{ run.result.load }}</span>
        <span v-if="stale"> · du nouveau code a été commité depuis</span>
      </div>

      <div v-if="validation" class="valid">
        Recette validée sur le commit {{ validation.hash }} — qualité de la recette :
        <b>{{ Math.round(validation.score * 100) }} %</b> (+{{ Math.round(POINTS.recette * validation.score) }} pts à la 1ʳᵉ validation)
      </div>

      <div class="actions">
        <button :disabled="!isQa || !project.testsDirty(lot.id)" @click="publish">Publier dans le dépôt</button>
        <button :disabled="busy" @click="exec">{{ busy ? 'Exécution…' : 'Exécuter sur main' }}</button>
        <button :disabled="!isQa || !failing || !!project.bugs[lot.id] || stale" @click="bug">Déclarer une anomalie</button>
        <button class="primary" :disabled="!isQa || busy || !project.canValidate(lot.id)" @click="validate">Valider la recette</button>
      </div>
      <p v-if="msg" class="msg">{{ msg }}</p>
      <p v-else-if="blocker && isQa" class="muted">{{ blocker }}</p>
      <p v-if="project.bugs[lot.id]" class="muted">Anomalie ouverte : {{ project.bugs[lot.id] }} (assignée au Dev).</p>

      <button class="link" @click="showPhp = !showPhp">{{ showPhp ? 'Masquer' : 'Voir' }} le PHP généré</button>
      <pre v-if="showPhp" class="php">{{ preview }}</pre>
    </section>
  </div>
</template>

<style scoped>
.rc {
  flex: 1;
  display: flex;
  min-height: 0;
}
.list {
  width: 240px;
  flex: none;
  border-right: 1px solid #e9ecef;
  background: #fff;
  overflow: auto;
}
.lh {
  padding: 10px 12px;
  font-weight: 700;
  font-size: 0.72rem;
  text-transform: uppercase;
  color: #868e96;
}
.none {
  padding: 0 12px;
  color: #868e96;
}
.lot {
  padding: 8px 12px;
  border-bottom: 1px solid #f1f3f5;
  cursor: pointer;
}
.lot.on {
  background: #f3f0ff;
  border-left: 3px solid #7048e8;
}
.lot small {
  display: block;
  color: #868e96;
}
.detail {
  flex: 1;
  overflow: auto;
  padding: 14px 18px;
}
h2 {
  margin: 0 0 6px;
  font-size: 1rem;
}
.contract {
  color: #495057;
  margin-bottom: 8px;
}
code {
  background: #f1f3f5;
  padding: 1px 4px;
  font-size: 0.76rem;
}
.spec {
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  padding: 6px 10px;
  margin-bottom: 10px;
}
.spec summary {
  cursor: pointer;
  font-weight: 600;
}
table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
}
th,
td {
  border: 1px solid #e9ecef;
  padding: 4px 6px;
  text-align: left;
  vertical-align: middle;
}
th small {
  display: block;
  font-weight: 400;
  color: #868e96;
  font-size: 0.68rem;
}
td input {
  width: 100%;
  box-sizing: border-box;
  font: inherit;
  padding: 3px 5px;
  border: 1px solid #dee2e6;
}
td input.bad {
  border-color: #e03131;
  background: #fff5f5;
}
tr.ok .got {
  color: #2f9e44;
  font-weight: 700;
}
tr.ko .got {
  color: #e03131;
  font-family: Consolas, monospace;
  font-size: 0.72rem;
}
.n {
  width: 24px;
  color: #868e96;
}
.got {
  max-width: 240px;
  word-break: break-word;
}
.x {
  border: none;
  background: none;
  color: #868e96;
  cursor: pointer;
  font-size: 1rem;
}
.ghost {
  margin-top: 6px;
  border: 1px dashed #adb5bd;
  background: #fff;
  padding: 4px 10px;
  cursor: pointer;
  font: inherit;
}
.run {
  margin-top: 10px;
  color: #495057;
}
.run.stale {
  color: #e8590c;
}
.valid {
  margin-top: 8px;
  background: #ebfbee;
  border: 1px solid #b2f2bb;
  padding: 6px 10px;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.actions button {
  font: inherit;
  padding: 6px 12px;
  border: 1px solid #ced4da;
  background: #fff;
  cursor: pointer;
}
.actions button.primary {
  background: #7048e8;
  border-color: #7048e8;
  color: #fff;
  font-weight: 700;
}
.actions button:disabled {
  opacity: 0.45;
  cursor: default;
}
.msg {
  color: #5f3dc4;
}
.muted {
  color: #868e96;
}
.link {
  border: none;
  background: none;
  color: #5f3dc4;
  text-decoration: underline;
  cursor: pointer;
  font: inherit;
  padding: 0;
  margin-top: 8px;
}
.php {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 10px;
  font-size: 0.72rem;
  overflow: auto;
}
</style>
