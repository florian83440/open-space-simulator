<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { personForRole } from '@/data/people'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { CATEGORIES, TICKET_STATUSES, URGENCIES, ticketStatus, useGlpiStore, type TicketStatus, type TicketType } from '@/stores/glpi'
import Icon from '../../../Icon.vue'
import { stamp } from '../common/format'

const glpi = useGlpiStore()
const game = useGameStore()
const clock = useClockStore()
const me = computed(() => personForRole(game.roleId))
const now = () => stamp(clock.minutes)

type View = 'list' | 'ticket' | 'create'
const view = ref<View>('list')
const openId = ref<number | null>(null)
const filter = ref<'open' | 'mine' | 'all'>('open')
const query = ref('')

const OPEN: TicketStatus[] = ['new', 'assigned', 'planned', 'waiting']
const list = computed(() =>
  glpi.tickets.filter((t) => {
    if (filter.value === 'open' && !OPEN.includes(t.status)) return false
    if (filter.value === 'mine' && t.assignee !== me.value.name) return false
    const q = query.value.trim().toLowerCase()
    return !q || `${t.id} ${t.title}`.toLowerCase().includes(q)
  }),
)
const counts = computed(() => ({
  new: glpi.tickets.filter((t) => t.status === 'new').length,
  open: glpi.tickets.filter((t) => OPEN.includes(t.status)).length,
  mine: glpi.tickets.filter((t) => t.assignee === me.value.name && OPEN.includes(t.status)).length,
}))

const ticket = computed(() => (openId.value === null ? undefined : glpi.find(openId.value)))
const followup = ref('')

function open(id: number) {
  openId.value = id
  followup.value = ''
  view.value = 'ticket'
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
      <button disabled><Icon name="monitor" :size="16" />Parc</button>
      <button class="on" @click="view = 'list'"><Icon name="ticket" :size="16" />Assistance</button>
      <div class="sub">
        <button :class="{ on: view !== 'create' }" @click="view = 'list'">Tickets</button>
        <button :class="{ on: view === 'create' }" @click="view = 'create'">Créer un ticket</button>
      </div>
      <button disabled><Icon name="book" :size="16" />Base de connaissances</button>
      <button disabled><Icon name="settings" :size="16" />Administration</button>
    </aside>

    <div class="main">
      <header>
        <span class="crumbs">Accueil / Assistance / {{ view === 'create' ? 'Créer un ticket' : 'Tickets' }}</span>
        <span class="spacer" />
        <span class="user"><Icon name="users" :size="14" />{{ me.name }}</span>
      </header>

      <!-- Liste -->
      <section v-if="view === 'list'" class="page">
        <div class="tiles">
          <div class="tile" style="--c: #49bf4d"><b>{{ counts.new }}</b>Nouveaux</div>
          <div class="tile" style="--c: #2f9e44"><b>{{ counts.open }}</b>En cours</div>
          <div class="tile" style="--c: #1c7ed6"><b>{{ counts.mine }}</b>Mes tickets à traiter</div>
        </div>
        <div class="toolbar">
          <select v-model="filter">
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
            <tr><th>ID</th><th>Titre</th><th>Statut</th><th>Dernière modification</th><th>Demandeur</th><th>Attribué à</th><th>Catégorie</th><th>Urgence</th></tr>
          </thead>
          <tbody>
            <tr v-for="t in list" :key="t.id" @click="open(t.id)">
              <td class="id">{{ t.id }}</td>
              <td class="title"><span class="ttype">{{ t.type }}</span>{{ t.title }}</td>
              <td><span class="dot" :style="{ background: ticketStatus(t.status).color }" />{{ ticketStatus(t.status).label }}</td>
              <td>{{ t.updatedAt }}</td>
              <td>{{ t.requester }}</td>
              <td>{{ t.assignee ?? '—' }}</td>
              <td>{{ t.category }}</td>
              <td><span class="urg" :style="{ background: urgencyColor(t.urgency) }">{{ t.urgency }}</span></td>
            </tr>
            <tr v-if="!list.length"><td colspan="8" class="none">Aucun élément trouvé.</td></tr>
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
          <div class="answer">
            <textarea v-model="followup" placeholder="Ajouter un suivi…" />
            <button class="primary" :disabled="!followup.trim()" @click="addFollowup">Ajouter un suivi</button>
          </div>
        </div>
        <aside class="props">
          <div class="ph">Ticket</div>
          <label>Type</label><span>{{ ticket.type }}</span>
          <label>Ouverture</label><span>{{ ticket.openedAt }}</span>
          <label>Catégorie</label><span>{{ ticket.category }}</span>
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

      <!-- Création -->
      <section v-else-if="view === 'create'" class="page">
        <form class="create" @submit.prevent="submit">
          <div class="ph">Nouveau ticket</div>
          <label>Type</label>
          <select v-model="form.type"><option>Incident</option><option>Demande</option></select>
          <label>Catégorie</label>
          <select v-model="form.category"><option v-for="c in CATEGORIES" :key="c">{{ c }}</option></select>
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
</style>
