import { defineStore } from 'pinia'
import { ref } from 'vue'

// Pages Confluence. Le contenu est du HTML produit par l'éditeur du jeu (contenteditable).
// ⚠ Quand les pages seront partagées par le serveur (V4), il faudra le nettoyer (DOMPurify)
// avant affichage chez les autres joueurs.

export interface DocPage {
  id: string
  title: string
  parent: string | null
  author: string
  updatedAt: string
  html: string
}

const seed = (): DocPage[] => [
  {
    id: 'home', title: 'Espace projet TechShop', parent: null, author: 'Claire Martin', updatedAt: 'Ven. 17:30',
    html: `<p>Bienvenue dans l'espace documentaire du projet <strong>TechShop</strong>.</p>
<h2>Liens utiles</h2><ul><li>Backlog et tableau : Jira, projet <strong>TS</strong></li><li>Incidents et demandes : GLPI</li><li>Code : dépôt <code>techshop-front</code></li></ul>
<h2>Équipe</h2><table><tr><th>Rôle</th><th>Personne</th></tr><tr><td>Product Owner</td><td>Hugo Petit</td></tr><tr><td>Scrum Master</td><td>Inès Moreau</td></tr><tr><td>Business Analyst</td><td>Léa Bernard</td></tr><tr><td>Développeur</td><td>Karim Benali</td></tr><tr><td>QA</td><td>Julie Roux</td></tr></table>`,
  },
  { id: 'specs', title: 'Spécifications', parent: 'home', author: 'Léa Bernard', updatedAt: 'Jeu. 11:02', html: '<p>Spécifications fonctionnelles, une page par fonctionnalité.</p>' },
  {
    id: 'spec-panier', title: 'SPEC — Panier persistant', parent: 'specs', author: 'Léa Bernard', updatedAt: 'Jeu. 11:02',
    html: `<h2>Contexte</h2><p>Les clients abandonnent leur panier puis ne le retrouvent pas sur un autre appareil.</p>
<h2>Règles de gestion</h2><ol><li>Le panier d'un client connecté est enregistré à chaque modification.</li><li>À la connexion, le panier enregistré est fusionné avec le panier en cours.</li><li>Un article devenu indisponible reste affiché mais grisé, non commandable.</li></ol>
<h2>Critères d'acceptation</h2><ul><li>Étant donné un client connecté avec 2 articles, quand il se connecte sur un autre appareil, alors il retrouve ses 2 articles.</li></ul>`,
  },
  { id: 'spec-template', title: 'Modèle de spécification', parent: 'specs', author: 'Léa Bernard', updatedAt: 'Lun. 09:00', html: '<h2>Contexte</h2><p>…</p><h2>Acteurs</h2><p>…</p><h2>Règles de gestion</h2><ol><li>…</li></ol><h2>Critères d\'acceptation</h2><ul><li>Étant donné … quand … alors …</li></ul>' },
  { id: 'cr', title: 'Comptes rendus', parent: 'home', author: 'Inès Moreau', updatedAt: 'Ven. 16:00', html: '<p>Comptes rendus des cérémonies agiles.</p>' },
  { id: 'cr-retro11', title: 'Rétrospective — sprint 11', parent: 'cr', author: 'Inès Moreau', updatedAt: 'Ven. 16:00', html: '<h2>Ce qui a bien marché</h2><ul><li>Daily courts et efficaces</li></ul><h2>À améliorer</h2><ul><li>Tickets trop gros en entrée de sprint</li><li>Recette tardive</li></ul><h2>Actions</h2><ul><li>Découper les stories à 5 points max (PO)</li></ul>' },
  { id: 'infra', title: 'Architecture technique', parent: 'home', author: 'Thomas Girard', updatedAt: 'Mer. 10:20', html: '<p>Front : SRV-WEB-01 (Nginx). Base : SRV-DB-01 (MariaDB). Annuaire : SRV-AD-01. Pare-feu : FW-01.</p>' },
]

let seq = 0

export const useDocsStore = defineStore('docs', () => {
  const pages = ref<DocPage[]>(seed())

  function find(id: string) {
    return pages.value.find((p) => p.id === id)
  }

  function save(id: string, title: string, html: string, author: string, at: string) {
    const p = find(id)
    if (!p) return
    Object.assign(p, { title: title.trim() || 'Sans titre', html, author, updatedAt: at })
  }

  function create(parent: string | null, author: string, at: string) {
    const page: DocPage = { id: `page-${++seq}`, title: 'Nouvelle page', parent, author, updatedAt: at, html: '<p></p>' }
    pages.value.push(page)
    return page
  }

  /** Crée ou remplace une page générée par le jeu (spec publiée par le BA). */
  function upsert(page: DocPage) {
    const p = find(page.id)
    if (p) Object.assign(p, page)
    else pages.value.push({ ...page })
  }

  return { pages, find, save, create, upsert }
})
