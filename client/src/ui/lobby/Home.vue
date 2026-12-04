<script setup lang="ts">
import { ref } from 'vue'
import { join, net, prof } from '@/net/client'
import { normalizeCode } from '@/net/protocol'

const tab = ref<'etudiant' | 'prof'>('etudiant')
const code = ref('')
const name = ref('')
const password = ref('')

function submitJoin() {
  if (normalizeCode(code.value).length === 6 && name.value.trim()) join(normalizeCode(code.value), name.value.trim())
}
function submitProf() {
  if (password.value) prof.login(password.value)
}
function solo() {
  net.online = false
  net.screen = 'jeu'
}
</script>

<template>
  <div class="lobby-bg">
    <div class="card">
      <h1>OPEN SPACE <span>SIMULATOR</span></h1>
      <p class="sub">TechCorp · projet TechShop · lycée Saint-Exupéry</p>

      <div class="tabs">
        <button :class="{ on: tab === 'etudiant' }" @click="tab = 'etudiant'">Étudiant</button>
        <button :class="{ on: tab === 'prof' }" @click="tab = 'prof'">Enseignant</button>
      </div>

      <form v-if="tab === 'etudiant'" @submit.prevent="submitJoin">
        <label>Code de la partie
          <input v-model="code" class="code" maxlength="7" placeholder="ABC123" autocomplete="off" @input="code = normalizeCode(code)" />
        </label>
        <label>Ton prénom
          <input v-model="name" maxlength="24" placeholder="Prénom (et initiale si besoin)" autocomplete="off" />
        </label>
        <button class="go" :disabled="code.length !== 6 || !name.trim()">Rejoindre l’entreprise</button>
      </form>

      <form v-else @submit.prevent="submitProf">
        <label>Mot de passe enseignant
          <input v-model="password" type="password" autocomplete="current-password" />
        </label>
        <button class="go" :disabled="!password">Ouvrir l’espace enseignant</button>
      </form>

      <p v-if="net.error" class="err">{{ net.error }}</p>
      <p v-else-if="!net.connected && (code || password)" class="muted">Connexion au serveur…</p>

      <button class="solo" @click="solo">Jouer en solo (test, sans serveur)</button>
    </div>
  </div>
</template>

<style>
.lobby-bg {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 30% 20%, #1d2430, #0b0d11 70%);
  color: var(--ath-text);
  font-family: var(--ath-font);
  overflow: auto;
}
.lobby-bg .card {
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-border);
  box-shadow: var(--ath-shadow);
  padding: 28px 32px;
}
.lobby-bg h1 {
  font-family: var(--ath-font-title);
  font-size: 1.7rem;
  margin: 0;
  letter-spacing: 0.06em;
}
.lobby-bg h1 span {
  color: var(--ath-accent);
}
.lobby-bg .sub,
.lobby-bg .muted {
  color: var(--ath-muted);
  margin: 4px 0 18px;
  font-size: 0.8rem;
}
.lobby-bg button {
  font: inherit;
  cursor: pointer;
}
.lobby-bg button:disabled {
  opacity: 0.45;
  cursor: default;
}
.lobby-bg .go {
  background: var(--ath-accent);
  color: var(--ath-ink);
  border: 2px solid var(--ath-accent);
  padding: 9px 14px;
  font-weight: 700;
}
.lobby-bg .ghost {
  background: transparent;
  color: var(--ath-text);
  border: 2px solid var(--ath-border);
  padding: 7px 12px;
}
.lobby-bg .danger {
  background: transparent;
  color: var(--ath-danger);
  border: 2px solid var(--ath-danger);
  padding: 7px 12px;
}
.lobby-bg .err {
  color: var(--ath-danger);
  margin: 12px 0 0;
}
.lobby-bg input,
.lobby-bg select {
  font: inherit;
  background: #0b0d11;
  color: var(--ath-text);
  border: 2px solid var(--ath-border);
  padding: 7px 9px;
}
.lobby-bg input:focus,
.lobby-bg select:focus {
  outline: none;
  border-color: var(--ath-accent);
}
</style>

<style scoped>
.card {
  width: 380px;
}
.tabs {
  display: flex;
  margin-bottom: 16px;
}
.tabs button {
  flex: 1;
  background: transparent;
  color: var(--ath-muted);
  border: 2px solid var(--ath-border);
  padding: 7px;
}
.tabs button.on {
  color: var(--ath-ink);
  background: var(--ath-accent);
  border-color: var(--ath-accent);
  font-weight: 700;
}
form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.78rem;
  color: var(--ath-muted);
}
.code {
  font-size: 1.5rem;
  letter-spacing: 0.3em;
  text-align: center;
  text-transform: uppercase;
}
.solo {
  margin-top: 22px;
  width: 100%;
  background: none;
  border: none;
  color: var(--ath-dim);
  text-decoration: underline;
  font-size: 0.75rem;
}
</style>
