<script setup lang="ts">
import { GLPI_TICKETS, type GlpiStatus } from '@/data/workstation'

const STATUS_CLASS: Record<GlpiStatus, string> = { Résolu: 'ok', 'En cours': 'wip', Nouveau: 'new' }
</script>

<template>
  <div class="glpi">
    <table>
      <thead>
        <tr><th>Ticket</th><th>Objet</th><th>Priorité</th><th>Statut</th></tr>
      </thead>
      <tbody>
        <tr v-for="t in GLPI_TICKETS" :key="t.id">
          <td>{{ t.id }}</td>
          <td>{{ t.t }}</td>
          <td>{{ t.p }}</td>
          <td><span class="status" :class="STATUS_CLASS[t.s]">{{ t.s }}</span></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.glpi {
  padding: 12px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}
th,
td {
  border-bottom: 1px solid #e3e8ef;
  padding: 7px 9px;
  text-align: left;
}
td {
  color: #1b2430;
}
th {
  color: #64748b;
  font-size: 0.7rem;
  text-transform: uppercase;
}
.status {
  font-size: 0.68rem;
  font-weight: 700;
  border-radius: 999px;
  padding: 2px 8px;
}
.ok {
  background: #e4f5ea;
  color: #0f7b3e;
}
.wip {
  background: #fff3cf;
  color: #8a6100;
}
.new {
  background: #dbe7ff;
  color: #143c7a;
}
</style>
