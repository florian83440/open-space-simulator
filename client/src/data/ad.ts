import { BUILTIN, conventionSam, DOMAIN_ADMINS, DOMAIN_USERS, type AdGroup, type AdState, type AdUser } from '@/logic/ad'

// Annuaire de départ du domaine techcorp.local : mêmes personnes que l'open space (équipes,
// pôle, direction, collègues PNJ). Méthode AGDLP : comptes → groupes globaux (GG-) → groupes de
// domaine local (DL-) → autorisations sur les partages du serveur de fichiers SRV-FICHIERS.

const U = 'TechCorp/Utilisateurs'
export const OU = {
  cs: `${U}/Courrier Sud`,
  vdn: `${U}/Vol de Nuit`,
  aero: `${U}/Aéropostale`,
  dir: `${U}/Direction`,
  autres: `${U}/Autres équipes`,
  stagiaires: 'TechCorp/Stagiaires',
  groupes: 'TechCorp/Groupes',
  service: 'TechCorp/Comptes de service',
  desactives: 'TechCorp/Comptes désactivés',
} as const

const user = (prenom: string, nom: string, ou: string, title: string, dept: string, extra: Partial<AdUser> = {}): AdUser => ({
  sam: conventionSam(prenom, nom), prenom, nom, ou, title, dept, description: '',
  enabled: true, locked: false, mustChange: false, pwdChanges: 1, expires: null, ...extra,
})

const group = (name: string, scope: AdGroup['scope'], description: string, members: string[], ou: string = OU.groupes): AdGroup => ({
  name, ou, scope, description, members,
})

export function baseDirectory(): AdState {
  const users: AdUser[] = [
    // Équipe Courrier Sud
    user('Léa', 'Bernard', OU.cs, 'Business Analyst', 'Courrier Sud'),
    user('Hugo', 'Petit', OU.cs, 'Product Owner', 'Courrier Sud'),
    user('Inès', 'Moreau', OU.cs, 'Scrum Master', 'Courrier Sud'),
    user('Karim', 'Benali', OU.cs, 'Développeur', 'Courrier Sud'),
    user('Hélène', 'Vidal', OU.cs, 'Développeuse base de données', 'Courrier Sud'),
    user('Julie', 'Roux', OU.cs, 'QA / Testeuse', 'Courrier Sud'),
    // Équipe Vol de Nuit
    user('Manon', 'Lefort', OU.vdn, 'Business Analyst', 'Vol de Nuit'),
    user('Théo', 'Garcia', OU.vdn, 'Product Owner', 'Vol de Nuit'),
    user('Sofia', 'Renaud', OU.vdn, 'Scrum Master', 'Vol de Nuit'),
    user('Malik', 'Diallo', OU.vdn, 'Développeur', 'Vol de Nuit'),
    user('Bilal', 'Haddou', OU.vdn, 'Développeur base de données', 'Vol de Nuit'),
    user('Camille', 'Fabre', OU.vdn, 'QA / Testeuse', 'Vol de Nuit'),
    // Pôle Aéropostale
    user('Nathan', 'Lopez', OU.aero, 'Ingénieur DevOps', 'Aéropostale'),
    user('Thomas', 'Girard', OU.aero, 'Administrateur SI', 'Aéropostale'),
    user('Yanis', 'Morel', OU.aero, 'Technicien support', 'Aéropostale'),
    user('Sarah', "N'Diaye", OU.aero, 'Analyste cybersécurité', 'Aéropostale'),
    // Direction
    user('Claire', 'Martin', OU.dir, 'Directrice des projets', 'Direction'),
    user('Isabelle', 'Roussel', OU.dir, 'Cheffe de projet', 'Direction'),
    user('Antoine', 'Lebrun', OU.dir, 'Chef de projet', 'Direction'),
    user('Nadia', 'Benhamou', OU.dir, 'Responsable de la production', 'Direction'),
    // Autres équipes de TechCorp (collègues de l'open space)
    user('Amandine', 'Leroy', OU.autres, 'Testeuse', 'Mobile'),
    user('Romain', 'Faure', OU.autres, 'Business Analyst', 'Paiement'),
    user('Chloé', 'Garnier', OU.autres, 'Product Owner', 'Mobile'),
    user('Lucas', 'Mercier', OU.autres, 'Développeur', 'Paiement'),
    user('Yasmine', 'Haddad', OU.autres, 'Analyste sécurité', 'Centre de sécurité'),
    user('Bastien', 'Roche', OU.autres, 'Scrum Master', 'Paiement'),
    user('Mehdi', 'Laurent', OU.autres, 'Administrateur systèmes', 'Infrastructure'),
    user('Élodie', 'Vasseur', OU.autres, 'Ingénieure DevOps', 'Plateforme'),
    // Compte de service de l'application
    user('svc', 'techshop', OU.service, 'Compte de service', '', { sam: 'svc-techshop', prenom: 'svc-techshop', nom: '', description: 'Compte de service de l’API TechShop (ne pas utiliser pour se connecter)' }),
  ]
  const sam = (name: string) => conventionSam(name.split(' ')[0]!, name.split(' ').slice(1).join(' '))
  const sams = (...names: string[]) => names.map(sam)

  const groups: AdGroup[] = [
    group(DOMAIN_ADMINS, 'globale', 'Administrateurs désignés du domaine', sams('Thomas Girard'), BUILTIN),
    // Groupes globaux : qui sont les gens
    group('GG-CourrierSud', 'globale', 'Équipe Courrier Sud', sams('Léa Bernard', 'Hugo Petit', 'Inès Moreau', 'Karim Benali', 'Hélène Vidal', 'Julie Roux')),
    group('GG-VolDeNuit', 'globale', 'Équipe Vol de Nuit', sams('Manon Lefort', 'Théo Garcia', 'Sofia Renaud', 'Malik Diallo', 'Bilal Haddou', 'Camille Fabre')),
    group('GG-Aeropostale', 'globale', 'Pôle Aéropostale (production)', sams('Nathan Lopez', 'Thomas Girard', 'Yanis Morel', "Sarah N'Diaye")),
    group('GG-Direction', 'globale', 'Direction des projets', sams('Claire Martin', 'Isabelle Roussel', 'Antoine Lebrun', 'Nadia Benhamou')),
    group('GG-AutresEquipes', 'globale', 'Autres équipes de TechCorp', sams('Amandine Leroy', 'Romain Faure', 'Chloé Garnier', 'Lucas Mercier', 'Yasmine Haddad', 'Bastien Roche', 'Mehdi Laurent', 'Élodie Vasseur')),
    group('GG-Developpeurs', 'globale', 'Développeurs (toutes équipes)', sams('Karim Benali', 'Malik Diallo', 'Lucas Mercier')),
    group('GG-Teletravail', 'globale', 'Autorisés au VPN nomades', sams('Karim Benali', 'Léa Bernard', 'Lucas Mercier', 'Claire Martin')),
    group('GG-Stagiaires', 'globale', 'Stagiaires', []),
    group('GG-Support', 'globale', 'Techniciens support (délégation sur les comptes)', sams('Yanis Morel')),
    group('GG-LecteursCommercial', 'globale', 'Lecteurs des documents commerciaux (validé par le manager)', sams('Théo Garcia')),
    // Groupes de domaine local : les droits sur les partages
    group('DL-Projets-M', 'domaine-local', 'Partage Projets — modification', ['GG-CourrierSud', 'GG-VolDeNuit']),
    group('DL-Projets-L', 'domaine-local', 'Partage Projets — lecture', ['GG-Direction', 'GG-Aeropostale']),
    group('DL-Commercial-M', 'domaine-local', 'Partage Commercial — modification', ['GG-Direction']),
    group('DL-Commercial-L', 'domaine-local', 'Partage Commercial — lecture', ['GG-LecteursCommercial']),
    group('DL-RH-M', 'domaine-local', 'Partage RH — modification', ['GG-Direction']),
    group('DL-Commun-M', 'domaine-local', 'Partage Commun — modification', [DOMAIN_USERS]),
  ]

  return {
    domain: 'techcorp.local',
    ous: ['TechCorp', U, OU.cs, OU.vdn, OU.aero, OU.dir, OU.autres, OU.stagiaires, OU.groupes, OU.service, OU.desactives],
    users,
    groups,
    shares: [
      { name: 'Projets', path: '\\\\SRV-FICHIERS\\Projets', acl: [{ who: 'DL-Projets-M', right: 'modification' }, { who: 'DL-Projets-L', right: 'lecture' }, { who: DOMAIN_ADMINS, right: 'controle-total' }] },
      { name: 'Commercial', path: '\\\\SRV-FICHIERS\\Commercial', acl: [{ who: 'DL-Commercial-M', right: 'modification' }, { who: 'DL-Commercial-L', right: 'lecture' }, { who: DOMAIN_ADMINS, right: 'controle-total' }] },
      { name: 'RH', path: '\\\\SRV-FICHIERS\\RH', acl: [{ who: 'DL-RH-M', right: 'modification' }, { who: DOMAIN_ADMINS, right: 'controle-total' }] },
      { name: 'Commun', path: '\\\\SRV-FICHIERS\\Commun', acl: [{ who: 'DL-Commun-M', right: 'modification' }, { who: DOMAIN_ADMINS, right: 'controle-total' }] },
    ],
  }
}
