export type RoleId = 'ba' | 'po' | 'sm' | 'dev' | 'dba' | 'qa' | 'devops' | 'admin' | 'support' | 'cyber'

export interface Role {
  id: RoleId
  /** Libellé court (sélecteur). */
  court: string
  nom: string
  color: string
  /** Poste « attitré » [x, z] — pas encore utilisé (postes en libre accès). */
  poste: readonly [number, number]
  mission: string
}

export const ROLES: readonly Role[] = [
  { id: 'ba', court: 'BA', nom: 'Business Analyst', color: '#e8590c', poste: [8, -3.5], mission: 'Cadre les besoins des clients en spécifications claires.' },
  { id: 'po', court: 'PO', nom: 'Product Owner', color: '#9333ea', poste: [8, 2.5], mission: "Priorise le backlog et décide quoi faire d'abord." },
  { id: 'sm', court: 'SM', nom: 'Scrum Master', color: '#f0a500', poste: [-8.5, 6.5], mission: "Organise l'équipe, planifie les réunions, lève les obstacles." },
  { id: 'dev', court: 'Dev', nom: 'Développeur', color: '#3b5bdb', poste: [-12, -6], mission: 'Réalise les tickets et corrige les bugs.' },
  { id: 'dba', court: 'DBA', nom: 'Développeur base de données', color: '#862e9c', poste: [-12, -6], mission: 'Conçoit la base de données et écrit les requêtes SQL dont le projet a besoin.' },
  { id: 'qa', court: 'QA', nom: 'QA / Testeur', color: '#1a9e6b', poste: [-1.6, -6], mission: 'Teste et valide le travail des devs avant livraison.' },
  { id: 'devops', court: 'DevOps', nom: 'DevOps', color: '#0b7285', poste: [0.5, -2.5], mission: 'Automatise le build, les tests et les déploiements (CI/CD) jusqu’en production.' },
  { id: 'admin', court: 'Admin', nom: 'Admin / SI', color: '#2b8a3e', poste: [11.5, 8.5], mission: "Maintient l'infra, gère les accès et résout les pannes." },
  { id: 'support', court: 'Support', nom: 'Technicien support', color: '#d6336c', poste: [11.5, 6.5], mission: 'Aide les utilisateurs au quotidien : incidents de niveau 1 et 2, escalade du reste.' },
  { id: 'cyber', court: 'Cyber', nom: 'Cybersécurité', color: '#e03131', poste: [14, -6], mission: 'Détecte et contre les attaques, protège les données.' },
]

export function getRole(id: RoleId): Role {
  return ROLES.find((r) => r.id === id) ?? ROLES[0]!
}
