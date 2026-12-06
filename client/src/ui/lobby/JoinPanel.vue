<script setup lang="ts">
import { computed, ref } from 'vue'
import { join, net, prof } from '@/net/client'
import { normalizeCode } from '@/net/protocol'

defineEmits<{ account: [mode: 'login' | 'signup'] }>()

const who = ref<'student' | 'teacher'>('student')
const code = ref('')
const name = ref('')
const password = ref('')
const sent = ref(false)

const canJoin = computed(() => code.value.length === 6 && !!name.value.trim())

function submit() {
  net.error = ''
  if (who.value === 'student') {
    if (!canJoin.value) return
    join(code.value, name.value.trim())
  } else {
    if (!password.value) return
    prof.login(password.value)
  }
  sent.value = true
}
</script>

<template>
  <form class="side panel" @submit.prevent="submit">
    <h2 class="h">Rejoindre une partie</h2>
    <div class="seg" role="tablist" aria-label="Je suis">
      <button type="button" role="tab" :aria-selected="who === 'student'" :class="{ on: who === 'student' }" @click="who = 'student'">Étudiant</button>
      <button type="button" role="tab" :aria-selected="who === 'teacher'" :class="{ on: who === 'teacher' }" @click="who = 'teacher'">Enseignant</button>
    </div>

    <template v-if="who === 'student'">
      <label class="field">Code de la partie
        <input v-model="code" class="code" maxlength="7" placeholder="ABC123" autocomplete="off" spellcheck="false" @input="code = normalizeCode(code)" />
      </label>
      <label class="field">Ton prénom
        <input v-model="name" maxlength="24" placeholder="Prénom (et initiale si besoin)" autocomplete="off" />
      </label>
      <button class="cta" :disabled="!canJoin">Rejoindre l’entreprise</button>
      <div class="warn">
        <b>!</b>
        <span>En invité, ta progression n’est pas gardée d’une séance à l’autre. Les comptes arrivent bientôt
          (<a href="#" @click.prevent="$emit('account', 'signup')">en savoir plus</a>).</span>
      </div>
    </template>

    <template v-else>
      <div class="teacher">
        <span class="t">Espace enseignant</span>
        <span class="muted">Crée la partie, partage le code à la classe, répartis les rôles et suis l’avancement des deux équipes.</span>
        <label class="field">Mot de passe enseignant
          <input v-model="password" type="password" autocomplete="current-password" />
        </label>
      </div>
      <button class="cta" :disabled="!password">Ouvrir l’espace enseignant</button>
    </template>

    <p v-if="net.error" class="err" role="alert">{{ net.error }}</p>
    <p v-else-if="sent && !net.connected" class="muted">Connexion au serveur…</p>
  </form>
</template>

<style scoped>
.code {
  height: 60px !important;
  font-size: 28px !important;
  letter-spacing: 0.4em;
  text-align: center;
  text-transform: uppercase;
}
.teacher {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border: 2px dashed var(--ath-border);
}
.teacher .t {
  font-weight: 600;
}
</style>
