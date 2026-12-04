<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { personForRole } from '@/data/people'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { CATEGORIES, TICKET_GROUPS, TICKET_STATUSES, URGENCIES, groupLabel, groupOfRole, ticketStatus, useGlpiStore, type TicketGroup, type TicketStatus, type TicketType } from '@/stores/glpi'
import RequestReply from '../common/RequestReply.vue'
import ParcView from './ParcView.vue'
import { useFieldworkStore } from '@/stores/fieldwork'
import Icon from '../../../Icon.vue'
import { stamp } from '../common/format'
import IncidentTicket from '@/ui/incident/IncidentTicket.vue'
import { useIncidentStore } from '@/stores/incident'

const glpi = useGlpiStore()
const game = useGameStore()
const clock = useClockStore()
const me = computed(() => personForRole(game.roleId))
const now = () => stamp(clock.minutes)

const fieldwork = useFieldworkStore()
/** Ce ticket est l'intervention physique en cours du support. */
const isField = computed(() => !!ticket.value && fieldwork.ticketId === ticket.value.id && myGroup.value === 'support')
const confirmSolve = ref(false)
function solveField() {
  if (!confirmSolve.value) return void (confirmSolve.value = true)
  confirmSolve.value = false
  fieldwork.solve()
}

const incident = useIncidentStore()
/** Incident réseau : ticket partagé, visible du support, de l'Admin et de la sécurité. */
const seesIncident = computed(() => ['support', 'admin', 'cyber'].includes(game.roleId))

type View = 'list' | 'ticket' | 'create' | 'parc' | 'incident'
const view = ref<View>('list')
const openId = ref<number | null>(null)
/** Groupe technique du joueur (support N1/N2, systèmes N3, sécurité) : sa file par défaut. */
const myGroup = computed(() => groupOfRole(game.roleId))
const filter = ref<'group' | 'open' | 'mine' | 'all'>(groupOfRole(game.roleId) ? 'group' : 'open')
const query = ref('')

const OPEN: TicketStatus[] = ['new', 'assigned', 'planned', 'waiting']
const list = computed(() =>
  glpi.tickets.filter((t) => {
    if ((filter.value === 'open' || filter.value === 'group') && !OPEN.includes(t.status)) return false
    if (filter.value === 'group' && t.group !== myGroup.value) return false
    if (filter.value === 'mine' && t.assignee !== me.value.name) return false
    const q = query.value.trim().toLowerCase()
    return !q || `${t.id} ${t.title}`.toLowerCase().includes(q)
  }),
)
const counts = computed(() => ({
  new: glpi.tickets.filter((t) => t.status === 'new').length,
  open: glpi.tickets.filter((t) => OPEN.includes(t.status)).length,
  mine: glpi.tickets.filter((t) => t.assignee === me.value.name && OPEN.includes(t.status)).length,
  group: glpi.tickets.filter((t) => t.group === myGroup.value && OPEN.includes(t.status)).length,
}))

const ticket = computed(() => (openId.value === null ? undefined : glpi.find(openId.value)))
const followup = ref('')

function open(id: number) {
  openId.value = id
  followup.value = ''
  view.value = 'ticket'
}
/** Le support transmet au niveau 3 (ou à la sécurité) avec son diagnostic en suivi. */
const escalateTo = ref<TicketGroup>('admin')
function escalate() {
  if (!ticket.value) return
  glpi.escalate(ticket.value.id, escalateTo.value, me.value.name, followup.value.trim(), now())
  followup.value = ''
}
function addFollowup() {
  if (!ticket.value) return
  glpi.addFollowup(ticket.value.id, me.value.name, followup.value, now())
  followup.value = ''
}

const form = reactive({
  type: 'Incident' as TicketType,
  title: '',
  description: '',
  urgency: 'Moyenne' as (typeof URGENCIES)[number],
  category: 'Matériel' as (typeof CATEGORIES)[number],
  group: 'support' as TicketGroup,
})
function submit() {
  if (!form.title.trim()) return
  const t = glpi.create({ ...form, title: form.title.trim(), requester: me.value.name }, now())
  Object.assign(form, { title: '', description: '' })
  open(t.id)
}

const urgencyColor = (u: string) =>
  ({ 'Très basse': '#adb5bd', Basse: '#74c0fc', Moyenne: '#fab005', Haute: '#fd7e14', 'Très haute': '#e03131' })[u] ?? '#adb5bd'
</script>

<template>
  <div class="glpi">
    <aside class="menu">
      <div class="brand">GLPI</div>
      <div class="entity">TechCorp &gt; Siège</div>
      <button><Icon name="home" :size="16" />Accueil</button>
      <button :class="{ on: view === 'parc' }" @click="view = 'parc'"><Icon name="monitor" :size="16" />Parc</button>
      <button :class="{ on: view !== 'parc' }" @click="view = 'list'"><Icon name="ticket" :size="16" />Assistance</button>
      <div class="sub">
        <button :class="{ on: view === 'list' || view === 'ticket' }" @click="view = 'list'">Tickets</button>
        <button :class="{ on: view === 'create' }" @click="view = 'create'">Créer un ticket</button>
        <button v-if="seesIncident" :class="{ on: view === 'incident' }" @click="view = 'incident'">Incidents réseau</button>
      </div>
      <button disabled><Icon name="book" :size="16" />Base de connaissances</button>
      <button disabled><Icon name="settings" :size="16" />Administration</button>
    </aside>

    <div class="main">
      <header>
        <span class="crumbs">{{ view === 'parc' ? 'Accueil / Parc / Matériel' : `Accueil / Assistance / ${view === 'create' ? 'Créer un ticket' : 'Tickets'}` }}</span>
        <span class="spacer" />
        <span class="user"><Icon name="users" :size="14" />{{ me.name }}</span>
      </header>

      <!-- Liste -->
      <section v-if="view === 'incident'" class="page">
        <IncidentTicket />
      </section>

      <section v-else-if="view === 'list'" class="page">
        <div v-if="seesIncident && incident.current" class="incbar" @click="view = 'incident'">
          <Icon name="alert" :size="16" />
          <b>Incident majeur {{ incident.current.id }}</b> — {{ incident.current.title }}
          <span class="spacer" />
          <span>{{ incident.current.diagnosis ? 'Escaladé N3' : 'Nouveau' }} · ouvrir</span>
        </div>
        <div class="tiles">
          <div class="tile" style="--c: #49bf4d"><b>{{ counts.new }}</b>Nouveaux</div>
          <div class="tile" style="--c: #2f9e44"><b>{{ counts.open }}</b>En cours</div>
          <div class="tile" style="--c: #1c7ed6"><b>{{ counts.mine }}</b>Mes tickets à traiter</div>
          <div v-if="myGroup" class="tile" style="--c: #7048e8"><b>{{ counts.group }}</b>File {{ groupLabel(myGroup) }}</div>
        </div>
        <div class="toolbar">
          <select v-model="filter">
            <option v-if="myGroup" value="group">File de mon groupe — {{ groupLabel(myGroup) }}</option>
            <option value="open">Tickets non résolus</option>
            <option value="mine">Mes tickets</option>
            <option value="all">Tous les tickets</option>
          </select>
          <input v-model="query" placeholder="Rechercher (n°, titre)" />
          <span class="spacer" />
          <button class="primary" @click="view = 'create'"><Icon name="plus" :size="14" />Ajouter</button>
        </div>
        <table>
          <thead>
            <tr><th>ID</th><th>Titre</th><th>Statut</th><th>Dernière modification</th><th>Demandeur</th><th>Groupe</th><th>Attribué à</th><th>Catégorie</th><th>Urgence</th></tr>
          </thead>
          <tbody>
            <tr v-for="t in list" :key="t.id" @click="open(t.id)">
              <td class="id">{{ t.id }}</td>
              <td class="title"><span class="ttype">{{ t.type }}</span>{{ t.title }}</td>
              <td><span class="dot" :style="{ background: ticketStatus(t.status).color }" />{{ ticketStatus(t.status).label }}</td>
              <td>{{ t.updatedAt }}</td>
              <td>{{ t.requester }}</td>
              <td>{{ groupLabel(t.group) }}</td>
              <td>{{ t.assignee ?? '—' }}</td>
              <td>{{ t.category }}</td>
              <td><span class="urg" :style="{ background: urgencyColor(t.urgency) }">{{ t.urgency }}</span></td>
            </tr>
            <tr v-if="!list.length"><td colspan="9" class="none">Aucun élément trouvé.</td></tr>
          </tbody>
        </table>
      </section>

      <!-- Ticket -->
      <section v-else-if="view === 'ticket' && ticket" class="page ticket">
        <div class="tl">
          <h2><span class="dot" :style="{ background: ticketStatus(ticket.status).color }" />{{ ticket.title }} <small>(n° {{ ticket.id }})</small></h2>
          <div class="item req">
            <div class="who">{{ ticket.requester }} <small>{{ ticket.openedAt }}</small></div>
            <div class="txt">{{ ticket.description }}</div>
          </div>
          <div v-for="(f, k) in ticket.followups" :key="k" class="item fu">
            <div class="who">{{ f.author }} <small>{{ f.at }}</small></div>
            <div class="txt">{{ f.text }}</div>
          </div>
          <RequestReply v-if="ticket.requestKey && ticket.group === myGroup" :key="ticket.requestKey" :request-key="ticket.requestKey" ticket />
          <div v-if="isField" class="field">
            <template v-if="fieldwork.active">
              <b>Intervention sur place</b>
              <span v-if="fieldwork.current?.printer">À faire au coin impression, sur l’imprimante {{ fieldwork.current.printer }} (vise-la et G). Avant de clôturer : fiche du parc à jour et suivi écrit.</span>
              <span v-else>À faire au poste de {{ ticket.requester }} (G sur la personne), avec le matériel du stock informatique. Avant de clôturer : fiches du parc à jour et suivi écrit.</span>
              <span v-if="confirmSolve" class="warn">Une seule clôture possible : tout est fait et vérifié ?</span>
              <div class="row">
                <button v-if="confirmSolve" class="ghost" @click="confirmSolve = false">Pas encore</button>
                <button class="primary" @click="solveField">{{ confirmSolve ? 'Oui, résoudre' : 'Résoudre le ticket' }}</button>
              </div>
            </template>
            <template v-else-if="fieldwork.result && fieldwork.ticketId === ticket.id">
              <b>Intervention clôturée</b>
              <span>{{ fieldwork.result.detail }} — +{{ fieldwork.result.pts }} pts</span>
            </template>
          </div>
          <div class="answer">
            <textarea v-model="followup" placeholder="Ajouter un suivi (diagnostic, actions faites…)" />
            <button class="primary" :disabled="!followup.trim()" @click="addFollowup">Ajouter un suivi</button>
            <div v-if="myGroup === 'support' && ticket.group === 'support'" class="escalate">
              <select v-model="escalateTo">
                <option value="admin">Systèmes &amp; réseau (N3)</option>
                <option value="securite">Sécurité</option>
              </select>
              <button :disabled="!followup.trim()" title="Écris d’abord ton diagnostic dans le suivi" @click="escalate">Escalader avec ce suivi</button>
            </div>
          </div>
        </div>
        <aside class="props">
          <div class="ph">Ticket</div>
          <label>Type</label><span>{{ ticket.type }}</span>
          <label>Ouverture</label><span>{{ ticket.openedAt }}</span>
          <label>Catégorie</label><span>{{ ticket.category }}</span>
          <label>Groupe</label><span>{{ groupLabel(ticket.group) }}</span>
          <label>Statut</label>
          <select :value="ticket.status" @change="glpi.setStatus(ticket.id, ($event.target as HTMLSelectElement).value as TicketStatus, now())">
            <option v-for="s in TICKET_STATUSES" :key="s.id" :value="s.id">{{ s.label }}</option>
          </select>
          <label>Urgence</label><span><span class="urg" :style="{ background: urgencyColor(ticket.urgency) }">{{ ticket.urgency }}</span></span>
          <div class="ph">Acteurs</div>
          <label>Demandeur</label><span>{{ ticket.requester }}</span>
          <label>Attribué à</label>
          <span>
            {{ ticket.assignee ?? '—' }}
            <button v-if="ticket.assignee !== me.name" class="link" @click="glpi.assign(ticket.id, me.name, now())">M'attribuer</button>
          </span>
          <button class="back" @click="view = 'list'">← Retour à la liste</button>
        </aside>
      </section>

      <ParcView v-else-if="view === 'parc'" />

      <!-- Création -->
      <section v-else-if="view === 'create'" class="page">
        <form class="create" @submit.prevent="submit">
          <div class="ph">Nouveau ticket</div>
          <label>Type</label>
          <select v-model="form.type"><option>Incident</option><option>Demande</option></select>
          <label>Catégorie</label>
          <select v-model="form.category"><option v-for="c in CATEGORIES" :key="c">{{ c }}</option></select>
          <label>Groupe</label>
          <select v-model="form.group"><option v-for="g in TICKET_GROUPS" :key="g.id" :value="g.id">{{ g.label }}</option></select>
          <label>Urgence</label>
          <select v-model="form.urgency"><option v-for="u in URGENCIES" :key="u">{{ u }}</option></select>
          <label>Titre <em>*</em></label>
          <input v-model="form.title" />
          <label>Description</label>
          <textarea v-model="form.description" />
          <span />
          <button class="primary" type="submit" :disabled="!form.title.trim()"><Icon name="plus" :size="14" />Ajouter</button>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.glpi {
  height: 100%;
  display: flex;
  font-family: Inter, 'Segoe UI', system-ui, sans-serif;
  font-size: 0.8rem;
  color: #1f2937;
  background: #f5f7fb;
}
.menu {
  width: 210px;
  flex: none;
  background: #2f3f64;
  color: #dbe2f0;
  display: flex;
  flex-direction: column;
  padding: 10px 8px;
  gap: 2px;
}
.brand {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: 1px;
  color: #fec95c;
  padding: 4px 10px 2px;
}
.entity {
  font-size: 0.7rem;
  opacity: 0.7;
  padding: 0 10px 12px;
}
.menu button {
  display: flex;
  align-items: center;
  gap: 10px;
  background: none;
  border: none;
  color: inherit;
  font: inherit;
  padding: 8px 10px;
  border-radius: 4px;
  cursor: pointer;
  text-align: left;
}
.menu button:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.08);
}
.menu button.on {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-weight: 600;
}
.menu button:disabled {
  opacity: 0.5;
  cursor: default;
}
.sub {
  padding-left: 26px;
  display: flex;
  flex-direction: column;
}
.sub button {
  padding: 5px 10px;
}
.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
header {
  height: 44px;
  background: #fff;
  border-bottom: 1px solid #e3e7ef;
  display: flex;
  align-items: center;
  padding: 0 16px;
  flex: none;
}
.crumbs {
  color: #5b6577;
}
.spacer {
  flex: 1;
}
.user {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #2f3f64;
  font-weight: 600;
}
.page {
  flex: 1;
  overflow: auto;
  padding: 16px;
}
.incbar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #c92a2a;
  color: #fff;
  padding: 8px 12px;
  margin-bottom: 10px;
  cursor: pointer;
}
.incbar .spacer {
  flex: 1;
}
.tiles {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}
.tile {
  flex: 1;
  background: #fff;
  border: 1px solid #e3e7ef;
  border-left: 4px solid var(--c);
  border-radius: 4px;
  padding: 10px 14px;
  color: #5b6577;
}
.tile b {
  display: block;
  font-size: 1.5rem;
  color: var(--c);
}
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
  align-items: center;
}
select,
input,
textarea {
  font: inherit;
  border: 1px solid #ccd3df;
  border-radius: 4px;
  padding: 6px 8px;
  background: #fff;
}
.toolbar input {
  width: 220px;
}
.primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #2f3f64;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 7px 14px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.45;
  cursor: default;
}
table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
  border: 1px solid #e3e7ef;
}
th {
  text-align: left;
  background: #eef1f6;
  font-weight: 600;
  padding: 8px;
  color: #3a4558;
}
td {
  padding: 8px;
  border-top: 1px solid #eef1f6;
}
tbody tr {
  cursor: pointer;
}
tbody tr:hover {
  background: #f3f6fb;
}
.id {
  color: #5b6577;
}
.title {
  font-weight: 600;
  color: #2f3f64;
}
.ttype {
  font-weight: 400;
  font-size: 0.68rem;
  color: #5b6577;
  border: 1px solid #ccd3df;
  border-radius: 3px;
  padding: 0 4px;
  margin-right: 6px;
}
.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: -1px;
}
.urg {
  color: #fff;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 0.7rem;
  font-weight: 600;
}
.none {
  text-align: center;
  color: #5b6577;
  padding: 18px;
}
.ticket {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.tl {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
h2 {
  font-size: 1.1rem;
  display: flex;
  align-items: center;
}
h2 small {
  font-weight: 400;
  color: #5b6577;
  margin-left: 6px;
}
.item {
  background: #fff;
  border: 1px solid #e3e7ef;
  border-radius: 4px;
  padding: 10px 12px;
  border-left: 4px solid #adb5bd;
}
.item.fu {
  border-left-color: #4dabf7;
  margin-left: 30px;
}
.who {
  font-weight: 600;
  margin-bottom: 4px;
}
.who small {
  font-weight: 400;
  color: #5b6577;
  margin-left: 6px;
}
.txt {
  white-space: pre-wrap;
  line-height: 1.45;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: #e7f5ff;
  border: 1px solid #a5d8ff;
  border-radius: 4px;
  padding: 10px 12px;
}
.field .row {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
.field .warn {
  color: #e8590c;
  font-weight: 600;
}
.field .ghost {
  background: #fff;
  border: 1px solid #ccd3df;
  border-radius: 4px;
  padding: 6px 12px;
  cursor: pointer;
}
.answer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
  margin-left: 30px;
}
.answer textarea {
  width: 100%;
  min-height: 70px;
  resize: vertical;
}
.props,
.create {
  background: #fff;
  border: 1px solid #e3e7ef;
  border-radius: 4px;
  padding: 12px;
  display: grid;
  grid-template-columns: 100px 1fr;
  gap: 8px;
  align-items: center;
}
.props {
  width: 300px;
  flex: none;
}
.create {
  max-width: 640px;
  grid-template-columns: 120px 1fr;
}
.create textarea {
  min-height: 120px;
  resize: vertical;
}
.create .primary {
  justify-self: start;
}
.ph {
  grid-column: 1 / -1;
  font-weight: 700;
  background: #eef1f6;
  margin: 0 -12px;
  padding: 6px 12px;
}
label {
  color: #5b6577;
}
em {
  color: #e03131;
}
.link {
  border: none;
  background: none;
  color: #1c7ed6;
  font: inherit;
  cursor: pointer;
  text-decoration: underline;
  margin-left: 4px;
}
.back {
  grid-column: 1 / -1;
  border: 1px solid #ccd3df;
  background: #fff;
  border-radius: 4px;
  padding: 6px;
  font: inherit;
  cursor: pointer;
}
.escalate {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.escalate button {
  background: #fff4e6;
  border: 1px solid #f08c00;
  color: #a35200;
  padding: 4px 10px;
  cursor: pointer;
}
.escalate button:disabled {
  opacity: 0.5;
}
</style>
