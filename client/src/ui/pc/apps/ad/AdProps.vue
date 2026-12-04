<script lang="ts">
export interface Selection {
  kind: 'user' | 'group' | 'share' | 'ou'
  id: string
}
</script>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  BUILTIN, deleteGroup, deleteUser, directGroups, distinguishedName, DOMAIN_USERS, effectiveAccess, findGroup, findShare, findUser,
  fullName, removeMember, RIGHT_LABEL, SCOPE_LABEL, setAce, updateUser, type ShareRight,
} from '@/logic/ad'
import { useAdStore } from '@/stores/ad'
import type { DialogKind } from './AdDialog.vue'

const props = defineProps<{ sel: Selection }>()
const emit = defineEmits<{ dialog: [DialogKind]; select: [Selection | null] }>()
const store = useAdStore()
const d = computed(() => store.dir)
const err = ref('')
/** Suppression armée : un second clic confirme (opération irréversible). */
const armed = ref<'user' | 'group' | null>(null)
const ok = ref('')
function report(e: string | null, msg = 'Modifications appliquées.') {
  err.value = e ?? ''
  ok.value = e ? '' : msg
}

// ------------------------------------------------------------------ Utilisateur
const user = computed(() => (props.sel.kind === 'user' ? findUser(d.value, props.sel.id) : undefined))
const tab = ref<'general' | 'compte' | 'membre'>('general')
const form = reactive({ prenom: '', nom: '', title: '', dept: '', description: '', mustChange: false, disabled: false, unlock: false, expiresOn: false, expires: '' })
function resetForm() {
  const u = user.value
  if (!u) return
  Object.assign(form, {
    prenom: u.prenom, nom: u.nom, title: u.title, dept: u.dept, description: u.description, mustChange: u.mustChange,
    disabled: !u.enabled, unlock: false, expiresOn: !!u.expires, expires: u.expires ?? '',
  })
}
resetForm()
function applyUser() {
  const u = user.value
  if (!u) return
  if (form.expiresOn && !form.expires) return report('Choisis la date de fin du compte.')
  const e = store.run(`Modifier les propriétés de ${u.sam}`, (s, a) =>
    updateUser(s, a, u.sam, {
      prenom: form.prenom, nom: form.nom, title: form.title, dept: form.dept, description: form.description,
      mustChange: form.mustChange, enabled: !form.disabled, unlock: form.unlock, expires: form.expiresOn ? form.expires : null,
    }),
  )
  report(e)
  if (!e) resetForm()
}
function removeUser() {
  const u = user.value
  if (!u) return
  if (armed.value !== 'user') return void (armed.value = 'user')
  const e = store.run(`Supprimer le compte ${u.sam}`, (s, a) => deleteUser(s, a, u.sam))
  report(e)
  if (!e) emit('select', null)
}

// ------------------------------------------------------------------ Groupes
const group = computed(() => (props.sel.kind === 'group' ? findGroup(d.value, props.sel.id) : undefined))
/** Appartenances directes de l'objet sélectionné (compte ou groupe). */
const memberships = computed(() => directGroups(d.value, props.sel.id))
function leave(g: string) {
  report(store.run(`Retirer ${props.sel.id} du groupe ${g}`, (s, a) => removeMember(s, a, g, props.sel.id)))
}
function kick(m: string) {
  const g = group.value
  if (!g) return
  report(store.run(`Retirer ${m} du groupe ${g.name}`, (s, a) => removeMember(s, a, g.name, m)))
}
function removeGroup() {
  const g = group.value
  if (!g) return
  if (armed.value !== 'group') return void (armed.value = 'group')
  const e = store.run(`Supprimer le groupe ${g.name}`, (s, a) => deleteGroup(s, a, g.name))
  report(e)
  if (!e) emit('select', null)
}
const label = (id: string) => {
  const u = findUser(d.value, id)
  return u ? `${fullName(u) || u.sam} (${u.sam})` : id
}

// ------------------------------------------------------------------ Partage
const share = computed(() => (props.sel.kind === 'share' ? findShare(d.value, props.sel.id) : undefined))
const RIGHTS: ShareRight[] = ['lecture', 'modification', 'controle-total']
const ace = reactive({ who: '', right: 'lecture' as ShareRight })
function setRight(who: string, right: ShareRight | null) {
  const sh = share.value
  if (!sh) return
  report(
    store.run(right ? `Autoriser ${who} (${RIGHT_LABEL[right]}) sur ${sh.name}` : `Retirer ${who} des autorisations de ${sh.name}`, (s, a) => setAce(s, a, sh.name, who, right)),
  )
}
function addAce() {
  if (!ace.who.trim()) return
  setRight(ace.who.trim(), ace.right)
  if (!err.value) ace.who = ''
}
/** « Accès effectif » de l'onglet Sécurité avancée : ce qu'un compte obtient réellement. */
const probe = ref('')
const probed = computed(() => {
  const sh = share.value
  const u = findUser(d.value, probe.value.trim())
  return sh && u ? RIGHT_LABEL[effectiveAccess(d.value, u.sam, sh.name)] : null
})
const names = computed(() => [...d.value.users.map((u) => u.sam), ...d.value.groups.map((g) => g.name), DOMAIN_USERS])
const sams = computed(() => d.value.users.map((u) => u.sam))
</script>

<template>
  <div class="pp">
    <!-- ============ Utilisateur -->
    <template v-if="user">
      <header>
        <b>{{ fullName(user) || user.sam }}</b>
        <small>{{ user.sam }}@{{ d.domain }}</small>
        <code>{{ distinguishedName(d.domain, fullName(user) || user.sam, user.ou) }}</code>
        <span v-if="!user.enabled" class="flag off">Compte désactivé</span>
        <span v-if="user.locked" class="flag lock">Compte verrouillé</span>
      </header>
      <nav class="tabs">
        <button :class="{ on: tab === 'general' }" @click="tab = 'general'">Général</button>
        <button :class="{ on: tab === 'compte' }" @click="tab = 'compte'">Compte</button>
        <button :class="{ on: tab === 'membre' }" @click="tab = 'membre'">Membre de</button>
      </nav>
      <div v-if="tab === 'general'" class="sec">
        <label>Prénom<input v-model="form.prenom" /></label>
        <label>Nom<input v-model="form.nom" /></label>
        <label>Fonction<input v-model="form.title" /></label>
        <label>Service<input v-model="form.dept" /></label>
        <label>Description<input v-model="form.description" /></label>
        <div class="row"><button class="btn primary" @click="applyUser">Appliquer</button><button class="btn" @click="resetForm">Annuler</button></div>
      </div>
      <div v-else-if="tab === 'compte'" class="sec">
        <label>Nom d’ouverture de session<input :value="user.sam" disabled /></label>
        <p v-if="user.locked" class="warn">Ce compte est actuellement verrouillé sur ce contrôleur de domaine.</p>
        <label v-if="user.locked" class="chk"><input v-model="form.unlock" type="checkbox" />Déverrouiller le compte</label>
        <div class="grp">Options de compte</div>
        <label class="chk"><input v-model="form.mustChange" type="checkbox" />L’utilisateur doit changer le mot de passe à la prochaine ouverture de session</label>
        <label class="chk"><input v-model="form.disabled" type="checkbox" />Le compte est désactivé</label>
        <div class="grp">Date d’expiration du compte</div>
        <label class="chk"><input v-model="form.expiresOn" type="radio" :value="false" />Jamais</label>
        <label class="chk"><input v-model="form.expiresOn" type="radio" :value="true" />Fin de la journée du <input v-model="form.expires" type="date" :disabled="!form.expiresOn" /></label>
        <div class="row"><button class="btn primary" @click="applyUser">Appliquer</button><button class="btn" @click="resetForm">Annuler</button></div>
        <div class="grp">Actions</div>
        <div class="row wrap">
          <button class="btn" @click="emit('dialog', 'password')">Réinitialiser le mot de passe…</button>
          <button class="btn" @click="emit('dialog', 'move')">Déplacer…</button>
          <button class="btn danger" @click="removeUser">{{ armed === 'user' ? 'Confirmer : suppression irréversible' : 'Supprimer' }}</button>
        </div>
      </div>
      <div v-else class="sec">
        <ul class="mem">
          <li class="fixed">{{ DOMAIN_USERS }} <small>groupe principal</small></li>
          <li v-for="g in memberships" :key="g">{{ g }}<button class="x" title="Supprimer" @click="leave(g)">Supprimer</button></li>
        </ul>
        <button class="btn" @click="emit('dialog', 'addTo')">Ajouter à un groupe…</button>
      </div>
    </template>

    <!-- ============ Groupe -->
    <template v-else-if="group">
      <header>
        <b>{{ group.name }}</b>
        <small>Groupe de sécurité — étendue {{ SCOPE_LABEL[group.scope] }}</small>
        <code>{{ distinguishedName(d.domain, group.name, group.ou) }}</code>
        <span v-if="group.description">{{ group.description }}</span>
      </header>
      <div class="sec">
        <div class="grp">Membres</div>
        <ul class="mem">
          <li v-for="m in group.members" :key="m">{{ label(m) }}<button class="x" @click="kick(m)">Supprimer</button></li>
          <li v-if="!group.members.length" class="fixed">Aucun membre.</li>
        </ul>
        <button class="btn" @click="emit('dialog', 'addMember')">Ajouter des membres…</button>
        <div class="grp">Membre de</div>
        <ul class="mem">
          <li v-for="g in memberships" :key="g">{{ g }}<button class="x" @click="leave(g)">Supprimer</button></li>
          <li v-if="!memberships.length" class="fixed">Aucun groupe.</li>
        </ul>
        <div class="row wrap">
          <button class="btn" @click="emit('dialog', 'addTo')">Ajouter à un groupe…</button>
          <button v-if="group.ou !== BUILTIN" class="btn" @click="emit('dialog', 'move')">Déplacer…</button>
          <button v-if="group.ou !== BUILTIN" class="btn danger" @click="removeGroup">{{ armed === 'group' ? 'Confirmer la suppression' : 'Supprimer le groupe' }}</button>
        </div>
      </div>
    </template>

    <!-- ============ Partage -->
    <template v-else-if="share">
      <header>
        <b>{{ share.name }}</b>
        <code>{{ share.path }}</code>
        <small>Autorisations de partage et NTFS (simplifiées)</small>
      </header>
      <div class="sec">
        <div class="grp">Autorisations</div>
        <table class="acl">
          <tr v-for="a in share.acl" :key="a.who">
            <td>{{ label(a.who) }}</td>
            <td>
              <select :value="a.right" @change="setRight(a.who, ($event.target as HTMLSelectElement).value as ShareRight)">
                <option v-for="r in RIGHTS" :key="r" :value="r">{{ RIGHT_LABEL[r] }}</option>
              </select>
            </td>
            <td><button class="x" @click="setRight(a.who, null)">Supprimer</button></td>
          </tr>
        </table>
        <div class="row">
          <input v-model="ace.who" list="ad-names" placeholder="Groupe ou utilisateur" @keydown.enter="addAce" />
          <select v-model="ace.right"><option v-for="r in RIGHTS" :key="r" :value="r">{{ RIGHT_LABEL[r] }}</option></select>
          <button class="btn" @click="addAce">Ajouter</button>
        </div>
        <div class="grp">Accès effectif</div>
        <div class="row">
          <input v-model="probe" list="ad-sams" placeholder="Nom d’ouverture de session" />
          <span class="eff">{{ probed ?? '—' }}</span>
        </div>
      </div>
    </template>

    <p v-if="err" class="err">{{ err }}</p>
    <p v-else-if="ok" class="ok">{{ ok }}</p>
    <datalist id="ad-names"><option v-for="n in names" :key="n" :value="n" /></datalist>
    <datalist id="ad-sams"><option v-for="n in sams" :key="n" :value="n" /></datalist>
  </div>
</template>

<style scoped>
.pp {
  padding: 10px 12px;
}
header {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}
header b {
  font-size: 0.95rem;
}
header small,
header span {
  color: #64748b;
  font-size: 0.76rem;
}
header code {
  font-size: 0.68rem;
  color: #44506a;
  word-break: break-all;
}
.flag {
  align-self: flex-start;
  font-weight: 700;
  padding: 1px 6px;
  color: #fff !important;
}
.flag.off {
  background: #868e96;
}
.flag.lock {
  background: #c92a2a;
}
.tabs {
  display: flex;
  border-bottom: 1px solid #d5dbe3;
  margin-bottom: 8px;
}
.tabs button {
  border: 1px solid transparent;
  border-bottom: none;
  background: none;
  font: inherit;
  font-size: 0.78rem;
  padding: 4px 10px;
  cursor: pointer;
}
.tabs button.on {
  border-color: #d5dbe3;
  background: #fff;
  margin-bottom: -1px;
  font-weight: 600;
}
.sec {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.76rem;
  color: #44506a;
}
label.chk {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  color: #1b2430;
}
input,
select {
  font: inherit;
  font-size: 0.8rem;
  padding: 3px 6px;
  border: 1px solid #b9c2cf;
  background: #fff;
}
.grp {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  margin-top: 8px;
}
.row {
  display: flex;
  gap: 6px;
  align-items: center;
}
.row.wrap {
  flex-wrap: wrap;
}
.row input {
  flex: 1;
  min-width: 0;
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
.btn.danger {
  color: #c92a2a;
}
.mem {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid #d5dbe3;
  background: #fff;
  max-height: 220px;
  overflow: auto;
}
.mem li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 3px 8px;
  border-bottom: 1px solid #eef1f5;
}
.mem li.fixed {
  color: #64748b;
}
.x {
  border: none;
  background: none;
  color: #c92a2a;
  font: inherit;
  font-size: 0.72rem;
  cursor: pointer;
}
.acl {
  border-collapse: collapse;
  background: #fff;
  border: 1px solid #d5dbe3;
}
.acl td {
  padding: 3px 6px;
  border-bottom: 1px solid #eef1f5;
}
.eff {
  font-weight: 700;
  min-width: 110px;
}
.warn {
  margin: 0;
  color: #c92a2a;
  font-size: 0.76rem;
}
.err {
  color: #c92a2a;
  font-size: 0.76rem;
  background: #fff5f5;
  border: 1px solid #ffc9c9;
  padding: 6px 8px;
}
.ok {
  color: #0e7f74;
  font-size: 0.76rem;
}
</style>
