<script setup lang="ts">
import { computed, ref } from 'vue'
import { personForRole } from '@/data/people'
import { useGameStore } from '@/stores/game'
import Icon from '../../../Icon.vue'
import Avatar from '../common/Avatar.vue'
import Backlog from './Backlog.vue'
import Board from './Board.vue'
import CreateIssue from './CreateIssue.vue'
import IssueModal from './IssueModal.vue'

const game = useGameStore()
const view = ref<'board' | 'backlog'>('board')
const openKey = ref<string | null>(null)
const creating = ref(false)
const me = computed(() => personForRole(game.roleId))
</script>

<template>
  <div class="jira">
    <header class="top">
      <span class="logo"><Icon name="board" :size="16" /></span>
      <b class="product">Jira</b>
      <nav>
        <span>Vos tâches</span><span class="on">Projets</span><span>Filtres</span><span>Tableaux de bord</span>
      </nav>
      <button class="create" @click="creating = true">+ Créer</button>
      <span class="spacer" />
      <label class="search"><Icon name="search" :size="14" /><input placeholder="Rechercher" /></label>
      <Avatar :name="me.name" :color="me.color" :size="28" />
    </header>

    <div class="main">
      <aside class="side">
        <div class="project">
          <span class="pav">TS</span>
          <div><b>TechShop</b><small>Projet logiciel</small></div>
        </div>
        <div class="group">PLANIFICATION</div>
        <button :class="{ on: view === 'backlog' }" @click="view = 'backlog'"><Icon name="list" :size="16" />Backlog</button>
        <button :class="{ on: view === 'board' }" @click="view = 'board'"><Icon name="board" :size="16" />Tableau</button>
        <div class="group">DÉVELOPPEMENT</div>
        <button disabled><Icon name="code" :size="16" />Code</button>
        <button disabled><Icon name="git" :size="16" />Livraisons</button>
        <div class="group" />
        <button disabled><Icon name="settings" :size="16" />Paramètres du projet</button>
      </aside>
      <section class="content">
        <div class="crumbs">Projets / TechShop</div>
        <Board v-if="view === 'board'" @open="openKey = $event" />
        <Backlog v-else @open="openKey = $event" />
      </section>
    </div>

    <IssueModal v-if="openKey" :issue-key="openKey" @close="openKey = null" />
    <CreateIssue v-if="creating" @close="creating = false" @created="openKey = $event" />
  </div>
</template>

<style scoped>
.jira {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #172b4d;
  font-family: -apple-system, 'Segoe UI', system-ui, sans-serif;
  font-size: 0.82rem;
  position: relative;
}
.top {
  height: 50px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 14px;
  border-bottom: 1px solid #dfe1e6;
  flex: none;
}
.logo {
  width: 26px;
  height: 26px;
  background: #0c66e4;
  color: #fff;
  border-radius: 5px;
  display: grid;
  place-items: center;
}
.product {
  font-size: 1rem;
  margin-right: 8px;
}
nav {
  display: flex;
  gap: 2px;
}
nav span {
  padding: 6px 10px;
  border-radius: 3px;
  color: #44546f;
  font-weight: 500;
}
nav span.on {
  color: #0c66e4;
  box-shadow: inset 0 -3px 0 #0c66e4;
}
.create {
  background: #0c66e4;
  color: #fff;
  border: none;
  border-radius: 3px;
  padding: 6px 12px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.spacer {
  flex: 1;
}
.search {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 1px solid #dfe1e6;
  border-radius: 3px;
  padding: 0 8px;
  height: 30px;
  color: #626f86;
}
.search input {
  border: none;
  outline: none;
  font: inherit;
  width: 150px;
}
.main {
  flex: 1;
  display: flex;
  min-height: 0;
}
.side {
  width: 230px;
  background: #f7f8f9;
  border-right: 1px solid #dfe1e6;
  padding: 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: none;
}
.project {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 6px 12px;
}
.project small {
  display: block;
  color: #626f86;
}
.pav {
  width: 30px;
  height: 30px;
  border-radius: 4px;
  background: #e2b203;
  color: #172b4d;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 0.72rem;
}
.group {
  font-size: 0.66rem;
  font-weight: 700;
  color: #626f86;
  padding: 12px 8px 4px;
}
.side button {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border: none;
  background: none;
  border-radius: 3px;
  font: inherit;
  color: #44546f;
  cursor: pointer;
  text-align: left;
}
.side button:hover:not(:disabled) {
  background: #ebecf0;
}
.side button.on {
  background: #e9f2ff;
  color: #0c66e4;
  font-weight: 600;
}
.side button:disabled {
  opacity: 0.55;
  cursor: default;
}
.content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 14px 20px 0;
}
.crumbs {
  color: #626f86;
  margin-bottom: 4px;
}
</style>

<style>
/* Éléments partagés par les vues Jira (composants fonctionnels). */
.jira-type {
  width: 16px;
  height: 16px;
  border-radius: 3px;
  color: #fff;
  font-size: 9px;
  display: inline-grid;
  place-items: center;
  flex: none;
}
.jira-prio {
  font-weight: 800;
  font-size: 0.9rem;
  width: 14px;
  text-align: center;
  flex: none;
}
.jira-lozenge {
  display: inline-block;
  font-size: 0.66rem;
  font-weight: 700;
  text-transform: uppercase;
  border-radius: 3px;
  padding: 1px 5px;
  background: #dfe1e6;
  color: #44546f;
  white-space: nowrap;
}
.jira-lozenge.progress,
.jira-lozenge.review {
  background: #cce0ff;
  color: #0055cc;
}
.jira-lozenge.done {
  background: #baf3db;
  color: #216e4e;
}
.jira-points {
  background: #dfe1e6;
  border-radius: 10px;
  padding: 0 7px;
  font-size: 0.7rem;
  color: #44546f;
  flex: none;
}
.jira-epic {
  font-size: 0.68rem;
  border-radius: 3px;
  padding: 1px 6px;
  color: #172b4d;
  white-space: nowrap;
}
</style>
