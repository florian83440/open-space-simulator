<script setup lang="ts">
import { computed, type Component } from 'vue'
import { appForOs, appsForRole, getPcApp, type PcAppId } from '@/data/workstation'
import { useGameStore } from '@/stores/game'
import Icon from '../Icon.vue'
import LinuxPanel from './LinuxPanel.vue'
import Taskbar from './Taskbar.vue'
import Window from './Window.vue'
import WorkApp from './apps/work/WorkApp.vue'
import VsCode from './apps/code/VsCode.vue'
import Confluence from './apps/confluence/Confluence.vue'
import Glpi from './apps/glpi/Glpi.vue'
import Jira from './apps/jira/Jira.vue'
import Outlook from './apps/outlook/Outlook.vue'
import Siem from './apps/siem/Siem.vue'
import Supervision from './apps/supervision/Supervision.vue'
import Tests from './apps/tests/Tests.vue'
import Pipelines from './apps/pipelines/Pipelines.vue'
import Guide from './apps/guide/Guide.vue'
import SqlClient from './apps/sql/SqlClient.vue'
import CmdApp from './apps/cmd/CmdApp.vue'
import AdConsole from './apps/ad/AdConsole.vue'
import NoNetwork from './NoNetwork.vue'
import { useIncidentStore } from '@/stores/incident'

const APP_COMPONENTS: Record<PcAppId, Component> = {
  work: WorkApp,
  outlook: Outlook,
  jira: Jira,
  confluence: Confluence,
  code: VsCode,
  tests: Tests,
  pipelines: Pipelines,
  glpi: Glpi,
  supervision: Supervision,
  siem: Siem,
  guide: Guide,
  sql: SqlClient,
  cmd: CmdApp,
  ad: AdConsole,
}

/** Applis qui passent par le réseau : elles ne s'ouvrent pas sur un poste sans réseau. */
const NETWORK_APPS: readonly PcAppId[] = ['outlook', 'jira', 'confluence', 'pipelines', 'tests', 'sql', 'glpi', 'ad', 'supervision', 'siem']

const game = useGameStore()
const incident = useIncidentStore()
const blocked = computed(() => !!app.value && incident.offline && NETWORK_APPS.includes(app.value.id))
/** Poste Linux (Admin, Support, Cyber) ou Windows (équipes projet). */
const linux = computed(() => game.pcOs === 'linux')
const app = computed(() => {
  const a = getPcApp(game.pcApp)
  return a && appForOs(a, game.pcOs)
})
/** Seuls les outils du métier du joueur sont installés sur son poste. */
const apps = computed(() => appsForRole(game.roleId).map((a) => appForOs(a, game.pcOs)))
/** Même bureau sur le portable, présenté dans un cadre d'ordinateur portable. */
const laptop = computed(() => game.device === 'laptop')
</script>

<template>
  <div class="backdrop">
    <div class="pc" :class="{ laptop }">
      <div class="bar">
        <span class="title">
          <Icon :name="laptop ? 'laptop' : 'monitor'" :size="16" />
          {{ laptop ? `Ordinateur portable — ${game.seat?.place ?? ''}` : 'Poste informatique' }} — {{ game.role.nom }}
        </span>
        <span class="quit" @click="game.closePC()">{{ laptop ? 'Fermer le portable' : 'Quitter le poste' }}</span>
      </div>
      <div v-if="linux" class="os linux">
        <LinuxPanel :app="app" :offline="incident.offline" @home="game.openApp(null)" />
        <div class="desktop">
          <div class="dock">
            <span
              v-for="a in apps"
              :key="a.id"
              class="dapp"
              :class="{ on: app?.id === a.id }"
              :data-app="a.id"
              :title="a.nom"
              @click="game.openApp(a.id)"
            >
              <span class="glyph" :style="{ background: a.tint }"><Icon :name="a.icon" :size="22" /></span>
            </span>
          </div>
          <div class="stage">
            <!-- Vue d'ensemble (Activités) quand aucune fenêtre n'est ouverte -->
            <div v-if="!app" class="grid">
              <div v-for="a in apps" :key="a.id" class="tile" @click="game.openApp(a.id)">
                <span class="glyph" :style="{ background: a.tint }"><Icon :name="a.icon" :size="30" /></span>
                <span class="label">{{ a.nom }}</span>
              </div>
            </div>
            <Window v-else :title="app.nom" :app="app.id" :icon="app.icon" linux @close="game.openApp(null)" @minimize="game.openApp(null)">
              <NoNetwork v-if="blocked" :app="app.nom" />
              <component :is="APP_COMPONENTS[app.id]" v-else />
            </Window>
          </div>
        </div>
      </div>
      <div v-else class="os">
        <div class="desktop">
          <div class="icons">
            <div v-for="a in apps" :key="a.id" class="shortcut" :data-app="a.id" @click="game.openApp(a.id)">
              <span class="glyph" :style="{ background: a.tint }"><Icon :name="a.icon" :size="26" /></span>
              <span class="label">{{ a.nom }}</span>
            </div>
          </div>
          <Window v-if="app" :title="app.nom" :app="app.id" :icon="app.icon" @close="game.openApp(null)" @minimize="game.openApp(null)">
            <NoNetwork v-if="blocked" :app="app.nom" />
            <component :is="APP_COMPONENTS[app.id]" v-else />
          </Window>
        </div>
        <Taskbar :app="app" :offline="incident.offline" @home="game.openApp(null)" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  background: rgba(6, 10, 16, 0.45);
  display: grid;
  place-items: center;
  pointer-events: auto;
  cursor: auto;
}
.pc {
  width: 98vw;
  height: 98vh;
  min-width: 320px;
  background: #f3f5f9;
  color: #1b2430;
  border-radius: 0;
  box-shadow: 0 20px 70px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.pc.laptop {
  width: 96vw;
  height: 94vh;
  border: 14px solid #1b1d21;
  border-bottom-width: 24px;
  border-radius: 12px 12px 3px 3px;
  /* Socle alu du portable */
  box-shadow: 0 16px 0 -2px #a3abb4, 0 30px 70px rgba(0, 0, 0, 0.55);
}
@media (max-width: 820px) {
  .pc {
    width: 96vw;
    height: 92vh;
  }
}
.bar {
  height: 40px;
  background: #e7ebf2;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-bottom: 1px solid #d6dce6;
}
.title {
  font-weight: 600;
  font-size: 0.86rem;
  flex: 1;
  display: flex;
  align-items: center;
  gap: 7px;
}
.quit {
  height: 28px;
  padding: 0 10px;
  border-radius: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  font-size: 0.78rem;
  white-space: nowrap;
  flex: 0 0 auto;
}
.quit:hover {
  background: #e03131;
  color: #fff;
}
.os {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.desktop {
  flex: 1;
  position: relative;
  background: linear-gradient(135deg, #0b2a5e, #1763c9 55%, #2aa0d8);
  padding: 0;
  overflow: hidden;
}
/* Les icônes remplissent des colonnes de haut en bas, puis passent à la colonne suivante :
   elles ne glissent jamais sous la barre des tâches, même sur le petit écran du portable. */
.icons {
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-flow: column wrap;
  align-content: flex-start;
  gap: 2px 4px;
  padding: 10px 5px;
}
.icons .shortcut {
  width: 94px;
}
.shortcut {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 10px 4px;
  border-radius: 0;
  cursor: pointer;
  color: #fff;
  text-align: center;
  border: 1px solid transparent;
}
.shortcut:hover {
  background: rgba(255, 255, 255, 0.14);
  border-color: rgba(255, 255, 255, 0.2);
}
.glyph {
  width: 46px;
  height: 46px;
  border-radius: 3px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.3);
}
.label {
  font-size: 0.68rem;
  text-shadow: 0 1px 2px #0009;
}

/* ---- Bureau Linux (façon GNOME) : barre du haut, dock à gauche, vue d'ensemble ---- */
.linux .desktop {
  display: flex;
  background:
    radial-gradient(circle at 78% 30%, rgba(18, 181, 166, 0.35), transparent 45%),
    radial-gradient(circle at 20% 85%, rgba(53, 132, 228, 0.3), transparent 50%),
    linear-gradient(160deg, #1d2127, #2d333b 60%, #22262b);
}
.dock {
  flex: none;
  width: 58px;
  margin: 8px 0 8px 6px;
  padding: 6px 0;
  background: rgba(20, 22, 26, 0.82);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  overflow-y: auto;
}
.dapp {
  position: relative;
  padding: 3px;
  border-radius: 10px;
  cursor: pointer;
}
.dapp:hover {
  background: rgba(255, 255, 255, 0.14);
}
.dapp.on::before {
  content: '';
  position: absolute;
  left: -5px;
  top: 50%;
  width: 4px;
  height: 4px;
  margin-top: -2px;
  border-radius: 50%;
  background: #fff;
}
.linux .glyph {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  border: none;
  color: #fff;
}
.stage {
  flex: 1;
  position: relative;
  min-width: 0;
  overflow: hidden;
}
.grid {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, 112px);
  justify-content: center;
  align-content: center;
  gap: 18px 10px;
  padding: 24px;
  overflow-y: auto;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 4px;
  border-radius: 14px;
  cursor: pointer;
  color: #fff;
  text-align: center;
}
.tile:hover {
  background: rgba(255, 255, 255, 0.12);
}
.tile .glyph {
  width: 58px;
  height: 58px;
  border-radius: 14px;
}
.tile .label {
  font-size: 0.74rem;
}
</style>
