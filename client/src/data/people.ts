import type { RoleId } from './roles'

// Annuaire fictif de l'entreprise TechCorp et de ses clients (noms inventés).
// Tant qu'il n'y a pas de pseudos (V4), le joueur prend l'identité du collègue de son rôle.

export interface Person {
  id: string
  name: string
  title: string
  email: string
  color: string
  role?: RoleId
}

const DOMAIN = 'techcorp.local'

const staff = (id: string, name: string, title: string, color: string, role?: RoleId): Person => ({
  id,
  name,
  title,
  color,
  role,
  email: `${name.split(' ')[0]!.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}.${name
    .split(' ')
    .slice(1)
    .join('')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ']/g, '')}@${DOMAIN}`,
})

export const PEOPLE: Record<string, Person> = {
  ba: staff('ba', 'Léa Bernard', 'Business Analyst', '#e8590c', 'ba'),
  po: staff('po', 'Hugo Petit', 'Product Owner', '#9333ea', 'po'),
  sm: staff('sm', 'Inès Moreau', 'Scrum Master', '#f0a500', 'sm'),
  dev: staff('dev', 'Karim Benali', 'Développeur', '#3b5bdb', 'dev'),
  qa: staff('qa', 'Julie Roux', 'QA / Testeuse', '#1a9e6b', 'qa'),
  devops: staff('devops', 'Nathan Lopez', 'Ingénieur DevOps', '#0b7285', 'devops'),
  admin: staff('admin', 'Thomas Girard', 'Administrateur SI', '#2b8a3e', 'admin'),
  support: staff('support', 'Yanis Morel', 'Technicien support', '#d6336c', 'support'),
  cyber: staff('cyber', "Sarah N'Diaye", 'Analyste cybersécurité', '#e03131', 'cyber'),
  manager: staff('manager', 'Claire Martin', 'Directrice des projets', '#495057'),
  servicedesk: { id: 'servicedesk', name: 'Support informatique', title: 'Centre de services', email: `support@${DOMAIN}`, color: '#1971c2' },
  monitoring: { id: 'monitoring', name: 'Supervision', title: 'Alertes automatiques', email: `noreply-supervision@${DOMAIN}`, color: '#2b8a3e' },
  client: { id: 'client', name: 'Marc Lefèvre', title: 'Responsable digital — TechShop (client)', email: 'marc.lefevre@techshop.local', color: '#0c8599' },
  phish: { id: 'phish', name: 'Service Informatique', title: '', email: 'securite@techc0rp-support.local', color: '#868e96' },
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

export function personForRole(role: RoleId): Person {
  return PEOPLE[role]!
}
