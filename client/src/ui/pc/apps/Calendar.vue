<script setup lang="ts">
import { DAY_HOURS, MEETING_TYPES } from '@/data/workstation'
import { useWorkstationStore } from '@/stores/workstation'

const ws = useWorkstationStore()
</script>

<template>
  <div class="calendar">
    <h3>Emploi du temps — Journée</h3>
    <div class="controls">
      <span>Type :</span>
      <select v-model="ws.meetType">
        <option v-for="t in MEETING_TYPES" :key="t">{{ t }}</option>
      </select>
      <span>— clique une heure pour planifier, re-clique pour retirer.</span>
    </div>
    <div class="rows">
      <div v-for="h in DAY_HOURS" :key="h" class="row">
        <span class="hour">{{ h }}h</span>
        <button class="slot" :class="{ busy: ws.calendar[h] }" @click="ws.toggleSlot(h)">
          {{ ws.calendar[h] || '— libre —' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar {
  padding: 14px;
}
h3 {
  font-size: 1.02rem;
  margin-bottom: 10px;
}
.controls {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 4px 0 12px;
  flex-wrap: wrap;
  font-size: 0.82rem;
  color: #475569;
}
select {
  font: inherit;
  padding: 5px 9px;
  border-radius: 6px;
  border: 1px solid #d6dce6;
  background: #fff;
}
.rows {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-width: 460px;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.hour {
  width: 40px;
  color: #64748b;
  font-size: 0.82rem;
  font-weight: 600;
}
.slot {
  flex: 1;
  text-align: left;
  background: #eef2f7;
  border: 1px solid #d6dce6;
  border-radius: 7px;
  padding: 7px 11px;
  font-size: 0.8rem;
  cursor: pointer;
  color: #8a94a6;
  font-family: inherit;
}
.slot.busy {
  background: #dbe7ff;
  border-color: #1763c9;
  color: #143c7a;
  font-weight: 600;
}
</style>
