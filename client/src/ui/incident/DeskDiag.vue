<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { islandName, islandStatus } from '@/logic/network/floor'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'
import Icon from '@/ui/Icon.vue'
import CommandPrompt from '@/ui/pc/apps/cmd/CommandPrompt.vue'

// Le support dépanne au poste d'un utilisateur : constat physique (câble, voyants) et invite de
// commandes du poste. Ce qu'il voit découle de la vraie configuration du switch de production.

const game = useGameStore()
const inc = useIncidentStore()
const island = computed(() => game.deskDiag)
const status = computed(() => (island.value === null ? null : islandStatus(inc.sw, island.value)))
const link = computed(() => status.value?.symptom !== 'cable')

function ran() {
  if (island.value !== null) Promise.resolve(inc.tested(island.value)).catch(() => {})
}
function close() {
  game.deskDiag = null
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && game.deskDiag !== null) {
    e.stopPropagation()
    close()
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div v-if="island !== null && status" class="diag" role="dialog" aria-label="Dépannage réseau du poste">
    <header class="bar">
      <Icon name="monitor" />
      <strong>Dépannage réseau — poste de l’{{ islandName(island).toLowerCase() }}</strong>
      <span class="grow" />
      <button class="close" title="Fermer (Échap)" @click="close">✕</button>
    </header>
    <div class="body">
      <aside class="checks">
        <h3>Constat sur place</h3>
        <ul>
          <li><b>Câble réseau du poste :</b> bien enfiché dans la prise murale et dans l’ordinateur.</li>
          <li>
            <b>Voyant de la carte réseau :</b>
            <span :class="link ? 'on' : 'off'">{{ link ? 'allumé (lien présent)' : 'éteint (pas de lien)' }}</span>
          </li>
          <li><b>Switch de l’îlot (sous le bureau) :</b> alimenté, les postes de l’îlot y sont branchés.</li>
        </ul>
        <p class="muted">
          Teste avec l’invite de commandes (ipconfig, ping la passerelle, un serveur, Internet), puis compare avec d’autres
          postes : la même panne ailleurs ? Les portables en Wi-Fi fonctionnent-ils ? Note tes constats dans le ticket GLPI.
        </p>
      </aside>
      <main class="term">
        <CommandPrompt :status="status" :host="`PC-ILOT${island + 1}`" @ran="ran" />
      </main>
    </div>
  </div>
</template>

<style scoped>
.diag {
  position: fixed;
  inset: 6% 8%;
  z-index: 38;
  background: var(--panel);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  color: var(--text);
  font-family: var(--font);
  pointer-events: auto;
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border);
}
.grow {
  flex: 1;
}
.close {
  background: none;
  border: 1px solid var(--border);
  color: var(--text);
  width: 30px;
  height: 26px;
  cursor: pointer;
}
.body {
  flex: 1;
  display: grid;
  grid-template-columns: 300px 1fr;
  min-height: 0;
}
.checks {
  padding: 14px;
  border-right: 1px solid var(--border);
  font-size: 13px;
  overflow: auto;
}
.checks h3 {
  margin: 0 0 8px;
  font-size: 14px;
}
.checks ul {
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.on {
  color: #40c057;
}
.off {
  color: #ff6b6b;
}
.muted {
  color: var(--muted);
}
.term {
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.term > * {
  flex: 1;
}
</style>
