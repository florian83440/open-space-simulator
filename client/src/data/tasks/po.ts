import type { StoriesTask } from '@/logic/tasks'
import { PO_BACKLOG_SETS, PO_STORY_SETS } from '../quests/po'
import { bank } from './build'

const { composer, ordonner, choisir, trier, raw } = bank('po')

const idx = (id: string) => Number(id.slice(1)) - 1

export const PO_TASKS = [
  // --- Tuto ---
  composer(
    'Ta première user story',
    'Assemble une user story pour le panier persistant. Toutes les pièces ne servent pas.',
    ['En tant que', 'je veux', 'afin de'],
    [
      ['client connecté', 0],
      ['retrouver mon panier sur tous mes appareils', 1],
      ['finir ma commande plus tard', 2],
      ['développeur', null],
      ['changer la couleur du site', null],
    ],
    { tuto: true },
  ),
  ordonner(
    'Prioriser 3 éléments',
    'Classe ces éléments du backlog TechShop par valeur métier.',
    ['Paiement sécurisé', 'Suivi de commande', 'Thème sombre'],
    { tuto: true, ends: ['Plus prioritaire', 'Moins prioritaire'] },
  ),

  // --- Banque historique du prototype (atelier + priorisation) ---
  ...PO_BACKLOG_SETS.map((s) =>
    ordonner('Priorisation du backlog', `${s.brief} Classe par valeur métier.`, [...s.items].sort((a, b) => b.v - a.v).map((i) => i.t), {
      ends: ['Plus prioritaire', 'Moins prioritaire'],
    }),
  ),
  ...PO_STORY_SETS.map((s) =>
    raw<StoriesTask>({
      kind: 'stories',
      titre: 'Atelier user stories',
      consigne: 'Compose 3 user stories cohérentes. Toutes les pièces ne servent pas.',
      brief: s.brief,
      difficulte: 2,
      columns: { role: s.role.map((f) => f.t), action: s.action.map((f) => f.t), benefit: s.benefit.map((f) => f.t) },
      valid: s.valid.map((v) => [idx(v[0]), idx(v[1]), idx(v[2])] as [number, number, number]),
    }),
  ),

  // --- Nouvelles tâches ---
  choisir(
    'Découper une epic',
    'Epic « Suivi de commande » : coche les stories qui en font partie.',
    [
      'Voir l’état de ma commande (préparée, expédiée, livrée)',
      'Recevoir un e-mail à chaque changement d’état',
      'Suivre le colis avec le lien du transporteur',
      'Modifier mon mot de passe',
      'Laisser un avis sur un produit',
    ],
    [0, 1, 2],
    { d: 2 },
  ),
  trier(
    'Trier les demandes',
    'Garde dans le backlog ce qui apporte de la valeur au produit TechShop.',
    ['Garder', 'Rejeter'],
    [
      ['Paiement par carte en un clic', 0],
      ['Mettre le logo en 3D animée sur toutes les pages', 1],
      ['Alerte retour en stock', 0],
      ['Ajouter un mini-jeu de serpent dans le footer', 1],
      ['Comparer deux produits', 0],
    ],
    { d: 2 },
  ),
  trier(
    'Estimer la valeur métier',
    'Estime la valeur de chaque item pour le client TechShop.',
    ['Forte', 'Moyenne', 'Faible'],
    [
      ['Paiement en ligne', 0],
      ['Panier persistant', 0],
      ['Liste d’envies', 1],
      ['Partage d’un produit sur les réseaux', 2],
      ['Filtres par prix', 1],
      ['Animation de Noël sur la page d’accueil', 2],
    ],
    { d: 3 },
  ),
]
