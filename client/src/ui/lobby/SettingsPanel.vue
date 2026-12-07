<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { DEFAULT_KEYS, FIXED_KEYS, isReservedCode, KEY_ACTIONS, keyLabel, normalizeCode, rebind, type KeyAction } from '@/logic/keys'
import { DEFAULT_AUDIO, useAudioStore } from '@/stores/audio'
import { DEFAULT_SETTINGS, FPS_CHOICES, useSettingsStore } from '@/stores/settings'

// Paramètres (maquette A) : réglages locaux au poste. On modifie un brouillon ; « Appliquer »
// l'enregistre, « Annuler » le jette.

const emit = defineEmits<{ close: [] }>()
const settings = useSettingsStore()
const audio = useAudioStore()

type Tab = 'audio' | 'keys' | 'game'
const tab = ref<Tab>('audio')
const TABS: { id: Tab; label: string }[] = [
  { id: 'audio', label: 'Audio' },
  { id: 'keys', label: 'Commandes' },
  { id: 'game', label: 'Jeu' },
]

const pct = (v: number) => Math.round(v * 100)
function fromStores() {
  return {
    master: pct(audio.master),
    sfx: pct(audio.sfx),
    ambience: pct(audio.ambience),
    bgMute: audio.bgMute,
    ...settings.snapshot(),
  }
}
const draft = reactive(fromStores())

const VOLUMES = [
  { id: 'master', label: 'Volume général', sub: 'Tout le jeu' },
  { id: 'sfx', label: 'Effets', sub: 'Notifications, mails, alertes, réussites' },
  { id: 'ambience', label: 'Ambiance open space', sub: 'Murmure, claviers, téléphones, ventilation' },
] as const

/** Action en attente d'une nouvelle touche, et message si la touche est refusée. */
const listening = ref<KeyAction | null>(null)
const refused = ref('')
const label = (code: string) => keyLabel(code, settings.layout)

function listen(a: KeyAction) {
  listening.value = listening.value === a ? null : a
  refused.value = ''
}
function onKey(e: KeyboardEvent) {
  if (!listening.value) return
  // Capturée avant tout le reste (menu, retour) : la touche sert à la réaffectation.
  e.preventDefault()
  e.stopImmediatePropagation()
  if (e.key === 'Escape') {
    listening.value = null
    return
  }
  const code = normalizeCode(e.code)
  if (!code) return
  if (isReservedCode(code)) {
    refused.value = `${label(code)} est réservée (barre rapide, flèches, F1 ou Échap).`
    return
  }
  settings.learn(code, e.key)
  draft.keys = rebind(draft.keys, listening.value, code)
  listening.value = null
  refused.value = ''
}

function reset() {
  Object.assign(draft, { master: pct(DEFAULT_AUDIO.master), sfx: pct(DEFAULT_AUDIO.sfx), ambience: pct(DEFAULT_AUDIO.ambience), bgMute: DEFAULT_AUDIO.bgMute }, structuredClone(DEFAULT_SETTINGS))
  draft.keys = { ...DEFAULT_KEYS }
  listening.value = null
}
function cancel() {
  emit('close')
}
function apply() {
  audio.apply({ master: draft.master / 100, sfx: draft.sfx / 100, ambience: draft.ambience / 100, bgMute: draft.bgMute })
  settings.apply({ keys: draft.keys, mouseSensitivity: draft.mouseSensitivity, invertY: draft.invertY, keyHints: draft.keyHints, maxFps: draft.maxFps })
  emit('close')
}

onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <section class="settings panel" aria-labelledby="settings-title">
    <header class="head">
      <h2 id="settings-title" class="h">Paramètres</h2>
      <button type="button" class="reset" @click="reset">Réinitialiser par défaut</button>
    </header>
    <div class="tabs" role="tablist">
      <button v-for="t in TABS" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" :class="{ on: tab === t.id }" @click="tab = t.id; listening = null">
        {{ t.label }}
      </button>
    </div>

    <div class="body">
      <template v-if="tab === 'audio'">
        <label v-for="v in VOLUMES" :key="v.id" class="vol">
          <span class="lbl"><b>{{ v.label }}</b><span class="sub">{{ v.sub }}</span></span>
          <input v-model.number="draft[v.id]" type="range" min="0" max="100" />
          <span class="v" :class="{ zero: !draft[v.id] }">{{ draft[v.id] }}%</span>
        </label>
        <div class="trow sep">
          <b>Couper le son quand le jeu est en arrière-plan</b>
          <button type="button" class="toggle" :class="{ on: draft.bgMute }" :aria-pressed="draft.bgMute" @click="draft.bgMute = !draft.bgMute">{{ draft.bgMute ? 'OUI' : 'NON' }}</button>
        </div>
        <p class="note">Le volume d’un canal est multiplié par le volume général. En jeu, la touche {{ label(draft.keys.mute) }} coupe et remet le son.</p>
      </template>

      <template v-else-if="tab === 'keys'">
        <div class="bind head-row label"><span>Action</span><span>Touche</span></div>
        <div v-for="a in KEY_ACTIONS" :key="a.id" class="bind">
          <span>{{ a.label }} <span class="sub">{{ a.group }}</span></span>
          <button type="button" :class="{ listen: listening === a.id }" :aria-label="`Changer la touche : ${a.label}`" @click="listen(a.id)">
            {{ listening === a.id ? '…' : label(draft.keys[a.id]) }}
          </button>
        </div>
        <div v-for="f in FIXED_KEYS" :key="f.keys" class="bind fixed">
          <span>{{ f.label }} <span class="sub">fixe</span></span>
          <span class="key">{{ f.keys }}</span>
        </div>
        <p v-if="refused" class="note err" role="alert">{{ refused }}</p>
        <p class="note">Clique sur une touche puis appuie sur la nouvelle. Échap pour annuler. Une touche déjà prise est échangée.</p>
      </template>

      <template v-else>
        <label class="vol">
          <span class="lbl"><b>Sensibilité de la souris</b><span class="sub">Vitesse du regard</span></span>
          <input v-model.number="draft.mouseSensitivity" type="range" min="1" max="100" />
          <span class="v">{{ draft.mouseSensitivity }}</span>
        </label>
        <div class="trow">
          <b>Inverser l’axe vertical</b>
          <button type="button" class="toggle" :class="{ on: draft.invertY }" :aria-pressed="draft.invertY" @click="draft.invertY = !draft.invertY">{{ draft.invertY ? 'OUI' : 'NON' }}</button>
        </div>
        <div class="trow">
          <span class="lbl"><b>Afficher les aides de touches</b><span class="sub">Rappels « téléphone · se lever » quand on est assis, raccourcis du guide F1</span></span>
          <button type="button" class="toggle" :class="{ on: draft.keyHints }" :aria-pressed="draft.keyHints" @click="draft.keyHints = !draft.keyHints">{{ draft.keyHints ? 'OUI' : 'NON' }}</button>
        </div>
        <div class="trow">
          <span class="lbl"><b>Images par seconde maximum</b><span class="sub">30 soulage les PC chargés (autres logiciels ouverts)</span></span>
          <span class="fps">
            <button v-for="f in FPS_CHOICES" :key="f" type="button" class="toggle" :class="{ on: draft.maxFps === f }" :aria-pressed="draft.maxFps === f" @click="draft.maxFps = f">{{ f || 'MAX' }}</button>
          </span>
        </div>
      </template>
    </div>

    <footer class="foot">
      <button type="button" class="ghost" @click="cancel">Annuler</button>
      <button type="button" class="cta" @click="apply">Appliquer</button>
    </footer>
  </section>
</template>

<style scoped>
.settings {
  position: absolute;
  left: 600px;
  top: 120px;
  width: 660px;
  height: 640px;
  display: flex;
  flex-direction: column;
}
.head {
  padding: 24px 28px 0;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.reset {
  border: none;
  background: transparent;
  color: var(--ath-muted);
  font-size: 12px;
  text-decoration: underline;
}
.tabs {
  padding: 16px 28px 0;
  display: flex;
  border-bottom: 2px solid var(--ath-border);
}
.tabs button {
  height: 44px;
  padding: 0 20px;
  margin-bottom: -2px;
  border: 2px solid transparent;
  background: transparent;
  color: #c9ced4;
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 16px;
  text-transform: uppercase;
}
.tabs button.on {
  background: var(--ath-accent);
  border-color: var(--ath-accent);
  color: var(--ath-ink);
}
.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px 28px;
}
.foot {
  padding: 16px 28px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  border-top: 2px solid var(--ath-border);
}
.foot .ghost {
  height: 46px;
  padding: 0 20px;
}
.foot .cta {
  height: 46px;
  font-size: 16px;
  padding: 0 24px;
}
.vol {
  display: grid;
  grid-template-columns: 220px 1fr 56px;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.vol input {
  width: 100%;
  accent-color: var(--ath-accent);
}
.lbl {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
b {
  font-weight: 600;
}
.v {
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 16px;
  text-align: right;
}
.v.zero {
  color: var(--ath-dim);
}
.sub {
  font-size: 11px;
  color: var(--ath-dim);
}
.trow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}
.trow.sep {
  padding-top: 16px;
  border-top: 1px solid #2e343d;
}
.toggle {
  flex: none;
  width: 64px;
  height: 30px;
  border: 2px solid var(--ath-border);
  background: transparent;
  color: var(--ath-muted);
  font-weight: 700;
  font-size: 12px;
}
.toggle.on {
  background: var(--ath-accent);
  border-color: var(--ath-accent);
  color: var(--ath-ink);
}
.bind {
  display: grid;
  grid-template-columns: 1fr 150px;
  align-items: center;
  min-height: 38px;
  padding-left: 12px;
  margin-bottom: 4px;
}
.bind:nth-child(odd) {
  background: rgba(255, 255, 255, 0.03);
}
.bind.head-row {
  background: none;
  min-height: 0;
  padding-bottom: 8px;
}
.bind.head-row span:last-child {
  text-align: center;
}
.bind button {
  height: 34px;
  border: 2px solid var(--ath-border);
  background: #0b0d10;
  color: var(--ath-text);
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 15px;
}
.bind button:hover {
  border-color: var(--ath-muted);
}
.bind button.listen {
  border-color: var(--ath-accent);
  background: rgba(245, 184, 61, 0.2);
  color: var(--ath-accent);
}
.bind.fixed {
  color: var(--ath-muted);
}
.bind .key {
  text-align: center;
  font-family: var(--ath-font-title);
  font-weight: 700;
  color: var(--ath-dim);
}
.note {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--ath-muted);
  line-height: 1.5;
}
.note.err {
  color: var(--ath-danger);
}
.fps {
  display: flex;
  gap: 6px;
}
</style>
