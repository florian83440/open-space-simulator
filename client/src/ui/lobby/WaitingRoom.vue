<script setup lang="ts">
import { computed } from 'vue'
import { getRole } from '@/data/roles'
import { ZONES, zoneOf } from '@/data/teams'
import { leave, net } from '@/net/client'

const me = computed(() => net.me)
const role = computed(() => (me.value?.role ? getRole(me.value.role) : null))
const zone = computed(() => (me.value?.role ? ZONES[zoneOf(me.value.role, me.value.team ?? 'a')] : null))
</script>

<template>
  <div class="lobby-bg">
    <div v-if="me" class="card">
      <p class="code">Partie <b>{{ me.code }}</b> · {{ me.count }} connecté{{ me.count > 1 ? 's' : '' }}</p>
      <h1>Bonjour {{ me.name }}</h1>

      <div v-if="role && zone" class="seat" :style="{ '--c': zone.color }">
        <span class="label">Ton poste chez TechCorp</span>
        <b class="role" :style="{ color: role.color }">{{ role.nom }}</b>
        <span class="zone">{{ zone.nom }}</span>
        <p class="mission">{{ role.mission }}</p>
      </div>
      <p v-else class="wait">L’enseignant prépare les équipes et les rôles…</p>

      <p class="status">
        <span class="dot" :class="{ on: net.connected }" />
        {{ me.status === 'en-cours' ? 'La partie a commencé : ton rôle arrive.' : 'En attente du lancement de la partie.' }}
      </p>
      <p v-if="net.error" class="err">{{ net.error }}</p>
      <button class="ghost" @click="leave">Quitter</button>
    </div>
  </div>
</template>

<style scoped>
.card {
  width: 420px;
}
.code {
  color: var(--ath-muted);
  font-size: 0.8rem;
  margin: 0 0 6px;
}
.code b {
  color: var(--ath-accent);
  letter-spacing: 0.15em;
}
.seat {
  border: 2px solid var(--c);
  padding: 12px 14px;
  margin: 16px 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.label {
  font-size: 0.7rem;
  color: var(--ath-muted);
  text-transform: uppercase;
}
.role {
  font-family: var(--ath-font-title);
  font-size: 1.25rem;
}
.zone {
  color: var(--c);
  font-weight: 700;
}
.mission {
  margin: 6px 0 0;
  font-size: 0.8rem;
  color: var(--ath-muted);
}
.wait {
  margin: 18px 0;
  color: var(--ath-muted);
}
.status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
}
.dot {
  width: 9px;
  height: 9px;
  background: var(--ath-danger);
}
.dot.on {
  background: var(--ath-ok);
}
.ghost {
  margin-top: 14px;
}
</style>
