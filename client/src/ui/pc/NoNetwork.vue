<script setup lang="ts">
import Icon from '../Icon.vue'

/** Ce qu'affiche une appli réseau quand le poste n'a plus de réseau. */
defineProps<{ app: string }>()
</script>

<template>
  <div class="nonet">
    <Icon name="alert" :size="40" />
    <h3>Aucun accès réseau</h3>
    <p>{{ app }} ne parvient pas à joindre le serveur.</p>
    <ul>
      <li>Les autres postes de l'îlot ont-ils le même problème ?</li>
      <li>Préviens le support informatique (va le voir ou appelle-le) : il diagnostiquera la panne.</li>
      <li>En attendant, les outils locaux (VS Code, invite de commandes, guide) restent utilisables.</li>
    </ul>
    <small>Code d'erreur : ERR_NETWORK_UNREACHABLE</small>
  </div>
</template>

<style scoped>
.nonet {
  height: 100%;
  min-height: 300px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  color: #3a4250;
  background: #f4f5f7;
  text-align: center;
}
.nonet :deep(svg) {
  color: #c0392b;
}
h3 {
  margin: 0;
  font-size: 1.2rem;
}
p {
  margin: 0;
}
ul {
  text-align: left;
  font-size: 0.85rem;
  max-width: 460px;
  margin: 8px 0;
}
small {
  color: #8a93a3;
}
</style>
