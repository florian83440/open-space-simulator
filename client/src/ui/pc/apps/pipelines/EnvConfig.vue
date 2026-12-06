<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ENV_EXAMPLE } from '@/data/envconfig'
import { createEnv, deleteEnv, PROD, removeVar, setRules, setVar, type EnvVar } from '@/logic/envconfig'
import { useEnvConfigStore } from '@/stores/envconfig'
import { usePipelinesStore, type EnvId } from '@/stores/pipelines'
import Icon from '../../../Icon.vue'

// Pipelines › Environnements : configuration de chaque environnement (variables, secrets du coffre,
// règles de déploiement), redémarrage avec contrôle de santé, et demande en cours du DevOps.

const store = useEnvConfigStore()
const ci = usePipelinesStore()

type View = 'env' | 'new' | 'infra'
const view = ref<View>('env')
const selId = ref('recette')
const env = computed(() => store.state.envs.find((e) => e.id === selId.value) ?? store.state.envs[0]!)
// Changement de demande : l'environnement choisi a pu disparaître.
watch(
  () => store.state.envs.map((e) => e.id).join(),
  () => {
    if (!store.state.envs.some((e) => e.id === selId.value)) selId.value = store.state.envs[0]!.id
  },
)

const error = ref('')
function op(label: string, fn: Parameters<typeof store.run>[1]): boolean {
  error.value = store.run(label, fn) ?? ''
  return !error.value
}

// ------------------------------------------------------------------ demande en cours
const showTicket = ref(true)
const confirmClose = ref(false)
function submit() {
  store.submit()
  confirmClose.value = false
}
function nextMission() {
  store.next()
  showTicket.value = true
  view.value = 'env'
}

// ------------------------------------------------------------------ règles
const rules = reactive({ approval: false, branch: '', replicas: 1 })
watch(
  () => [env.value.id, env.value.approval, env.value.branch, env.value.replicas],
  () => Object.assign(rules, { approval: env.value.approval, branch: env.value.branch, replicas: env.value.replicas }),
  { immediate: true },
)
const rulesChanged = computed(() => rules.approval !== env.value.approval || rules.branch !== env.value.branch || rules.replicas !== env.value.replicas)
function saveRules() {
  const e = env.value
  op(`${e.name} : approbation ${rules.approval ? 'obligatoire' : 'non'}, branche ${rules.branch}, ${rules.replicas} réplica(s)`, (s) =>
    setRules(s, e.id, { approval: rules.approval, branch: rules.branch, replicas: Number(rules.replicas) }),
  )
}

// ------------------------------------------------------------------ variables
const edit = reactive({ open: false, original: '' as string, key: '', value: '', secret: false })
function startEdit(v?: EnvVar) {
  error.value = ''
  Object.assign(edit, v ? { open: true, original: v.key, key: v.key, value: v.value, secret: v.secret } : { open: true, original: '', key: '', value: '', secret: false })
}
function saveVar() {
  const e = env.value
  const shown = edit.secret ? `secret ${edit.value}` : edit.value
  if (!op(`${e.name} : ${edit.key.trim()} = ${shown}`, (s, i) => setVar(s, i, e.id, edit.key, edit.value, edit.secret))) return
  if (edit.original && edit.original !== edit.key.trim()) store.run(`${e.name} : variable ${edit.original} supprimée`, (s) => removeVar(s, e.id, edit.original))
  edit.open = false
}
function delVar(key: string) {
  const e = env.value
  op(`${e.name} : variable ${key} supprimée`, (s) => removeVar(s, e.id, key))
}
const vaultPaths = computed(() => store.infra.vault.map((v) => v.path))
watch(
  () => edit.secret,
  (sec) => {
    if (sec && !vaultPaths.value.includes(edit.value)) edit.value = vaultPaths.value[0] ?? ''
  },
)

// ------------------------------------------------------------------ redémarrage
const lastBoot = computed(() => store.boots[env.value.id])

// ------------------------------------------------------------------ nouvel environnement
const nv = reactive({ id: '', name: '', url: 'https://', copyFrom: '' })
function create() {
  const n = { ...nv, copyFrom: nv.copyFrom || undefined }
  if (!op(`Environnement « ${n.id} » créé${n.copyFrom ? ` (copie de ${n.copyFrom})` : ''}`, (s) => createEnv(s, n))) return
  selId.value = n.id.trim()
  Object.assign(nv, { id: '', name: '', url: 'https://', copyFrom: '' })
  view.value = 'env'
}
const confirmDelete = ref(false)
function removeEnv() {
  const e = env.value
  if (op(`Environnement « ${e.id} » supprimé`, (s) => deleteEnv(s, e.id))) selId.value = store.state.envs[0]!.id
  confirmDelete.value = false
}

// ------------------------------------------------------------------ déploiements (pipelines)
const isPipelineEnv = (id: string): id is EnvId => id === 'recette' || id === 'production'
const history = computed(() => (isPipelineEnv(env.value.id) ? [...ci.deployments].filter((d) => d.env === env.value.id).reverse() : []))
const deployed = computed(() => (isPipelineEnv(env.value.id) ? ci.current(env.value.id) : null))

const KIND_LABEL = { db: 'Base de données', cache: 'Cache', mail: 'Mail', payment: 'Paiement' } as const
</script>

<template>
  <div class="envc">
    <!-- Demande en cours (DevOps) -->
    <div v-if="store.current" class="mission" :class="{ done: !!store.mine.result }">
      <div class="mhead">
        <Icon name="ticket" :size="16" />
        <b>Demande — {{ store.current.titre }}</b>
        <span class="req">{{ store.current.requester }} · urgence {{ store.current.urgency.toLowerCase() }}</span>
        <span class="sp" />
        <button class="lnk" @click="showTicket = !showTicket">{{ showTicket ? 'Masquer la demande' : 'Lire la demande' }}</button>
        <template v-if="!store.mine.result">
          <button v-if="!confirmClose" class="btn primary" @click="confirmClose = true">Clôturer la demande</button>
          <span v-else class="confirm">
            Clôture définitive, une seule fois.
            <button class="btn primary" @click="submit">Confirmer</button>
            <button class="btn" @click="confirmClose = false">Annuler</button>
          </span>
        </template>
        <template v-else>
          <span class="res">{{ store.mine.result.detail }} · +{{ store.mine.result.pts }} pts</span>
          <button class="btn primary" @click="nextMission">Demande suivante</button>
        </template>
      </div>
      <pre v-if="showTicket" class="ticket">{{ store.current.ticket }}</pre>
    </div>
    <p v-else-if="!store.canEdit" class="ro"><Icon name="info" :size="14" />Lecture seule : seul le DevOps modifie les environnements. Les secrets restent au coffre.</p>

    <!-- Choix de l'environnement -->
    <div class="bar">
      <button v-for="e in store.state.envs" :key="e.id" class="chip" :class="{ on: view === 'env' && e.id === env.id, prod: e.id === PROD }"
        :data-env="e.id" @click="selId = e.id; view = 'env'; edit.open = false">
        <i :class="store.boots[e.id] ? (store.boots[e.id]!.ok ? 'up' : 'down') : ''" />{{ e.name }}
      </button>
      <button v-if="store.canEdit" class="chip add" :class="{ on: view === 'new' }" @click="view = 'new'; error = ''"><Icon name="plus" :size="13" />Nouvel environnement</button>
      <span class="sp" />
      <button class="chip" :class="{ on: view === 'infra' }" @click="view = 'infra'"><Icon name="server" :size="13" />Ressources et coffre</button>
    </div>

    <p v-if="error" class="err" role="alert">{{ error }}</p>

    <!-- Un environnement -->
    <template v-if="view === 'env'">
      <section class="card">
        <header class="ehead">
          <h3>{{ env.name }}</h3><a>{{ env.url }}</a><code>{{ env.id }}</code>
          <span class="sp" />
          <template v-if="store.canEdit && env.id !== PROD">
            <button v-if="!confirmDelete" class="btn" @click="confirmDelete = true">Supprimer</button>
            <span v-else class="confirm">Supprimer {{ env.name }} ?
              <button class="btn danger" @click="removeEnv">Supprimer</button><button class="btn" @click="confirmDelete = false">Annuler</button>
            </span>
          </template>
        </header>

        <h4>Règles de déploiement</h4>
        <div class="rules">
          <label><input v-model="rules.approval" type="checkbox" :disabled="!store.canEdit" /> Chaque déploiement doit être approuvé</label>
          <label>Branche autorisée <input v-model="rules.branch" class="in short" :disabled="!store.canEdit" placeholder="main ou *" /></label>
          <label>Réplicas <input v-model.number="rules.replicas" class="in num" type="number" min="1" max="12" :disabled="!store.canEdit" /></label>
          <button v-if="store.canEdit" class="btn primary" :disabled="!rulesChanged" @click="saveRules">Enregistrer</button>
        </div>

        <h4>Variables <small>{{ env.vars.length }}</small></h4>
        <table class="vars">
          <thead><tr><th>Clé</th><th>Valeur</th><th>Masquée</th><th /></tr></thead>
          <tbody>
            <tr v-for="v in env.vars" :key="v.key">
              <td><code>{{ v.key }}</code></td>
              <td class="val">
                <template v-if="v.secret"><Icon name="lock" :size="12" /> coffre : <code>{{ v.value }}</code></template>
                <template v-else>{{ v.value }}</template>
              </td>
              <td>{{ v.secret ? 'oui' : 'non' }}</td>
              <td class="acts">
                <template v-if="store.canEdit">
                  <button class="small" @click="startEdit(v)">Modifier</button>
                  <button class="small" @click="delVar(v.key)">Supprimer</button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="edit.open" class="editor">
          <input v-model="edit.key" class="in" placeholder="NOM_DE_VARIABLE" spellcheck="false" />
          <select v-if="edit.secret" v-model="edit.value" class="in wide">
            <option v-for="p in vaultPaths" :key="p" :value="p">{{ p }}</option>
          </select>
          <input v-else v-model="edit.value" class="in wide" placeholder="valeur" spellcheck="false" @keydown.enter="saveVar" />
          <label class="sec"><input v-model="edit.secret" type="checkbox" /> Secret du coffre</label>
          <button class="btn primary" @click="saveVar">Enregistrer</button>
          <button class="btn" @click="edit.open = false">Annuler</button>
        </div>
        <button v-else-if="store.canEdit" class="btn add" @click="startEdit()"><Icon name="plus" :size="13" />Ajouter une variable</button>

        <h4>Redémarrage et contrôle de santé</h4>
        <div class="bootbar">
          <button class="btn" :disabled="!store.canEdit" :title="store.canEdit ? '' : 'Réservé au DevOps'" @click="store.test(env.id)">
            <Icon name="play" :size="13" />Redémarrer {{ env.name }} et tester
          </button>
          <span v-if="lastBoot" class="badge" :style="{ '--c': lastBoot.ok ? '#2f9e44' : '#e03131' }">{{ lastBoot.ok ? '● En ligne' : '✕ En échec' }} · {{ lastBoot.at }}</span>
        </div>
        <pre v-if="lastBoot" class="log"><span v-for="(l, k) in lastBoot.lines" :key="k" :class="{ bad: l.includes('✖') || /Exception|SQLSTATE|curl: \(/.test(l), good: l.includes('✔') }">{{ l }}
</span></pre>

        <template v-if="isPipelineEnv(env.id)">
          <h4>Version déployée et historique</h4>
          <div v-if="deployed" class="cur">
            <div><code>{{ deployed.hash }}</code> {{ deployed.message }}</div>
            <small>Pipeline #{{ deployed.pipelineId }} · {{ deployed.at }} · {{ deployed.by }}</small>
          </div>
          <div v-for="(d, k) in history" :key="k" class="dep">
            <span :class="d.kind">{{ d.kind === 'retour-arriere' ? 'Retour arrière' : 'Déploiement' }}</span>
            <code>{{ d.hash }}</code><span class="msg">{{ d.message }}</span><small>{{ d.at }} · {{ d.by }}</small>
            <button v-if="env.id === PROD && k > 0 && d.hash !== deployed?.hash" class="small"
              :disabled="!ci.canDeployProd" :title="ci.canDeployProd ? '' : 'Réservé au DevOps'" @click="ci.rollback(d.pipelineId)">Revenir à cette version</button>
          </div>
        </template>
        <p v-else class="dim">Pas encore relié au pipeline : les déploiements automatiques ne visent que la recette et la production.</p>
      </section>

      <section v-if="store.log.length" class="card">
        <h4>Journal des modifications</h4>
        <div v-for="(l, k) in store.log" :key="k" class="logline" :class="{ ko: !l.ok }"><small>{{ l.at }}</small>{{ l.text }}</div>
      </section>
    </template>

    <!-- Nouvel environnement -->
    <section v-else-if="view === 'new'" class="card form">
      <h3>Nouvel environnement</h3>
      <label>Identifiant <input v-model="nv.id" class="in" placeholder="minuscules, ex. formation" spellcheck="false" /></label>
      <label>Nom affiché <input v-model="nv.name" class="in" /></label>
      <label>Adresse <input v-model="nv.url" class="in wide" spellcheck="false" /></label>
      <label>Partir de
        <select v-model="nv.copyFrom" class="in">
          <option value="">Vide (aucune variable)</option>
          <option v-for="e in store.state.envs" :key="e.id" :value="e.id">Copie de {{ e.name }}</option>
        </select>
      </label>
      <p class="dim">Une copie reprend toutes les variables et les règles de déploiement de l’environnement d’origine.</p>
      <div><button class="btn primary" @click="create">Créer</button> <button class="btn" @click="view = 'env'">Annuler</button></div>
    </section>

    <!-- Ressources et coffre -->
    <template v-else>
      <section class="card">
        <h4>Ressources de l’infrastructure</h4>
        <table class="vars">
          <thead><tr><th>Type</th><th>Hôte</th><th>Usage</th><th>Détails</th></tr></thead>
          <tbody>
            <tr v-for="r in store.infra.resources" :key="r.host">
              <td>{{ KIND_LABEL[r.kind] }}</td>
              <td><code>{{ r.host }}</code></td>
              <td><b>{{ r.label }}</b><br /><small class="dim">{{ r.note }}</small></td>
              <td><small v-if="r.db">base <code>{{ r.db.name }}</code> · utilisateur <code>{{ r.db.user }}</code></small></td>
            </tr>
          </tbody>
        </table>
      </section>
      <section class="card">
        <h4>Coffre de secrets <small>valeurs jamais affichées</small></h4>
        <table class="vars">
          <thead><tr><th>Chemin</th><th>Description</th><th>État</th></tr></thead>
          <tbody>
            <tr v-for="v in store.infra.vault" :key="v.path" :class="{ off: v.revoked }">
              <td><code>{{ v.path }}</code></td><td>{{ v.description }}</td><td>{{ v.revoked ?? 'actif' }}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section class="card">
        <h4>Variables attendues par l’application <small>.env.example du dépôt</small></h4>
        <pre class="example">{{ ENV_EXAMPLE }}</pre>
      </section>
    </template>
  </div>
</template>

<style scoped>
.envc {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mission {
  border: 1px solid #f0c36d;
  background: #fff8e6;
}
.mission.done {
  border-color: #b2dfc0;
  background: #effaf2;
}
.mhead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
}
.req {
  color: #64748b;
  font-size: 0.76rem;
}
.sp {
  flex: 1;
}
.ticket {
  margin: 0;
  padding: 8px 12px 12px;
  white-space: pre-wrap;
  font: inherit;
  line-height: 1.5;
  border-top: 1px dashed #f0c36d;
}
.res {
  font-weight: 700;
  color: #2f9e44;
}
.confirm {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
}
.ro {
  display: flex;
  gap: 6px;
  align-items: center;
  color: #44506a;
  background: #f1f5f9;
  padding: 6px 10px;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid #c3ccd9;
  background: #fff;
  padding: 5px 10px;
  font: inherit;
  cursor: pointer;
}
.chip.on {
  border-color: #1f6feb;
  box-shadow: inset 0 -2px 0 #1f6feb;
  font-weight: 700;
}
.chip.prod {
  color: #b42318;
}
.chip i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #adb5bd;
}
.chip i.up {
  background: #2f9e44;
}
.chip i.down {
  background: #e03131;
}
.chip.add {
  border-style: dashed;
}
.err {
  color: #b42318;
  background: #fdecea;
  padding: 6px 10px;
}
.card {
  border: 1px solid #e3e8ef;
  padding: 12px 14px;
}
.ehead {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 4px;
}
.ehead h3 {
  font-size: 1rem;
}
.ehead a {
  color: #1f6feb;
  font-size: 0.78rem;
}
h4 {
  font-size: 0.72rem;
  text-transform: uppercase;
  color: #64748b;
  margin: 14px 0 6px;
}
h4 small {
  text-transform: none;
  font-weight: 400;
  margin-left: 6px;
}
.rules {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
}
.rules label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.in {
  border: 1px solid #c3ccd9;
  padding: 4px 6px;
  font: inherit;
  font-family: Consolas, monospace;
  font-size: 0.8rem;
}
.in.short {
  width: 90px;
}
.in.num {
  width: 60px;
}
.in.wide {
  flex: 1;
  min-width: 260px;
}
.vars {
  width: 100%;
  border-collapse: collapse;
}
.vars th {
  text-align: left;
  font-size: 0.7rem;
  color: #64748b;
  padding: 4px 6px;
  border-bottom: 1px solid #e3e8ef;
}
.vars td {
  padding: 5px 6px;
  border-bottom: 1px solid #eef1f5;
  vertical-align: top;
}
.vars code {
  white-space: nowrap;
}
.vars tr.off {
  color: #868e96;
  text-decoration: line-through;
}
.val {
  font-family: Consolas, monospace;
  font-size: 0.78rem;
  word-break: break-all;
}
.acts {
  white-space: nowrap;
  text-align: right;
}
.editor {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
  padding: 8px;
  background: #f6f8fb;
}
.sec {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid #c3ccd9;
  background: #fff;
  padding: 5px 10px;
  font: inherit;
  cursor: pointer;
}
.btn.primary {
  background: #1f6feb;
  border-color: #1f6feb;
  color: #fff;
  font-weight: 600;
}
.btn.danger {
  background: #e03131;
  border-color: #e03131;
  color: #fff;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.add {
  margin-top: 8px;
}
.lnk {
  border: none;
  background: none;
  color: #1f6feb;
  cursor: pointer;
  font: inherit;
}
.small {
  border: 1px solid #c3ccd9;
  background: #fff;
  font: inherit;
  font-size: 0.72rem;
  padding: 2px 8px;
  cursor: pointer;
}
.small:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.bootbar {
  display: flex;
  gap: 10px;
  align-items: center;
}
.badge {
  display: inline-block;
  border: 1px solid var(--c);
  color: var(--c);
  padding: 1px 8px;
  font-size: 0.74rem;
  font-weight: 700;
}
.log,
.example {
  margin-top: 8px;
  background: #0e1116;
  color: #c9d1d9;
  font-family: Consolas, monospace;
  font-size: 0.76rem;
  line-height: 1.5;
  padding: 10px 12px;
  max-height: 260px;
  overflow: auto;
  white-space: pre-wrap;
}
.log .bad {
  color: #ff7b72;
}
.log .good {
  color: #7ee787;
}
code {
  font-family: Consolas, monospace;
  font-size: 0.78rem;
  background: #f1f3f5;
  padding: 0 4px;
}
.log code,
.example code {
  background: none;
}
.cur {
  background: #f6f8fb;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 8px;
}
.cur small,
.dim {
  color: #64748b;
}
.dep {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid #eef1f5;
  font-size: 0.78rem;
}
.dep .msg {
  flex: 1;
  min-width: 120px;
}
.dep small {
  color: #64748b;
  width: 100%;
}
.deploiement {
  color: #2f9e44;
  font-weight: 700;
}
.retour-arriere {
  color: #e8590c;
  font-weight: 700;
}
.logline {
  font-size: 0.78rem;
  padding: 3px 0;
  border-bottom: 1px solid #f1f3f5;
}
.logline small {
  color: #64748b;
  margin-right: 8px;
}
.logline.ko {
  color: #b42318;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 560px;
}
.form label {
  display: flex;
  align-items: center;
  gap: 10px;
}
.form label .in {
  flex: 1;
}
</style>
