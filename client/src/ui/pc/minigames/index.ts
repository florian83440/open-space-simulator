import type { Component } from 'vue'
import type { RoleId } from '@/data/roles'
import PoWorkspace from './po/PoWorkspace.vue'

/** Mini-jeu de l'app « Mon poste », par rôle. Ajouter ici les mini-jeux des autres métiers. */
export const MINIGAMES: Partial<Record<RoleId, Component>> = {
  po: PoWorkspace,
}
