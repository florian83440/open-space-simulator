<script setup lang="ts">
// Encart compte (haut-droite). Les comptes ne sont pas encore en service : on joue en invité.
defineEmits<{ open: [mode: 'login' | 'signup'] }>()
</script>

<template>
  <div class="account panel">
    <div class="av" aria-hidden="true">?</div>
    <div class="who">
      <span class="label">Non connecté</span>
      <span class="name">Invité</span>
    </div>
    <button type="button" class="ghost" @click="$emit('open', 'login')">Se connecter</button>
    <button type="button" class="signup" @click="$emit('open', 'signup')">Créer un compte</button>
  </div>
</template>

<style scoped>
.account {
  position: absolute;
  right: 32px;
  top: 28px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 8px 8px 12px;
}
.av {
  width: 32px;
  height: 32px;
  background: var(--ath-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: var(--ath-muted);
}
.who {
  display: flex;
  flex-direction: column;
  margin-right: 6px;
}
.name {
  font-weight: 600;
}
button {
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 600;
}
.signup {
  border: 2px solid var(--ath-accent);
  background: var(--ath-accent);
  color: var(--ath-ink);
  font-weight: 700;
}
</style>
