<script setup lang="ts">
import { useWorkstationStore } from '@/stores/workstation'

const ws = useWorkstationStore()
</script>

<template>
  <div class="specs">
    <h3>Rédaction de spécifications</h3>
    <input v-model="ws.specTitle" placeholder="Titre du projet / de l'appel d'offres…" />
    <textarea
      v-model="ws.specText"
      placeholder="Décris le besoin, les règles de gestion, les cas d'usage, les critères d'acceptation…"
    />
  </div>
</template>

<style scoped>
.specs {
  padding: 14px;
}
h3 {
  font-size: 1.02rem;
  margin-bottom: 10px;
}
input,
textarea {
  width: 100%;
  border: 1px solid #d6dce6;
  border-radius: 7px;
  font: inherit;
}
input {
  padding: 9px 11px;
  margin-bottom: 8px;
}
textarea {
  min-height: 44vh;
  padding: 11px;
  resize: vertical;
  line-height: 1.5;
}
</style>
