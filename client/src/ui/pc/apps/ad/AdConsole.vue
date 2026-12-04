<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BUILTIN, fullName, SCOPE_LABEL } from '@/logic/ad'
import { useAdStore } from '@/stores/ad'
import Icon from '@/ui/Icon.vue'
import AdDialog, { type DialogKind } from './AdDialog.vue'
import AdProps, { type Selection } from './AdProps.vue'

const store = useAdStore()
const SHARES = '§partages'

/** Conteneur choisi dans l'arborescence (chemin d'UO, « Users » ou les partages). */
const container = ref<string>('TechCorp/Utilisateurs')
const sel = ref<Selection | null>(null)
const search = ref('')
const dialog = ref<DialogKind | null>(null)
const showTicket = ref(false)
const confirmClose = ref(false)

const tree = computed(() =>
  [...store.dir.ous].sort((a, b) => a.localeCompare(b, 'fr')).map((path) => ({ path, name: path.split('/').at(-1)!, depth: path.split('/').length })),
)

interface Row { kind: Selection['kind']; id: string; name: string; type: string; description: string; off?: boolean }

const rows = computed<Row[]>(() => {
  const q = search.value.trim().toLowerCase()
  const d = store.dir
  if (!q && container.value === SHARES)
    return d.shares.map((s) => ({ kind: 'share', id: s.name, name: s.name, type: 'Dossier partagé', description: s.path }))
  const inScope = (ou: string) => (q ? true : ou === container.value)
  const match = (...xs: string[]) => !q || xs.some((x) => x.toLowerCase().includes(q))
  const users: Row[] = d.users
    .filter((u) => inScope(u.ou) && match(fullName(u), u.sam))
    .map((u) => ({ kind: 'user', id: u.sam, name: fullName(u) || u.sam, type: 'Utilisateur', description: u.description || u.title, off: !u.enabled }))
  const groups: Row[] = d.groups
    .filter((g) => inScope(g.ou) && match(g.name))
    .map((g) => ({ kind: 'group', id: g.name, name: g.name, type: `Groupe de sécurité - ${SCOPE_LABEL[g.scope]}`, description: g.description }))
  const ous: Row[] = q
    ? []
    : tree.value.filter((o) => o.path.startsWith(`${container.value}/`) && o.depth === container.value.split('/').length + 1).map((o) => ({ kind: 'ou', id: o.path, name: o.name, type: 'Unité d’organisation', description: '' }))
  return [...ous, ...users.sort((a, b) => a.name.localeCompare(b.name, 'fr')), ...groups.sort((a, b) => a.name.localeCompare(b.name, 'fr'))]
})

function openContainer(c: string) {
  container.value = c
  search.value = ''
  sel.value = null
}
function pick(r: Row) {
  if (r.kind === 'ou') return openContainer(r.id)
  sel.value = { kind: r.kind, id: r.id }
}
// L'objet sélectionné a pu disparaître (supprimé) ou changer de mission.
watch(
  () => [store.dir, store.mine.currentId],
  () => {
    const s = sel.value
    if (!s) return
    const d = store.dir
    const ok = s.kind === 'user' ? d.users.some((u) => u.sam === s.id) : s.kind === 'group' ? d.groups.some((g) => g.name === s.id) : d.shares.some((x) => x.name === s.id)
    if (!ok) sel.value = null
  },
  { deep: true },
)

const where = computed(() => (container.value === SHARES ? 'Partages de SRV-FICHIERS' : container.value === BUILTIN ? 'Users' : container.value.split('/').join(' › ')))

function submit() {
  store.submit()
  confirmClose.value = false
}
</script>

<template>
  <div class="adc">
    <!-- Mission en cours -->
    <div v-if="store.current" class="mission" :class="{ done: !!store.mine.result }">
      <div class="mhead">
        <Icon name="ticket" :size="16" />
        <b>Ticket n° {{ store.mine.ticketId }} — {{ store.current.titre }}</b>
        <span class="req">Demandeur : {{ store.current.requester }} · urgence {{ store.current.urgency.toLowerCase() }}</span>
        <span class="sp" />
        <button class="lnk" @click="showTicket = !showTicket">{{ showTicket ? 'Masquer la demande' : 'Lire la demande' }}</button>
        <template v-if="!store.mine.result">
          <button v-if="!confirmClose" class="btn primary" @click="confirmClose = true">Clôturer la mission</button>
          <span v-else class="confirm">
            Clôture définitive, une seule fois.
            <button class="btn primary" @click="submit">Confirmer</button>
            <button class="btn" @click="confirmClose = false">Annuler</button>
          </span>
        </template>
        <template v-else>
          <span class="res">{{ store.mine.result.detail }} · +{{ store.mine.result.pts }} pts</span>
          <button class="btn primary" @click="store.next()">Mission suivante</button>
        </template>
      </div>
      <pre v-if="showTicket" class="ticket">{{ store.current.ticket }}</pre>
    </div>

    <!-- Barre d'outils -->
    <div class="toolbar">
      <button class="tb" @click="dialog = 'newUser'"><Icon name="plus" :size="14" />Nouvel utilisateur</button>
      <button class="tb" @click="dialog = 'newGroup'"><Icon name="users" :size="14" />Nouveau groupe</button>
      <button class="tb" @click="dialog = 'newOU'"><Icon name="folder" :size="14" />Nouvelle UO</button>
      <span class="sp" />
      <label class="find"><Icon name="search" :size="14" /><input v-model="search" placeholder="Rechercher dans le domaine (nom, ouverture de session)" /></label>
    </div>

    <div class="body">
      <!-- Arborescence -->
      <nav class="tree">
        <div class="node root"><Icon name="server" :size="14" />{{ store.dir.domain }}</div>
        <div class="node" :class="{ on: container === BUILTIN && !search }" :style="{ paddingLeft: '22px' }" @click="openContainer(BUILTIN)">
          <Icon name="folder" :size="14" />Users
        </div>
        <div
          v-for="o in tree" :key="o.path" class="node" :class="{ on: container === o.path && !search }"
          :style="{ paddingLeft: `${8 + o.depth * 14}px` }" @click="openContainer(o.path)"
        >
          <Icon name="folder" :size="14" />{{ o.name }}
        </div>
        <div class="node share" :class="{ on: container === SHARES && !search }" @click="openContainer(SHARES)">
          <Icon name="server" :size="14" />Partages (SRV-FICHIERS)
        </div>
      </nav>

      <!-- Objets du conteneur -->
      <section class="list">
        <div class="where">{{ search ? `Résultats pour « ${search} »` : where }} <small>{{ rows.length }} objet(s)</small></div>
        <table>
          <thead><tr><th>Nom</th><th>Type</th><th>Description</th></tr></thead>
          <tbody>
            <tr
              v-for="r in rows" :key="r.kind + r.id" :class="{ on: sel?.kind === r.kind && sel?.id === r.id, off: r.off }"
              @click="pick(r)"
            >
              <td>
                <span class="ico" :class="r.kind">{{ r.kind === 'user' ? (r.off ? '⊘' : '●') : r.kind === 'group' ? '◆' : r.kind === 'ou' ? '▸' : '▤' }}</span>
                {{ r.name }}
              </td>
              <td>{{ r.type }}</td>
              <td class="desc">{{ r.description }}</td>
            </tr>
          </tbody>
        </table>
        <div v-if="!rows.length" class="empty">Aucun objet.</div>
      </section>

      <!-- Propriétés -->
      <aside class="props">
        <AdProps v-if="sel" :key="sel.kind + sel.id" :sel="sel" @dialog="dialog = $event" @select="sel = $event" />
        <div v-else class="empty">Sélectionne un objet pour voir et modifier ses propriétés.</div>
      </aside>
    </div>

    <!-- Journal des opérations -->
    <div class="log">
      <div v-for="(l, i) in store.log.slice(0, 4)" :key="i" :class="{ ko: !l.ok }">{{ l.at.slice(5) }} — {{ l.text }}</div>
      <div v-if="!store.log.length" class="muted">Journal : aucune opération.</div>
    </div>

    <AdDialog v-if="dialog" :kind="dialog" :container="container === SHARES ? 'TechCorp/Utilisateurs' : container" :sel="sel" @close="dialog = null" @created="sel = $event" />
  </div>
</template>

<style scoped>
.adc {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
  font-size: 0.82rem;
  color: #1b2430;
  position: relative;
}
.mission {
  background: #fff8e6;
  border-bottom: 1px solid #f0d58a;
  padding: 6px 10px;
}
.mission.done {
  background: #eef6f5;
  border-color: #9fd8d1;
}
.mhead {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.req {
  color: #64748b;
  font-size: 0.76rem;
}
.ticket {
  white-space: pre-wrap;
  font: inherit;
  margin: 6px 0 2px;
  padding: 8px 10px;
  background: #fff;
  border: 1px solid #eadfb8;
  line-height: 1.45;
}
.res {
  font-weight: 700;
  color: #0e7f74;
}
.confirm {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #8a5a00;
  font-size: 0.78rem;
}
.sp {
  flex: 1;
}
.btn {
  border: 1px solid #b9c2cf;
  background: #f6f7f9;
  padding: 4px 10px;
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}
.btn.primary {
  background: #0f6cbd;
  border-color: #0f6cbd;
  color: #fff;
}
.lnk {
  border: none;
  background: none;
  color: #0f6cbd;
  text-decoration: underline;
  cursor: pointer;
  font: inherit;
  font-size: 0.78rem;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-bottom: 1px solid #e3e8ef;
  background: #f6f7f9;
}
.tb {
  display: flex;
  align-items: center;
  gap: 5px;
  border: 1px solid transparent;
  background: none;
  padding: 4px 8px;
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}
.tb:hover {
  border-color: #c3ccd9;
  background: #fff;
}
.find {
  display: flex;
  align-items: center;
  gap: 5px;
  border: 1px solid #c3ccd9;
  background: #fff;
  padding: 2px 6px;
  width: 340px;
}
.find input {
  border: none;
  outline: none;
  font: inherit;
  font-size: 0.78rem;
  flex: 1;
}
.body {
  flex: 1;
  min-height: 0;
  display: flex;
}
.tree {
  width: 230px;
  flex: none;
  border-right: 1px solid #e3e8ef;
  overflow: auto;
  padding: 6px 0;
  background: #fbfcfd;
}
.node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  cursor: pointer;
  white-space: nowrap;
}
.node.root {
  font-weight: 700;
  cursor: default;
}
.node.share {
  margin-top: 8px;
  padding-left: 22px;
}
.node:not(.root):hover {
  background: #e8f1fb;
}
.node.on {
  background: #cce4f7;
}
.list {
  flex: 1;
  min-width: 0;
  overflow: auto;
}
.where {
  padding: 6px 10px;
  font-weight: 700;
  border-bottom: 1px solid #e3e8ef;
}
.where small {
  font-weight: 400;
  color: #64748b;
  margin-left: 6px;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  text-align: left;
  font-weight: 600;
  font-size: 0.74rem;
  color: #44506a;
  padding: 4px 10px;
  border-bottom: 1px solid #e3e8ef;
  position: sticky;
  top: 0;
  background: #fff;
}
td {
  padding: 3px 10px;
  white-space: nowrap;
}
td.desc {
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 260px;
}
tbody tr {
  cursor: pointer;
}
tbody tr:hover {
  background: #e8f1fb;
}
tbody tr.on {
  background: #cce4f7;
}
tbody tr.off td:first-child {
  color: #8a94a6;
}
.ico {
  display: inline-block;
  width: 14px;
  text-align: center;
  margin-right: 4px;
  color: #0f6cbd;
}
.ico.group {
  color: #b08900;
}
.ico.ou {
  color: #64748b;
}
.ico.share {
  color: #2b8a3e;
}
tr.off .ico {
  color: #c92a2a;
}
.props {
  width: 380px;
  flex: none;
  border-left: 1px solid #e3e8ef;
  overflow: auto;
  background: #fbfcfd;
}
.empty {
  padding: 16px;
  color: #8a94a6;
}
.log {
  border-top: 1px solid #e3e8ef;
  background: #f6f7f9;
  padding: 4px 10px;
  font-family: 'IBM Plex Mono', Consolas, monospace;
  font-size: 0.72rem;
  max-height: 74px;
  overflow: hidden;
}
.log div {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.log .ko {
  color: #c92a2a;
}
.muted {
  color: #8a94a6;
}
</style>
