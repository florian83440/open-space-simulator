<script setup lang="ts">
import { computed } from 'vue'
import { getRole } from '@/data/roles'
import { POINTS, STAGES, type Stage } from '@/logic/project'
import { useProjectStore } from '@/stores/project'

const project = useProjectStore()

/** Colonnes du tableau (on ne montre pas « à venir ») ; l'anomalie de prod reste dans sa colonne. */
const COLS = STAGES.filter((s) => s.id !== 'attente')
const COLOR: Record<Stage, string> = {
  attente: '#adb5bd', besoin: '#e8590c', spec: '#9333ea', pret: '#3b5bdb', valide: '#1a9e6b', livre: '#2b8a3e', incident: '#e03131',
}
const visible = computed(() => project.myLots.filter((l) => project.stages[l.id] !== 'attente'))
const waiting = computed(() => project.myLots.length - visible.value.length)
const pct = computed(() => Math.round(project.progress * 100))
</script>

<template>
  <div class="pb">
    <div class="top">
      <div class="kpi">
        <small>Score de l’équipe</small><b>{{ project.score }}</b>
      </div>
      <div class="kpi">
        <small>Lots en production</small><b>{{ project.delivered }} / {{ project.myLots.length }}</b>
      </div>
      <div class="kpi">
        <small>Chiffre d’affaires</small><b>+{{ project.income }} pts/min</b>
      </div>
      <div class="kpi wide">
        <small>Avancement du projet TechShop</small>
        <div class="bar"><i :style="{ width: pct + '%' }" /></div>
        <span class="pct">{{ pct }} %</span>
      </div>
    </div>

    <p class="rule">
      Pas d’objectif imposé : votre équipe avance à son rythme. Chaque étape franchie rapporte des points, et chaque lot en
      production rapporte en continu. Une anomalie en production fait perdre {{ -POINTS.incident }} points et coupe les revenus du lot.
    </p>

    <div class="cols">
      <div v-for="c in COLS" :key="c.id" class="col">
        <div class="ch" :style="{ borderColor: COLOR[c.id] }">
          {{ c.label }}
          <small v-if="c.role">→ {{ getRole(c.role).court }}</small>
        </div>
        <div v-for="l in visible.filter((x) => project.stages[x.id] === c.id)" :key="l.id" class="card" :style="{ borderLeftColor: COLOR[c.id] }">
          <b>{{ l.key }}</b> {{ l.titre }}
          <small>{{ l.epic }} · valeur {{ l.valeur }}</small>
          <small v-if="project.bugs[l.id]" class="bug">Anomalie {{ project.bugs[l.id] }}</small>
        </div>
      </div>
    </div>
    <p v-if="waiting" class="muted">{{ waiting }} autre(s) demande(s) du client arriveront quand les specs en cours seront publiées.</p>

    <h3>Fil d’activité</h3>
    <div v-if="!project.feed.length" class="muted">Rien pour l’instant : la première demande du client attend le BA.</div>
    <div v-for="(f, i) in project.feed.slice(0, 14)" :key="i" class="feed">
      <span class="at">{{ f.at }}</span>
      <span v-if="f.role" class="who" :style="{ background: getRole(f.role).color }">{{ getRole(f.role).court }}</span>
      <span class="txt">{{ f.text }}</span>
      <b v-if="f.pts" :class="{ neg: f.pts < 0 }">{{ f.pts > 0 ? '+' : '' }}{{ f.pts }}</b>
    </div>
  </div>
</template>

<style scoped>
.pb {
  padding: 18px 22px 26px;
  color: #1b2430;
}
.top {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.kpi {
  background: #f3f5f8;
  border: 1px solid #e3e8ef;
  padding: 8px 12px;
  min-width: 120px;
}
.kpi small {
  display: block;
  color: #64748b;
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.kpi b {
  font-size: 1.15rem;
  color: #0e7f74;
}
.kpi.wide {
  flex: 1;
  min-width: 220px;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  column-gap: 10px;
}
.kpi.wide small {
  grid-column: 1 / -1;
}
.bar {
  height: 10px;
  background: #e3e8ef;
}
.bar i {
  display: block;
  height: 100%;
  background: #12b5a6;
}
.pct {
  font-weight: 700;
}
.rule {
  font-size: 0.78rem;
  color: #44506a;
  margin: 12px 0;
}
.cols {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}
.ch {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  border-bottom: 3px solid;
  padding-bottom: 4px;
  margin-bottom: 6px;
  display: flex;
  justify-content: space-between;
  gap: 4px;
}
.ch small {
  color: #64748b;
  font-weight: 600;
}
.card {
  background: #fff;
  border: 1px solid #e3e8ef;
  border-left: 4px solid;
  padding: 6px 8px;
  font-size: 0.76rem;
  margin-bottom: 6px;
}
.card small {
  display: block;
  color: #64748b;
}
.card .bug {
  color: #c92a2a;
  font-weight: 700;
}
.muted {
  color: #64748b;
  font-size: 0.78rem;
}
h3 {
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  margin: 18px 0 6px;
}
.feed {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 0.78rem;
  padding: 4px 0;
  border-bottom: 1px solid #eef1f5;
}
.at {
  color: #8a94a6;
  width: 72px;
  flex: none;
}
.who {
  color: #fff;
  font-size: 0.66rem;
  font-weight: 800;
  padding: 1px 5px;
}
.txt {
  flex: 1;
}
.feed b {
  color: #0e7f74;
}
.feed b.neg {
  color: #c92a2a;
}
</style>
