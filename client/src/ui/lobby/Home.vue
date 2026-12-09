<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { net, probeServer } from '@/net/client'
import AccountBox from './AccountBox.vue'
import AccountModal from './AccountModal.vue'
import JoinPanel from './JoinPanel.vue'
import SettingsPanel from './SettingsPanel.vue'
import SoloPanel from './SoloPanel.vue'
import CampaignPanel from './CampaignPanel.vue'
import openspace from '@/assets/lobby-openspace.jpg'

// Écran de connexion « menu de jeu » (docs/Pack_maquettes_OpenSpace/Connexion_A_menu.html) :
// titre et menu à gauche, panneau du choix au centre, compte en haut à droite, barre d'état en bas.

type Menu = 'join' | 'campaign' | 'solo' | 'settings'
const MENU: { id: Menu; label: string; hint?: string }[] = [
  { id: 'join', label: 'Rejoindre une partie', hint: 'code classe' },
  { id: 'campaign', label: 'Campagne', hint: 'missions guidées' },
  { id: 'solo', label: 'Jouer en solo', hint: 'test, sans serveur' },
  { id: 'settings', label: 'Paramètres' },
]
const menu = ref<Menu>('join')
const auth = ref<'login' | 'signup' | null>(null)
const navEl = ref<HTMLElement | null>(null)
const VERSION = __APP_VERSION__

// Calque maquetté en 1600×900, mis à l'échelle de la fenêtre comme l'ATH.
const REF_W = 1600
const REF_H = 900
const size = ref({ w: window.innerWidth, h: window.innerHeight })
const onResize = () => (size.value = { w: window.innerWidth, h: window.innerHeight })
const layer = computed(() => {
  const { w, h } = size.value
  const k = Math.min(1.5, Math.max(0.55, Math.min(w / REF_W, h / REF_H)))
  return { width: `${w / k}px`, height: `${h / k}px`, transform: `scale(${k})` }
})

// État du serveur (pastille de la barre du bas), vérifié régulièrement.
const server = ref<'?' | 'on' | 'off'>('?')
let timer = 0
async function check() {
  server.value = (await probeServer()) ? 'on' : 'off'
}

function select(id: Menu) {
  menu.value = id
}
/** ↑ / ↓ parcourent le menu (hors saisie), Échap revient à « Rejoindre ». */
function onKey(e: KeyboardEvent) {
  if (auth.value) return // la fenêtre du compte gère ses touches
  const typing = (e.target as HTMLElement | null)?.closest('input, textarea, select')
  if (e.key === 'Escape' && menu.value !== 'join') {
    menu.value = 'join'
    return
  }
  if (typing || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
  e.preventDefault()
  const i = MENU.findIndex((m) => m.id === menu.value)
  const next = MENU[(i + (e.key === 'ArrowDown' ? 1 : MENU.length - 1)) % MENU.length]!
  menu.value = next.id
  navEl.value?.querySelector<HTMLButtonElement>(`[data-menu="${next.id}"]`)?.focus()
}

onMounted(() => {
  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKey)
  void check()
  timer = window.setInterval(check, 10000)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKey)
  clearInterval(timer)
})
</script>

<template>
  <div class="mscreen">
    <div class="bg" aria-hidden="true"><img :src="openspace" alt="" /></div>
    <div class="veil" aria-hidden="true" />

    <div class="layer" :style="layer">
      <AccountBox @open="auth = $event" />

      <div class="left">
        <div class="title">
          <h1 class="logo">OPEN SPACE<br /><span>SIMULATOR</span></h1>
          <p class="tagline">TechCorp · projet TechShop · lycée Saint-Exupéry</p>
        </div>
        <nav ref="navEl" aria-label="Menu principal">
          <button v-for="m in MENU" :key="m.id" :data-menu="m.id" :class="{ on: menu === m.id }" :aria-current="menu === m.id ? 'page' : undefined" @click="select(m.id)">
            <span class="mk" />{{ m.label }}<span v-if="m.hint" class="hint">{{ m.hint }}</span>
          </button>
        </nav>
      </div>

      <JoinPanel v-if="menu === 'join'" @account="auth = $event" />
      <CampaignPanel v-else-if="menu === 'campaign'" />
      <SoloPanel v-else-if="menu === 'solo'" />
      <SettingsPanel v-else @close="menu = 'join'" />

      <footer class="bottom">
        <div class="status">
          <span>v{{ VERSION }}</span>
          <span class="srv" :class="server">
            <i />{{ server === 'on' ? 'Serveur en ligne' : server === 'off' ? 'Serveur injoignable (le solo reste possible)' : 'Recherche du serveur…' }}
          </span>
          <span v-if="net.connected && server !== 'on'" class="srv on"><i />Connecté</span>
        </div>
        <div class="keys">
          <span><kbd>Entrée</kbd> Valider</span>
          <span><kbd>↑ ↓</kbd> Naviguer</span>
          <span><kbd>Échap</kbd> Retour</span>
        </div>
      </footer>

      <AccountModal v-if="auth" :mode="auth" @mode="auth = $event" @close="auth = null" />
    </div>
  </div>
</template>

<style scoped>
.mscreen {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #1b1f25;
  color: var(--ath-text);
  font-family: var(--ath-font);
  font-size: 13px;
}
/* Fond : l'open space du jeu, en lent travelling (« caméra lente »). */
.bg {
  position: absolute;
  inset: 0;
}
.bg img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform-origin: 70% 50%;
  animation: pan 70s ease-in-out infinite alternate;
}
@keyframes pan {
  from {
    transform: scale(1.04) translate(0, 0);
  }
  to {
    transform: scale(1.14) translate(-3%, -1.5%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .bg img {
    animation: none;
  }
}
.veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(8, 10, 12, 0.92) 0%, rgba(8, 10, 12, 0.75) 38%, rgba(8, 10, 12, 0.2) 70%);
}
.layer {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
}
.left {
  position: absolute;
  left: 72px;
  top: 72px;
  width: 440px;
  display: flex;
  flex-direction: column;
  gap: 40px;
}
.title {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.logo {
  margin: 0;
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 64px;
  line-height: 0.95;
  letter-spacing: 0.02em;
}
.logo span {
  color: var(--ath-accent);
}
.tagline {
  margin: 0;
  color: var(--ath-muted);
}
nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
nav button {
  height: 56px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  gap: 14px;
  border: 2px solid var(--ath-border);
  background: rgba(12, 14, 17, 0.6);
  color: var(--ath-text);
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 20px;
  text-align: left;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
}
nav .mk {
  width: 10px;
  height: 10px;
}
nav .hint {
  margin-left: auto;
  font-family: var(--ath-font);
  font-size: 11px;
  font-weight: 500;
  color: var(--ath-dim);
  text-transform: none;
  letter-spacing: 0;
}
nav button:hover {
  border-color: var(--ath-muted);
}
nav button.on,
nav button:focus-visible {
  background: var(--ath-accent);
  border-color: var(--ath-accent);
  color: var(--ath-ink);
  outline: none;
}
nav button.on .mk,
nav button:focus-visible .mk {
  background: var(--ath-ink);
}
nav button.on .hint,
nav button:focus-visible .hint {
  color: #3a2a00;
}
.bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 48px;
  padding: 0 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(8, 10, 12, 0.85);
  border-top: 2px solid var(--ath-border);
  font-size: 12px;
  color: var(--ath-muted);
}
.status,
.keys {
  display: flex;
  gap: 20px;
  align-items: center;
}
.keys {
  gap: 18px;
}
.srv {
  display: flex;
  align-items: center;
  gap: 6px;
}
.srv i {
  width: 8px;
  height: 8px;
  background: var(--ath-dim);
}
.srv.on i {
  background: var(--ath-ok);
}
.srv.off i {
  background: var(--ath-danger);
}
kbd {
  padding: 2px 6px;
  background: rgba(255, 255, 255, 0.12);
  color: var(--ath-text);
  font-family: inherit;
}
</style>

<style>
/* Éléments communs aux panneaux de l'écran de connexion (maquette A). */
.mscreen button {
  font-family: inherit;
  cursor: pointer;
}
.mscreen button:disabled {
  cursor: default;
  opacity: 0.45;
}
.mscreen input {
  font-family: inherit;
}
.mscreen input::placeholder {
  color: var(--ath-dim);
}
.mscreen a {
  color: var(--ath-accent);
}
.mscreen .panel {
  background: rgba(12, 14, 17, 0.92);
  border: 2px solid var(--ath-border);
  box-shadow: var(--ath-shadow);
}
.mscreen .side {
  position: absolute;
  left: 600px;
  top: 236px;
  width: 440px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.mscreen .h {
  margin: 0;
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 24px;
  text-transform: uppercase;
}
.mscreen .label {
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ath-muted);
}
.mscreen .field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--ath-muted);
}
.mscreen .field input {
  height: 46px;
  padding: 0 14px;
  border: 2px solid var(--ath-border);
  background: #0b0d10;
  color: var(--ath-text);
  font-size: 14px;
  outline: none;
}
.mscreen .field input:focus {
  border-color: var(--ath-accent);
}
.mscreen .seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.mscreen .seg button {
  height: 48px;
  border: 2px solid var(--ath-border);
  background: transparent;
  color: #c9ced4;
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 17px;
}
.mscreen .seg button.on {
  background: var(--ath-accent);
  border-color: var(--ath-accent);
  color: var(--ath-ink);
}
.mscreen .cta {
  height: 60px;
  border: none;
  background: var(--ath-accent);
  color: var(--ath-ink);
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 20px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  box-shadow: var(--ath-shadow);
}
.mscreen .ghost {
  height: 40px;
  border: 2px solid var(--ath-border);
  background: transparent;
  color: var(--ath-text);
  font-weight: 600;
}
.mscreen .ghost:hover:not(:disabled) {
  border-color: var(--ath-muted);
}
.mscreen .warn {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(245, 184, 61, 0.1);
  border: 1px solid rgba(245, 184, 61, 0.35);
  line-height: 1.5;
  color: #c9ced4;
}
.mscreen .warn b {
  color: var(--ath-accent);
}
.mscreen .err {
  margin: 0;
  color: var(--ath-danger);
}
.mscreen .muted {
  margin: 0;
  color: var(--ath-muted);
  line-height: 1.5;
}
</style>
