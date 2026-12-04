<script lang="ts">
export type DialogKind = 'newUser' | 'newGroup' | 'newOU' | 'password' | 'move' | 'addTo' | 'addMember'
</script>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  addMember, BUILTIN, createGroup, createOU, createUser, DOMAIN_ADMINS, findUser, fullName, moveObject, PASSWORD_POLICY,
  resetPassword, SCOPE_LABEL, type GroupScope,
} from '@/logic/ad'
import { useAdStore } from '@/stores/ad'
import type { Selection } from './AdProps.vue'

const props = defineProps<{ kind: DialogKind; container: string; sel: Selection | null }>()
const emit = defineEmits<{ close: []; created: [Selection] }>()
const store = useAdStore()
const d = computed(() => store.dir)
const err = ref('')

const TITLES: Record<DialogKind, string> = {
  newUser: 'Nouvel objet — Utilisateur',
  newGroup: 'Nouvel objet — Groupe',
  newOU: 'Nouvel objet — Unité d’organisation',
  password: 'Réinitialiser le mot de passe',
  move: 'Déplacer',
  addTo: 'Sélectionner des groupes',
  addMember: 'Sélectionner des utilisateurs ou des groupes',
}
const containers = computed(() => [BUILTIN, ...[...d.value.ous].sort((a, b) => a.localeCompare(b, 'fr'))])
const target = props.sel?.id ?? ''
const targetLabel = computed(() => {
  const u = findUser(d.value, target)
  return u ? `${fullName(u) || u.sam} (${u.sam})` : target
})
/** Conteneur proposé par défaut : celui ouvert dans l'arborescence. */
const where = props.container === BUILTIN || d.value.ous.includes(props.container) ? props.container : 'TechCorp/Utilisateurs'

const f = reactive({
  prenom: '', nom: '', sam: '', ou: where, title: '', dept: '', pwd: '', pwd2: '', mustChange: true, disabled: false,
  name: '', scope: 'globale' as GroupScope, description: '', unlock: true, pick: '',
})

const picks = computed(() =>
  props.kind === 'addTo'
    ? d.value.groups.map((g) => g.name).filter((n) => n !== target)
    : [...d.value.users.map((u) => u.sam), ...d.value.groups.map((g) => g.name).filter((n) => n !== target)],
)

function done(e: string | null, created?: Selection) {
  err.value = e ?? ''
  if (e) return
  if (created) emit('created', created)
  emit('close')
}

function ok() {
  switch (props.kind) {
    case 'newUser': {
      if (f.pwd !== f.pwd2) return void (err.value = 'Les mots de passe ne correspondent pas.')
      const n = { prenom: f.prenom, nom: f.nom, sam: f.sam, ou: f.ou, title: f.title, dept: f.dept, password: f.pwd, mustChange: f.mustChange, enabled: !f.disabled }
      return done(store.run(`Créer l’utilisateur ${f.sam} dans ${f.ou}`, (s, a) => createUser(s, a, n)), { kind: 'user', id: f.sam.trim() })
    }
    case 'newGroup':
      return done(
        store.run(`Créer le groupe ${f.name} (${SCOPE_LABEL[f.scope]})`, (s, a) => createGroup(s, a, { name: f.name, ou: f.ou, scope: f.scope, description: f.description })),
        { kind: 'group', id: f.name.trim() },
      )
    case 'newOU':
      return done(store.run(`Créer l’UO ${f.name} dans ${f.ou}`, (s, a) => createOU(s, a, f.ou, f.name)))
    case 'password':
      if (f.pwd !== f.pwd2) return void (err.value = 'Les mots de passe ne correspondent pas.')
      return done(store.run(`Réinitialiser le mot de passe de ${target}`, (s, a) => resetPassword(s, a, target, f.pwd, f.mustChange, f.unlock)))
    case 'move':
      return done(store.run(`Déplacer ${target} vers ${f.ou}`, (s, a) => moveObject(s, a, props.sel!.kind === 'group' ? 'group' : 'user', target, f.ou)))
    case 'addTo':
      return done(store.run(`Ajouter ${target} au groupe ${f.pick}`, (s, a) => addMember(s, a, f.pick.trim(), target)))
    case 'addMember':
      return done(store.run(`Ajouter ${f.pick} au groupe ${target}`, (s, a) => addMember(s, a, target, f.pick.trim())))
  }
}
const locked = computed(() => !!findUser(d.value, target)?.locked)
</script>

<template>
  <div class="veil" @keydown.esc.stop="emit('close')">
    <div class="dlg">
      <div class="title">{{ TITLES[kind] }}<button class="close" @click="emit('close')">✕</button></div>
      <div class="content">
        <template v-if="kind === 'newUser'">
          <label>Créer dans<select v-model="f.ou"><option v-for="c in containers" :key="c" :value="c">{{ c }}</option></select></label>
          <div class="two">
            <label>Prénom<input v-model="f.prenom" /></label>
            <label>Nom<input v-model="f.nom" /></label>
          </div>
          <label>Nom d’ouverture de session<span class="sam"><input v-model="f.sam" spellcheck="false" />@{{ d.domain }}</span></label>
          <div class="two">
            <label>Fonction<input v-model="f.title" /></label>
            <label>Service<input v-model="f.dept" /></label>
          </div>
          <div class="two">
            <label>Mot de passe<input v-model="f.pwd" type="password" autocomplete="new-password" /></label>
            <label>Confirmer le mot de passe<input v-model="f.pwd2" type="password" autocomplete="new-password" /></label>
          </div>
          <label class="chk"><input v-model="f.mustChange" type="checkbox" />L’utilisateur doit changer le mot de passe à la prochaine ouverture de session</label>
          <label class="chk"><input v-model="f.disabled" type="checkbox" />Le compte est désactivé</label>
        </template>

        <template v-else-if="kind === 'newGroup'">
          <label>Créer dans<select v-model="f.ou"><option v-for="c in containers" :key="c" :value="c">{{ c }}</option></select></label>
          <label>Nom du groupe<input v-model="f.name" spellcheck="false" /></label>
          <fieldset>
            <legend>Étendue du groupe</legend>
            <label v-for="s in (['domaine-local', 'globale', 'universelle'] as GroupScope[])" :key="s" class="chk">
              <input v-model="f.scope" type="radio" :value="s" />{{ SCOPE_LABEL[s] }}
            </label>
          </fieldset>
          <label>Description<input v-model="f.description" /></label>
        </template>

        <template v-else-if="kind === 'newOU'">
          <label>Créer dans<select v-model="f.ou"><option v-for="c in d.ous" :key="c" :value="c">{{ c }}</option></select></label>
          <label>Nom<input v-model="f.name" /></label>
        </template>

        <template v-else-if="kind === 'password'">
          <p class="who">Compte : <b>{{ targetLabel }}</b></p>
          <label>Nouveau mot de passe<input v-model="f.pwd" type="password" autocomplete="new-password" /></label>
          <label>Confirmer le mot de passe<input v-model="f.pwd2" type="password" autocomplete="new-password" /></label>
          <label class="chk"><input v-model="f.mustChange" type="checkbox" />L’utilisateur doit changer le mot de passe à la prochaine ouverture de session</label>
          <label v-if="locked" class="chk"><input v-model="f.unlock" type="checkbox" />Déverrouiller le compte de l’utilisateur</label>
          <p class="hint">Stratégie du domaine : {{ PASSWORD_POLICY }}</p>
        </template>

        <template v-else-if="kind === 'move'">
          <p class="who">Déplacer <b>{{ targetLabel }}</b> vers :</p>
          <select v-model="f.ou" size="10" class="pick"><option v-for="c in containers" :key="c" :value="c">{{ c }}</option></select>
        </template>

        <template v-else>
          <p class="who">{{ kind === 'addTo' ? 'Ajouter' : 'Ajouter au groupe' }} <b>{{ targetLabel }}</b>{{ kind === 'addTo' ? ' au groupe :' : ' :' }}</p>
          <label>Entrez le nom de l’objet à sélectionner<input v-model="f.pick" list="ad-dlg-picks" spellcheck="false" @keydown.enter="ok" /></label>
          <datalist id="ad-dlg-picks"><option v-for="n in picks" :key="n" :value="n" /></datalist>
          <p v-if="kind === 'addMember' && target === DOMAIN_ADMINS" class="hint">Groupe à privilèges : chaque membre a tous les droits sur le domaine.</p>
        </template>

        <p v-if="err" class="err">{{ err }}</p>
      </div>
      <div class="foot">
        <button class="btn primary" @click="ok">OK</button>
        <button class="btn" @click="emit('close')">Annuler</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.veil {
  position: absolute;
  inset: 0;
  background: rgba(20, 28, 40, 0.25);
  display: grid;
  place-items: center;
  z-index: 5;
}
.dlg {
  width: 480px;
  max-width: 94%;
  background: #f6f7f9;
  border: 1px solid #8a94a6;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
}
.title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  background: #fff;
  border-bottom: 1px solid #d5dbe3;
  font-weight: 600;
}
.close {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 0.9rem;
}
.content {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 60vh;
  overflow: auto;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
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
.sam {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #1b2430;
}
.sam input {
  flex: 1;
}
fieldset {
  border: 1px solid #d5dbe3;
  padding: 4px 10px 8px;
  display: flex;
  gap: 14px;
}
legend {
  font-size: 0.74rem;
  color: #44506a;
}
.pick {
  width: 100%;
}
.who {
  margin: 0;
}
.hint {
  margin: 0;
  font-size: 0.72rem;
  color: #64748b;
}
.err {
  margin: 0;
  color: #c92a2a;
  font-size: 0.76rem;
  background: #fff5f5;
  border: 1px solid #ffc9c9;
  padding: 6px 8px;
}
.foot {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding: 8px 12px;
  border-top: 1px solid #d5dbe3;
}
.btn {
  border: 1px solid #b9c2cf;
  background: #fff;
  padding: 4px 14px;
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}
.btn.primary {
  background: #0f6cbd;
  border-color: #0f6cbd;
  color: #fff;
}
</style>
