<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { personForRole } from '@/data/people'
import { getRole } from '@/data/roles'
import { shuffledIndexes, val, type Opt } from '@/logic/campaign'
import { useCampaignStore } from '@/stores/campaign'
import { useSettingsStore } from '@/stores/settings'

// Fenêtre de la mission : la tâche interactive en cours (dialogue, atelier client, backlog, planning, daily,
// rétro, bilan). Une seule réponse ; on voit ses points de livrable au bilan, jamais la correction.
const camp = useCampaignStore()
const settings = useSettingsStore()
const task = computed(() => camp.windowTask)
const ui = computed(() => task.value?.ui ?? null)
const c = computed(() => camp.ctx())

/** Ordre d'affichage mélangé (stable) d'une liste d'options ; on répond avec l'indice d'origine. */
const mix = (key: string, n: number) => shuffledIndexes(`${camp.mission?.id}:${key}`, n)

// État de saisie, remis à zéro à chaque tâche.
const picked = ref<number | null>(null)
const fields = ref<(number | null)[]>([])
const asked = ref<number[]>([])
const order = ref<string[]>([])
const classes = ref<(number | null)[]>([])
const num = ref<number | null>(null)
const selected = ref<string[]>([])
const checks = ref<number[]>([])
const spoke = ref<string[]>([])
const dailyChoice = ref<number | null>(null)
watch(
  task,
  (t) => {
    picked.value = null
    asked.value = []
    num.value = null
    selected.value = []
    checks.value = []
    spoke.value = []
    dailyChoice.value = null
    const u = t?.ui
    fields.value = u?.type === 'form' ? u.fields.map(() => null) : []
    order.value = u?.type === 'order' ? val(u.items, c.value).map((i) => i.id) : []
    classes.value = u?.type === 'classify' ? u.items.map(() => null) : []
  },
  { immediate: true },
)

const options = computed<Opt[]>(() => (ui.value?.type === 'choice' ? val(ui.value.options, c.value) : []))
const prompt = computed(() => (ui.value && 'prompt' in ui.value ? val(ui.value.prompt, c.value) : ''))
const items = computed(() => (ui.value?.type === 'order' || ui.value?.type === 'select' ? val(ui.value.items, c.value) : []))
const label = (id: string) => items.value.find((i) => i.id === id)?.label ?? id

function move(i: number, d: -1 | 1) {
  const o = order.value
  const j = i + d
  if (j < 0 || j >= o.length) return
  ;[o[i], o[j]] = [o[j]!, o[i]!]
}
// Glisser-déposer dans la liste à ordonner.
const dragging = ref<number | null>(null)
function drop(i: number) {
  const from = dragging.value
  dragging.value = null
  if (from === null || from === i) return
  const [x] = order.value.splice(from, 1)
  order.value.splice(i, 0, x!)
}

const total = computed(() => items.value.filter((i) => selected.value.includes(i.id)).reduce((a, i) => a + (i.points ?? 0), 0))
const reaction = computed(() => (ui.value?.type === 'select' ? (ui.value.react?.(total.value) ?? null) : null))

// Daily : le SM donne la parole à chacun ; Julie et Karim lancent un débat après le point de la QA.
const daily = computed(() => (ui.value?.type === 'daily' ? ui.value : null))
const interrupting = computed(() => !!daily.value && spoke.value.includes(daily.value.interrupt.after) && dailyChoice.value === null)
const allSpoke = computed(() => !!daily.value && daily.value.members.every((m) => spoke.value.includes(m.role)))
const nameOf = (r: string) => `${personForRole(r as never, 'a').name.split(' ')[0]} (${getRole(r as never).court})`

const ready = computed(() => {
  const u = ui.value
  if (!u) return false
  switch (u.type) {
    case 'choice':
      return picked.value !== null
    case 'form':
      return fields.value.every((f) => f !== null)
    case 'questions':
      return asked.value.length === u.pick
    case 'classify':
      return classes.value.every((x) => x !== null)
    case 'number':
      return num.value !== null && Number.isFinite(num.value)
    case 'select':
      return selected.value.length > 0
    case 'daily':
      return allSpoke.value && dailyChoice.value !== null
    default:
      return true
  }
})

function submit() {
  const t = task.value
  const u = ui.value
  if (!t || !u || !ready.value) return
  const answer =
    u.type === 'choice' ? picked.value
    : u.type === 'form' ? [...fields.value]
    : u.type === 'questions' ? [...asked.value]
    : u.type === 'order' ? [...order.value]
    : u.type === 'classify' ? [...classes.value]
    : u.type === 'number' ? num.value
    : u.type === 'select' ? items.value.map((i) => i.id).filter((id) => selected.value.includes(id))
    : u.type === 'checks' ? [...checks.value]
    : u.type === 'daily' ? { order: [...spoke.value], choice: dailyChoice.value, report: [...checks.value] }
    : undefined
  camp.submit(t.id, answer)
}

const BUTTON: Record<string, string> = {
  talk: 'D’accord', questions: 'Terminer l’atelier', order: 'Valider l’ordre', classify: 'Valider', number: 'Annoncer',
  select: 'Valider la sélection', daily: 'Clore le daily et publier le compte rendu', form: 'Créer le ticket', choice: 'Valider ma réponse',
}

function quit() {
  location.href = location.pathname
}
function replay() {
  location.href = `${location.pathname}?campagne=${camp.mission?.id}`
}
</script>

<template>
  <div v-if="camp.windowOpen && task && ui" class="ath backdrop">
    <section class="win" role="dialog" :aria-label="task.title">
      <header>
        <span class="act">Mission {{ camp.mission?.n }} · {{ camp.actTitle }}</span>
        <h2>{{ task.title }}</h2>
        <button v-if="ui.type !== 'bilan'" class="close" title="Fermer (Échap) — la tâche t’attendra" @click="camp.windowOpen = false">×</button>
      </header>

      <div v-if="!camp.placeOk" class="place">
        {{ task.where === 'meeting' ? 'Cette tâche se fait assis en salle de réunion : rejoins une salle vitrée au nord et assieds-toi.' : 'Cette tâche se fait devant ton poste : assieds-toi à ton bureau (ou ouvre ton portable).' }}
      </div>

      <template v-else>
        <!-- Dialogue -->
        <div v-if="ui.type === 'talk'" class="talk">
          <div class="who">{{ ui.speaker }}</div>
          <p v-for="(l, i) in ui.lines" :key="i">« {{ l }} »</p>
        </div>

        <!-- Une réponse parmi plusieurs -->
        <template v-else-if="ui.type === 'choice'">
          <div v-if="ui.speaker" class="who">{{ ui.speaker }}</div>
          <p class="prompt">{{ prompt }}</p>
          <label v-for="i in mix(task.id, options.length)" :key="i" class="opt" :class="{ on: picked === i }">
            <input v-model="picked" type="radio" :value="i" name="choice" /><span>{{ options[i]!.text }}</span>
          </label>
        </template>

        <!-- Formulaire -->
        <template v-else-if="ui.type === 'form'">
          <p class="prompt">{{ prompt }}</p>
          <fieldset v-for="(f, fi) in ui.fields" :key="fi">
            <legend>{{ f.label }}</legend>
            <label v-for="i in mix(`${task.id}:${fi}`, f.options.length)" :key="i" class="opt" :class="{ on: fields[fi] === i }">
              <input v-model="fields[fi]" type="radio" :value="i" :name="`f${fi}`" /><span>{{ f.options[i]!.text }}</span>
            </label>
          </fieldset>
        </template>

        <!-- Atelier : poser ses questions une par une -->
        <template v-else-if="ui.type === 'questions'">
          <div class="visio"><span class="cam">● visio</span> {{ ui.speaker }} est à l’écran de la salle.</div>
          <p class="prompt">{{ prompt }} ({{ asked.length }} / {{ ui.pick }})</p>
          <div class="transcript">
            <div v-for="i in asked" :key="i" class="qa">
              <div class="q">— {{ ui.options[i]!.text }}</div>
              <div class="a">{{ ui.speaker.split(' ')[0] }} : « {{ ui.options[i]!.reply }} »</div>
            </div>
          </div>
          <div v-if="asked.length < ui.pick" class="questions">
            <button v-for="i in mix(task.id, ui.options.length).filter((x) => !asked.includes(x))" :key="i" class="ask" @click="asked.push(i)">
              {{ ui.options[i]!.text }}
            </button>
          </div>
        </template>

        <!-- Remettre dans l'ordre -->
        <template v-else-if="ui.type === 'order'">
          <p class="prompt">{{ prompt }}</p>
          <ol class="order">
            <li v-for="(id, i) in order" :key="id" draggable="true" :class="{ drag: dragging === i }" @dragstart="dragging = i" @dragover.prevent @drop="drop(i)">
              <span class="rank">{{ i + 1 }}</span><span class="lbl">{{ label(id) }}</span>
              <button :disabled="i === 0" title="Monter" @click="move(i, -1)">↑</button>
              <button :disabled="i === order.length - 1" title="Descendre" @click="move(i, 1)">↓</button>
            </li>
          </ol>
        </template>

        <!-- Ranger dans des catégories -->
        <template v-else-if="ui.type === 'classify'">
          <p class="prompt">{{ prompt }}</p>
          <div v-for="(it, i) in ui.items" :key="it.id" class="row">
            <span class="lbl">{{ it.label }}</span>
            <span class="seg">
              <button v-for="(cl, k) in ui.classes" :key="k" :class="{ on: classes[i] === k }" @click="classes[i] = k">{{ cl }}</button>
            </span>
          </div>
        </template>

        <!-- Nombre -->
        <template v-else-if="ui.type === 'number'">
          <ul class="info"><li v-for="(l, i) in ui.info" :key="i">{{ l }}</li></ul>
          <p class="prompt">{{ prompt }}</p>
          <label class="num"><input v-model.number="num" type="number" min="0" max="100" /> {{ ui.unit }}</label>
        </template>

        <!-- Sélection du sprint -->
        <template v-else-if="ui.type === 'select'">
          <p class="prompt">{{ prompt }}</p>
          <label v-for="it in items" :key="it.id" class="opt" :class="{ on: selected.includes(it.id) }">
            <input v-model="selected" type="checkbox" :value="it.id" />
            <span class="lbl">{{ it.label }}</span><span class="pts">{{ it.points ? `${it.points} pts` : '? pts' }}</span>
          </label>
          <p class="total">Total sélectionné : <b>{{ total }} points</b></p>
          <p v-if="reaction" class="react">{{ reaction }}</p>
        </template>

        <!-- Daily -->
        <template v-else-if="daily">
          <p class="prompt">Clique sur un membre pour lui donner la parole. Chacun parle une fois.</p>
          <div class="members">
            <button v-for="m in daily.members" :key="m.role" :disabled="spoke.includes(m.role) || interrupting" :class="{ done: spoke.includes(m.role) }" @click="spoke.push(m.role)">
              {{ nameOf(m.role) }}
            </button>
          </div>
          <div class="transcript">
            <div v-for="r in spoke" :key="r" class="qa">
              <div class="q">{{ nameOf(r) }}</div>
              <div class="a">« {{ daily.members.find((m) => m.role === r)!.line }} »</div>
            </div>
          </div>
          <div v-if="interrupting" class="interrupt">
            <p>{{ daily.interrupt.text }}</p>
            <button v-for="i in mix(`${task.id}:i`, daily.interrupt.options.length)" :key="i" class="ask" @click="dailyChoice = i">{{ daily.interrupt.options[i]!.text }}</button>
          </div>
          <template v-if="allSpoke && dailyChoice !== null">
            <p class="prompt">Compte rendu : coche les lignes à retenir pour l’équipe.</p>
            <label v-for="i in mix(`${task.id}:r`, daily.report.length)" :key="i" class="opt" :class="{ on: checks.includes(i) }">
              <input v-model="checks" type="checkbox" :value="i" /><span>{{ daily.report[i]!.text }}</span>
            </label>
          </template>
        </template>

        <!-- Confirmation -->
        <p v-else-if="ui.type === 'confirm'" class="prompt">{{ prompt }}</p>

        <!-- Bilan -->
        <div v-else-if="ui.type === 'bilan'" class="bilan">
          <template v-if="camp.complete">
            <div class="stars">{{ '★'.repeat(camp.results[camp.mission!.id]?.stars ?? 0) }}<span>{{ '★'.repeat(3 - (camp.results[camp.mission!.id]?.stars ?? 0)) }}</span></div>
            <p class="score">{{ camp.score }} / 100</p>
            <div v-for="g in camp.mission!.groups" :key="g.id" class="bar">
              <span>{{ g.label }}</span><i><b :style="{ width: `${Math.round((camp.groups[g.id] ?? 0) * 100)}%` }" /></i><em>{{ Math.round((camp.groups[g.id] ?? 0) * g.points) }} / {{ g.points }}</em>
            </div>
            <div class="who">Claire Martin</div>
            <p v-for="(l, i) in camp.mission!.bilan(camp.groups, c)" :key="i" class="claire">« {{ l }} »</p>
            <div class="actions">
              <button class="primary" @click="quit">Retour à l’accueil</button>
              <button @click="replay">Rejouer la mission</button>
            </div>
          </template>
          <p v-else class="prompt">Claire va faire le bilan de la mission avec vous.</p>
        </div>

        <footer v-if="ui.type !== 'bilan' || !camp.complete">
          <span class="note">{{ ui.type === 'talk' || ui.type === 'confirm' || ui.type === 'bilan' ? '' : 'Une seule réponse : relis-toi avant de valider.' }}</span>
          <button class="primary" :disabled="!ready" @click="submit">{{ ui.type === 'confirm' ? ui.button : ui.type === 'bilan' ? 'Voir le bilan' : (BUTTON[ui.type] ?? 'Valider') }}</button>
        </footer>
      </template>
      <p class="foot">{{ settings.text('Échap ferme la fenêtre ; la tâche t’attend dans le guide de mission (F1).') }}</p>
    </section>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: grid;
  place-items: center;
  background: rgba(0, 0, 0, 0.45);
}
.win {
  width: min(760px, 92vw);
  max-height: 88vh;
  overflow: auto;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  padding: 16px 18px 12px;
  line-height: 1.5;
}
header {
  position: relative;
  margin-bottom: 10px;
}
.act {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ath-accent);
}
h2 {
  margin: 2px 0 0;
  font-family: var(--ath-font-title);
  font-size: 20px;
}
.close {
  position: absolute;
  right: 0;
  top: 0;
  background: none;
  border: 0;
  color: var(--ath-muted);
  font-size: 22px;
  cursor: pointer;
}
.who {
  font-family: var(--ath-font-title);
  font-weight: 700;
  color: var(--ath-accent);
}
.prompt {
  font-weight: 600;
  margin: 8px 0;
}
.place {
  color: var(--ath-info);
  padding: 10px 0;
}
.opt {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 8px 10px;
  border: 2px solid var(--ath-border);
  margin-bottom: 6px;
  cursor: pointer;
}
.opt.on {
  border-color: var(--ath-accent);
}
.opt input {
  margin-top: 4px;
}
.opt .lbl {
  flex: 1;
}
.pts {
  color: var(--ath-muted);
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0 0 10px;
}
legend {
  color: var(--ath-muted);
  margin-bottom: 4px;
}
.visio {
  color: var(--ath-muted);
}
.cam {
  color: var(--ath-danger);
}
.transcript {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0;
}
.qa .q {
  color: var(--ath-text);
  font-weight: 600;
}
.qa .a {
  color: var(--ath-info);
  padding-left: 12px;
}
.questions,
.interrupt {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ask {
  text-align: left;
  background: transparent;
  color: var(--ath-text);
  border: 2px solid var(--ath-border);
  padding: 8px 10px;
  font: inherit;
  cursor: pointer;
}
.ask:hover {
  border-color: var(--ath-accent);
}
.order {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.order li {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 2px solid var(--ath-border);
  padding: 6px 8px;
  cursor: grab;
}
.order li.drag {
  opacity: 0.5;
}
.rank {
  width: 22px;
  text-align: center;
  color: var(--ath-accent);
  font-weight: 700;
}
.order .lbl {
  flex: 1;
}
.order button,
.seg button,
.members button {
  background: transparent;
  color: var(--ath-text);
  border: 2px solid var(--ath-border);
  font: inherit;
  padding: 3px 9px;
  cursor: pointer;
}
.order button:disabled,
.members button:disabled {
  opacity: 0.4;
  cursor: default;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ath-border);
}
.seg {
  display: flex;
  gap: 4px;
  flex: none;
}
.seg button.on {
  background: var(--ath-accent);
  border-color: var(--ath-accent);
  color: var(--ath-ink);
}
.info {
  margin: 0;
  padding-left: 18px;
  color: var(--ath-muted);
}
.num input {
  width: 80px;
  font: inherit;
  padding: 4px 6px;
  background: transparent;
  color: var(--ath-text);
  border: 2px solid var(--ath-border);
}
.total {
  margin: 6px 0 0;
}
.react {
  color: var(--ath-warn);
}
.members {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.members button.done {
  border-color: var(--ath-ok);
  color: var(--ath-ok);
}
.interrupt {
  border-left: 3px solid var(--ath-warn);
  padding-left: 10px;
}
.talk p {
  margin: 6px 0;
}
.bilan .stars {
  font-size: 34px;
  color: var(--ath-accent);
  letter-spacing: 6px;
}
.bilan .stars span {
  color: var(--ath-border);
}
.score {
  font-family: var(--ath-font-title);
  font-size: 22px;
  margin: 0 0 10px;
}
.bar {
  display: grid;
  grid-template-columns: 170px 1fr 70px;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.bar i {
  height: 8px;
  background: var(--ath-track);
}
.bar b {
  display: block;
  height: 100%;
  background: var(--ath-accent);
}
.bar em {
  font-style: normal;
  color: var(--ath-muted);
  text-align: right;
}
.claire {
  margin: 4px 0;
}
.actions,
footer {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}
footer .note {
  flex: 1;
  color: var(--ath-dim);
  font-size: 12px;
}
.primary,
.actions button {
  background: var(--ath-accent);
  color: var(--ath-ink);
  border: 0;
  padding: 8px 14px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.actions button:not(.primary) {
  background: transparent;
  color: var(--ath-text);
  border: 2px solid var(--ath-border);
}
.primary:disabled {
  opacity: 0.4;
  cursor: default;
}
.foot {
  margin: 10px 0 0;
  font-size: 11px;
  color: var(--ath-dim);
}
</style>
