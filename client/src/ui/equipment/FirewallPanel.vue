<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ANY, GROUPS, isApplied, OBJECTS, SERVICE_NAMES, SERVICES, VPN_OBJECT, VPN_TYPES, type FwRule, type Service,
} from '@/logic/network/firewall'
import { useNetworkStore } from '@/stores/network'

// Interface d'administration web du pare-feu (sans marque) : VPN nomades, règles, objets réseau.

const net = useNetworkStore()
const fw = computed(() => net.fw)
const tab = ref<'vpn' | 'rules' | 'objects'>('vpn')
const pending = computed(() => !isApplied(fw.value))
const addrs = computed(() => [ANY, VPN_OBJECT, ...OBJECTS.map((o) => o.name)])

function addRule() {
  const id = Math.max(0, ...fw.value.rules.map((r) => r.id)) + 1
  fw.value.rules.push({ id, name: 'Nouvelle règle', src: VPN_OBJECT, dst: ANY, services: ['HTTPS'], action: 'autoriser', enabled: true })
}
function move(i: number, d: -1 | 1) {
  const r = fw.value.rules
  const j = i + d
  if (j < 0 || j >= r.length) return
  ;[r[i], r[j]] = [r[j]!, r[i]!]
}
function remove(i: number) {
  fw.value.rules.splice(i, 1)
}
function toggleService(r: FwRule, s: Service) {
  if (s === 'TOUS') r.services = r.services.includes('TOUS') ? ['HTTPS'] : ['TOUS']
  else {
    const set = r.services.filter((x) => x !== 'TOUS')
    r.services = set.includes(s) ? set.filter((x) => x !== s) : [...set, s]
    if (!r.services.length) r.services = [s]
  }
}
</script>

<template>
  <div class="fw">
    <div class="browser">
      <span class="url">https://192.168.10.1/admin</span>
    </div>
    <div class="app">
      <nav class="nav">
        <div class="brand">{{ fw.hostname }}<small>Pare-feu de l’entreprise</small></div>
        <button :class="{ on: tab === 'vpn' }" @click="tab = 'vpn'">VPN nomades</button>
        <button :class="{ on: tab === 'rules' }" @click="tab = 'rules'">Règles de filtrage</button>
        <button :class="{ on: tab === 'objects' }" @click="tab = 'objects'">Objets réseau</button>
      </nav>
      <main class="page">
        <div class="apply" :class="{ pending }">
          <span v-if="pending">Modifications non appliquées : elles n’ont aucun effet tant qu’elles ne sont pas appliquées.</span>
          <span v-else>Configuration appliquée.</span>
          <button :disabled="!pending" @click="net.applyFirewall()">Appliquer les modifications</button>
        </div>

        <section v-if="tab === 'vpn'" class="card">
          <h2>VPN pour les nomades</h2>
          <label class="row"><span>VPN activé</span><input v-model="fw.vpn.enabled" type="checkbox" /></label>
          <label class="row">
            <span>Protocole</span>
            <select v-model="fw.vpn.type">
              <option v-for="t in VPN_TYPES" :key="t.id" :value="t.id">{{ t.label }} (port {{ t.port }})</option>
            </select>
          </label>
          <label class="row">
            <span>Réseau attribué aux nomades</span>
            <input v-model.trim="fw.vpn.pool" placeholder="ex. a.b.c.d/nn" spellcheck="false" />
          </label>
          <div class="row">
            <span>Authentification</span>
            <span class="radios">
              <label><input v-model="fw.vpn.auth" type="radio" value="locale" /> comptes locaux du pare-feu</label>
              <label><input v-model="fw.vpn.auth" type="radio" value="annuaire" /> annuaire de l’entreprise (LDAP)</label>
            </span>
          </div>
          <label v-if="fw.vpn.auth === 'annuaire'" class="row">
            <span>Groupe autorisé</span>
            <select v-model="fw.vpn.group">
              <option value="" disabled>— choisir —</option>
              <option v-for="g in GROUPS" :key="g" :value="g">{{ g }}</option>
            </select>
          </label>
          <label class="row"><span>Double authentification (code sur le téléphone)</span><input v-model="fw.vpn.mfa" type="checkbox" /></label>
          <p class="note">Les nomades connectés reçoivent une adresse du réseau ci-dessus : c’est l’objet <b>{{ VPN_OBJECT }}</b> dans les règles.</p>
        </section>

        <section v-else-if="tab === 'rules'" class="card">
          <h2>Règles de filtrage</h2>
          <p class="note">Les règles sont lues de haut en bas : la première qui correspond au flux s’applique.</p>
          <table class="rules">
            <thead>
              <tr><th>#</th><th>Active</th><th>Nom</th><th>Source</th><th>Destination</th><th>Services</th><th>Action</th><th /></tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in fw.rules" :key="r.id" :class="{ off: !r.enabled }">
                <td>{{ i + 1 }}</td>
                <td><input v-model="r.enabled" type="checkbox" /></td>
                <td><input v-model="r.name" class="name" /></td>
                <td><select v-model="r.src"><option v-for="a in addrs" :key="a">{{ a }}</option></select></td>
                <td><select v-model="r.dst"><option v-for="a in addrs" :key="a">{{ a }}</option></select></td>
                <td class="svcs">
                  <button v-for="s in SERVICE_NAMES" :key="s" class="chip" :class="{ on: r.services.includes(s) }" :title="s === 'TOUS' ? 'Tous les services' : SERVICES[s as keyof typeof SERVICES]" @click="toggleService(r, s)">{{ s }}</button>
                </td>
                <td>
                  <select v-model="r.action" :class="r.action"><option value="autoriser">Autoriser</option><option value="refuser">Refuser</option></select>
                </td>
                <td class="ops">
                  <button title="Monter" @click="move(i, -1)">↑</button>
                  <button title="Descendre" @click="move(i, 1)">↓</button>
                  <button title="Supprimer" @click="remove(i)">✕</button>
                </td>
              </tr>
            </tbody>
          </table>
          <button class="add" @click="addRule">+ Ajouter une règle (en fin de liste)</button>
        </section>

        <section v-else class="card">
          <h2>Objets réseau</h2>
          <table class="rules">
            <thead><tr><th>Nom</th><th>Adresse</th><th>Description</th></tr></thead>
            <tbody>
              <tr><td>{{ VPN_OBJECT }}</td><td>{{ fw.vpn.pool || '—' }}</td><td>Nomades connectés au VPN (réseau du VPN)</td></tr>
              <tr v-for="o in OBJECTS" :key="o.name"><td>{{ o.name }}</td><td>{{ o.cidr }}</td><td>{{ o.desc }}</td></tr>
              <tr><td>{{ ANY }}</td><td>toutes</td><td>N’importe quelle adresse</td></tr>
            </tbody>
          </table>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.fw {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin: 12px;
  border: 1px solid var(--border);
  background: #fff;
  color: #1f2933;
  font-size: 13px;
}
.browser {
  background: #e9ecef;
  padding: 6px 10px;
  border-bottom: 1px solid #ced4da;
}
.url {
  background: #fff;
  border: 1px solid #ced4da;
  padding: 3px 10px;
  font-size: 12px;
  color: #495057;
}
.app {
  flex: 1;
  display: flex;
  min-height: 0;
}
.nav {
  width: 190px;
  background: #2b2f36;
  display: flex;
  flex-direction: column;
}
.brand {
  color: #fff;
  font-weight: 700;
  padding: 14px 12px;
  border-bottom: 1px solid #3d434c;
}
.brand small {
  display: block;
  font-weight: 400;
  color: #adb5bd;
  font-size: 11px;
}
.nav button {
  background: none;
  border: 0;
  color: #dee2e6;
  text-align: left;
  padding: 10px 12px;
  cursor: pointer;
  font: inherit;
}
.nav button.on {
  background: #c92a2a;
  color: #fff;
}
.page {
  flex: 1;
  overflow: auto;
  padding: 14px;
  background: #f1f3f5;
}
.apply {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: 12px;
  background: #ebfbee;
  border: 1px solid #b2f2bb;
}
.apply.pending {
  background: #fff9db;
  border-color: #ffe066;
}
.apply button {
  background: #c92a2a;
  color: #fff;
  border: 0;
  padding: 6px 12px;
  cursor: pointer;
  font-weight: 600;
}
.apply button:disabled {
  background: #adb5bd;
  cursor: default;
}
.card {
  background: #fff;
  border: 1px solid #dee2e6;
  padding: 14px;
}
.card h2 {
  font-size: 15px;
  margin-bottom: 10px;
}
.row {
  display: grid;
  grid-template-columns: 280px 1fr;
  align-items: center;
  padding: 7px 0;
  border-bottom: 1px solid #f1f3f5;
}
.row input:not([type]),
.row select {
  max-width: 320px;
  padding: 5px 6px;
  border: 1px solid #ced4da;
  font: inherit;
}
.row input[type='checkbox'] {
  justify-self: start;
  width: 16px;
  height: 16px;
}
.radios {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.note {
  color: #6c757d;
  font-size: 12px;
  margin: 8px 0;
}
.rules {
  width: 100%;
  border-collapse: collapse;
}
.rules th,
.rules td {
  border-bottom: 1px solid #e9ecef;
  padding: 5px 4px;
  text-align: left;
  vertical-align: middle;
}
.rules th {
  font-size: 11px;
  color: #6c757d;
  text-transform: uppercase;
}
.rules tr.off {
  opacity: 0.5;
}
.rules select,
.rules .name {
  font: inherit;
  padding: 3px;
  border: 1px solid #ced4da;
  max-width: 150px;
}
select.autoriser {
  color: #2b8a3e;
  font-weight: 600;
}
select.refuser {
  color: #c92a2a;
  font-weight: 600;
}
.svcs {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  max-width: 260px;
}
.chip {
  border: 1px solid #ced4da;
  background: #fff;
  font-size: 10px;
  padding: 2px 5px;
  cursor: pointer;
}
.chip.on {
  background: #1971c2;
  border-color: #1971c2;
  color: #fff;
}
.ops button {
  border: 1px solid #ced4da;
  background: #fff;
  width: 24px;
  height: 22px;
  cursor: pointer;
}
.add {
  margin-top: 10px;
  border: 1px dashed #868e96;
  background: #fff;
  padding: 6px 10px;
  cursor: pointer;
}
</style>
