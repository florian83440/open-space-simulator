<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { DEVICE_LABEL } from '@/logic/network/interventions'
import { useGameStore } from '@/stores/game'
import { useNetworkStore } from '@/stores/network'
import Icon from '@/ui/Icon.vue'
import FirewallPanel from './FirewallPanel.vue'
import SwitchPanel from './SwitchPanel.vue'
import IncidentTicket from '@/ui/incident/IncidentTicket.vue'
import { useIncidentStore } from '@/stores/incident'
import { FLOOR_SWITCH } from '@/logic/network/floor'
import { productionTarget, trainingTarget } from './switchTarget'

// Intervention sur place à la baie réseau : bon d'intervention à gauche, équipement à droite.
// Clôture unique → score sans correction.

const game = useGameStore()
const net = useNetworkStore()
const device = computed(() => game.equipment)
const iv = computed(() => net.current)
const here = computed(() => !!iv.value && iv.value.device === device.value)
const confirming = ref(false)

// Deux switchs dans la baie : celui des bons d'intervention (atelier) et celui de production de
// l'open space, que seul l'Admin dépanne lors d'un incident réseau.
const inc = useIncidentStore()
const canProd = computed(() => game.roleId === 'admin')
const prod = ref(canProd.value && !!inc.current)
const showProd = computed(() => device.value === 'switch' && canProd.value && prod.value)
const training = trainingTarget()
const target = computed(() => (showProd.value ? productionTarget() : training))

function submit() {
  if (!confirming.value) return void (confirming.value = true)
  confirming.value = false
  net.submit()
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && game.equipment) {
    e.stopPropagation()
    net.close()
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div v-if="device" class="equip" role="dialog" :aria-label="DEVICE_LABEL[device]">
    <header class="bar">
      <Icon :name="device === 'switch' ? 'terminal' : 'shield'" />
      <strong>{{ DEVICE_LABEL[device] }}</strong>
      <span class="muted">Salle serveurs · baie réseau R01</span>
      <div v-if="device === 'switch' && canProd" class="tabs">
        <button :class="{ on: !prod }" @click="prod = false">Atelier · {{ training.sw.value.running.hostname }}</button>
        <button :class="{ on: prod }" @click="prod = true">
          Production · {{ FLOOR_SWITCH }}<i v-if="inc.current" class="alert">incident</i>
        </button>
      </div>
      <span class="grow" />
      <button class="close" title="Fermer (Échap)" @click="net.close()">✕</button>
    </header>
    <div class="body">
      <aside v-if="showProd" class="order">
        <h3><Icon name="alert" :size="15" /> Incident réseau</h3>
        <IncidentTicket compact />
      </aside>
      <aside v-else class="order">
        <h3><Icon name="ticket" :size="15" /> Bon d’intervention</h3>
        <template v-if="iv">
          <p class="title">{{ iv.titre }}</p>
          <p class="meta">
            Demandé par {{ iv.requester }} · urgence {{ iv.urgency }}<br />
            Ticket GLPI n° {{ net.mine.ticketId }} · {{ DEVICE_LABEL[iv.device] }}
          </p>
          <pre class="ticket">{{ iv.ticket }}</pre>
          <p v-if="!here" class="warn">Ce bon concerne l’autre équipement de la baie ({{ DEVICE_LABEL[iv.device] }}).</p>
          <div v-if="net.mine.result" class="result">
            <b>Intervention clôturée</b>
            <span>{{ net.mine.result.detail }}</span>
            <span class="pts">+{{ net.mine.result.pts }} pts</span>
            <button class="primary" @click="net.next()">Bon d’intervention suivant</button>
          </div>
          <template v-else-if="here">
            <p v-if="confirming" class="warn">Une seule clôture possible : tout est fait et vérifié ?</p>
            <div class="actions">
              <button v-if="confirming" class="ghost" @click="confirming = false">Pas encore</button>
              <button class="primary" @click="submit">{{ confirming ? 'Oui, clôturer' : 'Clôturer l’intervention' }}</button>
            </div>
          </template>
        </template>
        <p v-else class="muted">Aucune intervention ne t’est assignée : tu peux consulter l’équipement.</p>
      </aside>
      <main class="device">
        <SwitchPanel v-if="device === 'switch'" :key="showProd ? 'prod' : 'atelier'" :target="target" />
        <FirewallPanel v-else />
      </main>
    </div>
  </div>
</template>

<style scoped>
.equip {
  position: fixed;
  inset: 0;
  z-index: 38;
  background: rgba(10, 13, 18, 0.95);
  display: flex;
  flex-direction: column;
  color: var(--text);
  font-family: var(--font);
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  background: var(--panel);
  border-bottom: 1px solid var(--border);
}
.tabs {
  display: flex;
  gap: 4px;
  margin-left: 12px;
}
.tabs button {
  background: var(--panel-2);
  color: var(--text);
  border: 1px solid var(--border);
  padding: 4px 10px;
  cursor: pointer;
  display: flex;
  gap: 6px;
  align-items: center;
}
.tabs button.on {
  background: var(--accent);
  color: var(--accent-ink);
}
.alert {
  font-style: normal;
  background: #c42b1c;
  color: #fff;
  font-size: 11px;
  padding: 0 5px;
}
.grow {
  flex: 1;
}
.muted {
  color: var(--muted);
}
.close {
  background: none;
  border: 1px solid var(--border);
  color: var(--text);
  width: 30px;
  height: 26px;
  cursor: pointer;
}
.close:hover {
  background: #c42b1c;
}
.body {
  flex: 1;
  display: grid;
  grid-template-columns: 320px 1fr;
  min-height: 0;
}
.order {
  background: var(--panel);
  border-right: 1px solid var(--border);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: auto;
  font-size: 13px;
}
.order h3 {
  font: 600 14px var(--font-title);
  display: flex;
  gap: 6px;
  align-items: center;
}
.title {
  font-weight: 700;
  font-size: 15px;
}
.meta {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}
.ticket {
  white-space: pre-wrap;
  font: 13px/1.5 var(--font);
  background: var(--panel-2);
  border-left: 3px solid var(--accent);
  padding: 10px;
}
.warn {
  color: #f5b83d;
}
.actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
.primary,
.ghost {
  border: 0;
  border-radius: var(--radius);
  padding: 8px 12px;
  font-weight: 600;
  cursor: pointer;
}
.primary {
  background: var(--accent);
  color: var(--accent-ink);
}
.ghost {
  background: var(--panel-2);
  color: var(--text);
}
.result {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--panel-2);
  padding: 12px;
  border: 1px solid var(--border);
}
.pts {
  color: var(--accent);
  font-size: 20px;
  font-weight: 700;
}
.device {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
