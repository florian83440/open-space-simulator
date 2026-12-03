<script setup lang="ts">
import { computed } from 'vue'
import { personForRole } from '@/data/people'
import { getRole } from '@/data/roles'
import { CHAIN, PROJECT, ROLE_INTRO, SUPPORT_ROLES } from '@/data/tasks'
import { appsForRole } from '@/data/workstation'
import { useGameStore } from '@/stores/game'
import { useTasksStore } from '@/stores/tasks'
import Icon from '../../../Icon.vue'

const emit = defineEmits<{ start: [] }>()
const game = useGameStore()
const tasks = useTasksStore()
const intro = computed(() => ROLE_INTRO[game.roleId])
const me = computed(() => personForRole(game.roleId))
const tools = computed(() => appsForRole(game.roleId).filter((a) => a.id !== 'work'))
const aside = computed(() => SUPPORT_ROLES.map((id) => getRole(id)))
</script>

<template>
  <div class="intro" :style="{ '--rc': game.role.color }">
    <div class="head">
      <span class="badge">{{ game.role.court }}</span>
      <div>
        <small>Bienvenue, {{ me.name }}</small>
        <h1>{{ game.role.nom }}</h1>
      </div>
    </div>
    <p class="pres">{{ intro.presentation }}</p>

    <section>
      <h3>Ta place dans l’équipe</h3>
      <p class="muted">{{ intro.place }}</p>
      <div class="chain">
        <template v-for="(id, k) in CHAIN" :key="id">
          <span class="node" :class="{ me: id === game.roleId, client: id === 'client' }" :style="id !== 'client' ? { '--c': getRole(id).color } : {}">
            {{ id === 'client' ? 'Client' : getRole(id).court }}
          </span>
          <span v-if="k < CHAIN.length - 1" class="arrow">→</span>
        </template>
      </div>
      <div class="aside">
        <span v-for="r in aside" :key="r.id" class="node small" :class="{ me: r.id === game.roleId }" :style="{ '--c': r.color }">{{ r.court }}</span>
        <span class="muted">en appui de toute la chaîne (organisation, infrastructure, sécurité)</span>
      </div>
      <div class="io">
        <div><b>Tu reçois</b>{{ intro.recoit }}</div>
        <div><b>Tu produis</b>{{ intro.produit }}</div>
      </div>
    </section>

    <section>
      <h3>Tes outils</h3>
      <div class="tools">
        <span v-for="t in tools" :key="t.id" class="tool"><i :style="{ background: t.tint }"><Icon :name="t.icon" :size="15" /></i>{{ t.nom }}</span>
      </div>
    </section>

    <section>
      <h3>Ce qui t’attend</h3>
      <p class="muted">
        Projet de l’équipe : <b>{{ PROJECT.name }}</b> — {{ PROJECT.pitch }}<br />
        L’équipe construit l’API PHP de la boutique, lot par lot. Chaque lot passe par tout le monde : demande du client → spec du
        BA → story du PO → code PHP du Dev → recette de la QA → mise en production par le DevOps. Si un maillon manque ou se
        trompe, le lot n’avance pas, ou le client trouve l’erreur en production. Pas d’objectif du jour : plus le projet avance,
        plus l’équipe marque de points, et chaque lot en production en rapporte en continu.<br />
        L’onglet « Entraînement » propose aussi des exercices du métier. Bloqué ? Le bouton
        <span class="kbd">? Que faire</span> en haut de l’écran (touche F1) te rappelle les actions à faire.
      </p>
    </section>

    <button class="go" @click="tasks.start(); emit('start')">C’est parti ›</button>
  </div>
</template>

<style scoped>
.intro {
  max-width: 760px;
  padding: 22px 26px 30px;
  color: #1b2430;
}
.head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 12px;
}
.badge {
  min-width: 52px;
  padding: 0 8px;
  height: 52px;
  background: var(--rc);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 1rem;
}
.head small {
  color: #64748b;
}
h1 {
  font-size: 1.4rem;
}
.pres {
  font-size: 0.95rem;
  line-height: 1.6;
  border-left: 3px solid var(--rc);
  padding-left: 12px;
  margin-bottom: 16px;
}
section {
  margin-bottom: 16px;
}
h3 {
  font-size: 0.74rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #44506a;
  margin-bottom: 6px;
}
.muted {
  color: #4a5568;
  font-size: 0.84rem;
  line-height: 1.6;
}
.chain {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 8px 0;
}
.node {
  border: 2px solid var(--c, #8a94a6);
  color: #1b2430;
  padding: 4px 10px;
  font-weight: 700;
  font-size: 0.8rem;
  background: #fff;
}
.node.client {
  border-style: dashed;
}
.node.me {
  background: var(--c);
  color: #fff;
}
.node.small {
  padding: 2px 8px;
}
.arrow {
  color: #8a94a6;
}
.aside {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}
.io {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  font-size: 0.82rem;
}
.io div {
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  padding: 8px 10px;
}
.io b {
  display: block;
  font-size: 0.7rem;
  text-transform: uppercase;
  color: #64748b;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tool {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.84rem;
  font-weight: 600;
  border: 1px solid #e3e8ef;
  padding: 4px 10px 4px 4px;
}
.tool i {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  color: #fff;
}
.kbd {
  border: 1px solid #c3ccd9;
  padding: 0 5px;
  font-size: 0.78rem;
  white-space: nowrap;
}
.go {
  background: #12b5a6;
  color: #042b27;
  border: none;
  padding: 10px 22px;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
</style>
