<script setup lang="ts">
import { computed } from 'vue'
import type { RoleId } from '@/data/roles'
import { getPcApp } from '@/data/workstation'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'
import SpecWorkshop from './SpecWorkshop.vue'
import StoryWorkshop from './StoryWorkshop.vue'
import RelayHint from './RelayHint.vue'

const game = useGameStore()
const project = useProjectStore()
const todo = computed(() => project.todoFor(game.roleId))
/** Lots de l'équipe en cours, pour voir qui attend qui. */
const team = computed(() => project.myLots.filter((l) => !['attente', 'livre'].includes(project.stages[l.id]!) && !project.superseded(l.id)))

/** Comment le rôle fait avancer le projet (la forme, jamais la réponse). */
const HOW: Partial<Record<RoleId, string[]>> = {
  dev: [
    'Lis la story dans Jira (contrat : fichier et signature) et les règles dans la spec Confluence. Un doute ? Va voir le BA.',
    'Écris la fonction en PHP dans VS Code, enregistre (Ctrl+S), essaie-la dans le terminal : php -r "var_dump(maFonction(…));"',
    'Pas de squelette ? Crée le fichier de la story (Explorateur › « + Fichier »). Une évolution ? Modifie la fonction existante sans casser ce qui marchait.',
    'La fonction existe déjà (bug, anomalie, évolution) ? Elle ne fait pas encore ce que dit la spec : lance composer test, lis le cas rouge, puis relis la règle concernée.',
    'composer test joue les recettes publiées par la QA. Valide (commit) sur main : le pipeline se lance tout seul.',
  ],
  qa: [
    'Dès qu’une spec est publiée, ouvre l’appli Tests › Recette des lots et écris tes cas : entrées → résultat attendu, d’après la spec.',
    'Publie la recette dans le dépôt (le pipeline la jouera), puis exécute-la sur le code du Dev.',
    'Tout est vert ? Valide la recette. Un cas échoue ? Déclare l’anomalie au Dev (Jira).',
  ],
  dba: [
    'Dès qu’une spec est publiée, ouvre Base de données : chaque lot a un besoin de données (quelles lignes, quelles colonnes, dans quel ordre).',
    'Explore les tables, écris ta requête et exécute-la sur la base de développement (Ctrl+Entrée). Pense aux cas limites : NULL, lignes absentes, statuts.',
    'Publie la requête dans le dépôt (sql/) : le lot ne part pas en production sans elle, et le pipeline l’exécute à chaque commit (job requetes-sql). En production, le client vérifie les lignes sur ses propres données.',
  ],
  devops: [
    'Surveille les pipelines : chaque commit lance php -l, les recettes de la QA et les requêtes SQL du DBA.',
    'Ne mets en production qu’une version dont la recette est validée par la QA : le client vérifie chaque lot livré.',
    'Une anomalie en production ? Retour arrière possible depuis les environnements, puis correction par le Dev.',
  ],
}
const SUPPORT: Partial<Record<RoleId, string>> = {
  sm: 'Tu fais tourner l’équipe : regarde le tableau du projet, repère qui est bloqué (une spec qui attend, une anomalie ouverte, une recette rouge) et organise les échanges (daily, réunions dans Outlook).',
  support: 'Tu aides les utilisateurs : leurs tickets arrivent dans GLPI. Diagnostique, résous ce qui est de ton niveau, escalade le reste à l’Admin avec un suivi clair.',
  admin: 'Tu tiens l’infrastructure : serveurs de recette et de production (Supervision), incidents et demandes (GLPI). Tes tâches projet arrivent dans une prochaine version.',
  cyber: 'Tu protèges le SI et le code livré : alertes dans le SIEM, incidents dans GLPI. La revue sécurité du code arrive dans une prochaine version.',
}
</script>

<template>
  <SpecWorkshop v-if="game.roleId === 'ba'" />
  <StoryWorkshop v-else-if="game.roleId === 'po'" />
  <div v-else class="mw">
    <h2>Mon travail sur le projet</h2>
    <template v-if="HOW[game.roleId]">
      <ol class="how">
        <li v-for="(h, i) in HOW[game.roleId]" :key="i">{{ h }}</li>
      </ol>
      <h3>À faire maintenant</h3>
      <div v-if="!todo.length" class="muted">Rien pour l’instant : regarde le tableau du projet pour voir où en sont les autres.</div>
      <div v-for="t in todo" :key="t.lot.id" class="todo">
        <div class="row">
          <span><b>{{ t.lot.key }}</b> {{ t.text }}</span>
          <button @click="game.openApp(t.app)">Ouvrir {{ getPcApp(t.app)?.nom }}</button>
        </div>
        <RelayHint :lot-id="t.lot.id" />
      </div>
    </template>
    <p v-else class="support">{{ SUPPORT[game.roleId] }}</p>
    <h3>Où en est l’équipe</h3>
    <div v-for="l in team" :key="l.id" class="lot">
      <span><b>{{ l.key }}</b> {{ l.titre }} · <i>{{ project.stageInfo(project.stages[l.id]!).label }}</i></span>
      <RelayHint :lot-id="l.id" />
    </div>
  </div>
</template>

<style scoped>
.mw {
  padding: 18px 22px 26px;
  color: #1b2430;
  max-width: 860px;
}
h2 {
  font-size: 1.15rem;
  margin: 4px 0 10px;
}
h3 {
  font-size: 0.82rem;
  color: #0e7f74;
  margin: 18px 0 8px;
}
.how {
  font-size: 0.84rem;
  color: #44506a;
  padding-left: 18px;
  line-height: 1.5;
}
.muted {
  color: #64748b;
  font-size: 0.8rem;
}
.todo {
  border: 1px solid #e3e8ef;
  padding: 8px 10px;
  margin-bottom: 6px;
  font-size: 0.84rem;
}
.todo .row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.lot {
  font-size: 0.8rem;
  color: #44506a;
  padding: 4px 0;
  border-bottom: 1px dashed #e3e8ef;
}
.todo button {
  background: #12b5a6;
  border: none;
  font: inherit;
  font-weight: 700;
  color: #042b27;
  padding: 5px 12px;
  cursor: pointer;
}
.support {
  font-size: 0.86rem;
  color: #44506a;
  line-height: 1.5;
}
</style>
