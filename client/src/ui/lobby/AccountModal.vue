<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

// Fenêtre Connexion / Inscription (maquette A). Les comptes (progression gardée d'une séance à
// l'autre) ne sont pas encore en service : la fenêtre présente ce qu'ils apporteront, rien n'est envoyé.

const props = defineProps<{ mode: 'login' | 'signup' }>()
const emit = defineEmits<{ mode: [mode: 'login' | 'signup']; close: [] }>()
const dialog = ref<HTMLElement | null>(null)

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopImmediatePropagation()
    emit('close')
  }
}
onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  void nextTick(() => dialog.value?.querySelector<HTMLElement>('button.on')?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div ref="dialog" class="dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <div class="top">
        <h2 id="account-title" class="h">Ton compte</h2>
        <button type="button" class="ghost close" aria-label="Fermer" @click="emit('close')">✕</button>
      </div>
      <div class="seg">
        <button type="button" :class="{ on: props.mode === 'login' }" @click="emit('mode', 'login')">Connexion</button>
        <button type="button" :class="{ on: props.mode === 'signup' }" @click="emit('mode', 'signup')">Inscription</button>
      </div>

      <div class="soon"><b>Bientôt</b><span>Les comptes ne sont pas encore ouverts. En attendant, rejoins la partie en invité avec ton prénom.</span></div>

      <fieldset disabled>
        <div v-if="props.mode === 'signup'" class="two">
          <label class="field">Prénom<input autocomplete="off" /></label>
          <label class="field">Classe<input placeholder="1re STI2D" autocomplete="off" /></label>
        </div>
        <label class="field">Identifiant ou e-mail<input autocomplete="off" /></label>
        <label class="field">Mot de passe<input type="password" autocomplete="off" /></label>
        <span v-if="props.mode === 'login'" class="forgot">Mot de passe oublié ?</span>
        <button type="button" class="cta">{{ props.mode === 'signup' ? 'Créer mon compte' : 'Se connecter' }}</button>
      </fieldset>

      <div class="keep">
        <span class="t">Avec un compte, tu garderas :</span>
        <span>■ ton niveau et ton XP · ■ ton rôle · ■ ton inventaire · ■ ton historique de parties</span>
      </div>
      <button type="button" class="guest" @click="emit('close')">Continuer en invité</button>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  background: rgba(5, 6, 8, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 5;
}
.dialog {
  width: 460px;
  padding: 28px;
  background: #0e1114;
  border: 2px solid var(--ath-accent);
  box-shadow: 6px 6px 0 rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.close {
  width: 36px;
  height: 36px !important;
  padding: 0;
}
.soon {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(96, 165, 250, 0.1);
  border: 1px solid rgba(96, 165, 250, 0.4);
  color: #c9ced4;
  line-height: 1.5;
  font-size: 12px;
}
.soon b {
  color: var(--ath-info);
}
fieldset {
  margin: 0;
  padding: 0;
  border: none;
  display: flex;
  flex-direction: column;
  gap: 16px;
  opacity: 0.55;
}
fieldset .field input {
  height: 42px;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.forgot {
  align-self: flex-end;
  font-size: 12px;
  color: var(--ath-accent);
}
fieldset .cta {
  height: 54px;
  font-size: 18px;
}
.keep {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 12px;
  border-top: 1px solid #2e343d;
  color: var(--ath-muted);
  font-size: 12px;
  line-height: 1.5;
}
.keep .t {
  color: var(--ath-text);
  font-weight: 600;
}
.guest {
  border: none;
  background: transparent;
  color: var(--ath-muted);
  font-size: 12px;
  text-decoration: underline;
}
</style>
