<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { COLLEAGUES } from '@/data/colleagues'
import { parcLocations } from '@/data/parc'
import { PEOPLE } from '@/data/people'
import { ASSET_STATUSES, ASSET_TYPES, assetGroup, statusLabel, typeLabel, type AssetStatus, type AssetType } from '@/logic/fieldwork'
import { useGameStore } from '@/stores/game'
import { groupLabel, groupOfRole } from '@/stores/glpi'
import { useParcStore } from '@/stores/parc'

// Parc informatique de GLPI : une fiche par équipement (statut, utilisateur, lieu). Le support gère
// les postes de travail, l'administrateur l'infrastructure ; les autres consultent.

const parc = useParcStore()
const game = useGameStore()
const myGroup = computed(() => groupOfRole(game.roleId))

const type = ref<AssetType | ''>('')
const status = ref<AssetStatus | ''>('')
const query = ref('')
const list = computed(() =>
  parc.records.filter((r) => {
    if (type.value && r.type !== type.value) return false
    if (status.value && r.status !== status.value) return false
    const q = query.value.trim().toLowerCase()
    return !q || `${r.id} ${r.serial} ${r.user ?? ''} ${r.location}`.toLowerCase().includes(q)
  }),
)
const counts = computed(() => Object.fromEntries(ASSET_STATUSES.map((s) => [s.id, parc.records.filter((r) => r.status === s.id).length])))

const openId = ref<string | null>(null)
const asset = computed(() => (openId.value ? parc.find(openId.value) : undefined))
const canEdit = computed(() => !!asset.value && myGroup.value === assetGroup(asset.value.type))
const form = reactive({ status: 'service' as AssetStatus, user: '' as string, location: '', comment: '' })
const saved = ref(false)
function open(id: string) {
  const r = parc.find(id)
  if (!r) return
  openId.value = id
  Object.assign(form, { status: r.status, user: r.user ?? '', location: r.location, comment: r.comment })
  saved.value = false
}
function save() {
  if (!asset.value || !canEdit.value) return
  parc.update(asset.value.id, { status: form.status, user: form.user || null, location: form.location, comment: form.comment })
  saved.value = true
}
const users = [...COLLEAGUES.map((c) => c.name), ...Object.values(PEOPLE).filter((p) => p.role).map((p) => p.name)].sort()
const locations = parcLocations()
const statusColor = (s: AssetStatus) => ASSET_STATUSES.find((x) => x.id === s)!.color
</script>

<template>
  <section class="page">
    <template v-if="!asset">
      <div class="tiles">
        <div v-for="s in ASSET_STATUSES" :key="s.id" class="tile" :style="{ '--c': s.color }" @click="status = status === s.id ? '' : s.id">
          <b>{{ counts[s.id] }}</b>{{ s.label }}
        </div>
      </div>
      <div class="toolbar">
        <select v-model="type">
          <option value="">Tous les types</option>
          <option v-for="t in ASSET_TYPES" :key="t.id" :value="t.id">{{ t.label }}</option>
        </select>
        <select v-model="status">
          <option value="">Tous les statuts</option>
          <option v-for="s in ASSET_STATUSES" :key="s.id" :value="s.id">{{ s.label }}</option>
        </select>
        <input v-model="query" placeholder="Rechercher (nom, n° de série, utilisateur, lieu)" />
      </div>
      <table>
        <thead>
          <tr><th>Nom</th><th>Type</th><th>Modèle</th><th>N° de série</th><th>Statut</th><th>Utilisateur</th><th>Lieu</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in list" :key="r.id" @click="open(r.id)">
            <td class="name">{{ r.id }}</td>
            <td>{{ typeLabel(r.type) }}</td>
            <td>{{ r.model }}</td>
            <td class="id">{{ r.serial }}</td>
            <td><span class="dot" :style="{ background: statusColor(r.status) }" />{{ statusLabel(r.status) }}</td>
            <td>{{ r.user ?? '—' }}</td>
            <td>{{ r.location }}</td>
          </tr>
          <tr v-if="!list.length"><td colspan="7" class="none">Aucun élément trouvé.</td></tr>
        </tbody>
      </table>
    </template>

    <div v-else class="sheet">
      <h2><span class="dot" :style="{ background: statusColor(asset.status) }" />{{ asset.id }} <small>{{ typeLabel(asset.type) }}</small></h2>
      <p v-if="!canEdit" class="ro">
        Fiche en lecture seule : ce matériel est géré par le groupe « {{ groupLabel(assetGroup(asset.type)) }} ».
      </p>
      <form class="form" @submit.prevent="save">
        <label>Modèle</label><span>{{ asset.model }}</span>
        <label>N° de série</label><span>{{ asset.serial }}</span>
        <label>Statut</label>
        <select v-model="form.status" :disabled="!canEdit"><option v-for="s in ASSET_STATUSES" :key="s.id" :value="s.id">{{ s.label }}</option></select>
        <label>Utilisateur</label>
        <select v-model="form.user" :disabled="!canEdit">
          <option value="">— (aucun)</option>
          <option v-for="u in users" :key="u">{{ u }}</option>
        </select>
        <label>Lieu</label>
        <select v-model="form.location" :disabled="!canEdit"><option v-for="l in locations" :key="l">{{ l }}</option></select>
        <label>Commentaire</label>
        <textarea v-model="form.comment" :disabled="!canEdit" />
        <span />
        <div class="btns">
          <button type="button" class="ghost" @click="openId = null">← Retour au parc</button>
          <button v-if="canEdit" class="primary" type="submit">Enregistrer</button>
          <span v-if="saved" class="ok">Fiche enregistrée.</span>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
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
  cursor: pointer;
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
  width: 300px;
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
  padding: 7px 8px;
  border-top: 1px solid #eef1f6;
}
tbody tr {
  cursor: pointer;
}
tbody tr:hover {
  background: #f3f6fb;
}
.name {
  font-weight: 600;
  color: #2f3f64;
}
.id {
  color: #5b6577;
}
.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: -1px;
}
.none {
  text-align: center;
  color: #5b6577;
  padding: 18px;
}
h2 {
  font-size: 1.1rem;
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}
h2 small {
  font-weight: 400;
  color: #5b6577;
  margin-left: 8px;
}
.ro {
  background: #fff4e6;
  border: 1px solid #ffd8a8;
  padding: 8px 10px;
  border-radius: 4px;
  margin-bottom: 10px;
}
.form {
  display: grid;
  grid-template-columns: 140px minmax(0, 420px);
  gap: 8px 12px;
  align-items: center;
  background: #fff;
  border: 1px solid #e3e7ef;
  padding: 14px;
  border-radius: 4px;
  max-width: 600px;
}
.form label {
  color: #5b6577;
  font-weight: 600;
}
.form textarea {
  min-height: 60px;
}
.btns {
  display: flex;
  gap: 8px;
  align-items: center;
}
.primary,
.ghost {
  border: none;
  border-radius: 4px;
  padding: 7px 14px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.primary {
  background: #2f3f64;
  color: #fff;
}
.ghost {
  background: #eef1f6;
  color: #2f3f64;
}
.ok {
  color: #2f9e44;
}
</style>
