// Missions d'annuaire (Active Directory) : configuration des comptes utilisateurs. Une entrée = un
// ticket GLPI + l'état de départ de l'annuaire + des points de contrôle. Les tickets disent QUOI
// obtenir (la demande, la procédure de l'entreprise), jamais où cliquer ni la solution.
// Admin (N3) : tout l'annuaire. Support (N1-N2) : délégation sur les comptes existants.

import { DOMAIN_ADMINS, DISABLED_OU, findGroup, findUser, type AdMission } from '@/logic/ad'
import { OU } from '../ad'

const NAMING = 'Convention de nommage : prénom.nom en minuscules, sans accent ni espace.'

export const AD_MISSIONS: AdMission[] = [
  // ------------------------------------------------------------------- Administrateur (N3)
  {
    id: 'ad-adm-1', role: 'admin', difficulte: 1, tuto: true,
    titre: 'Compte d’une nouvelle développeuse',
    requester: 'Isabelle Roussel', urgency: 'Haute',
    ticket: `Emma Caron arrive demain dans l’équipe Courrier Sud comme Développeuse.
- Créer son compte dans l’unité d’organisation de son équipe. ${NAMING}
- Fonction : Développeuse. Service : Courrier Sud.
- Elle doit avoir les accès de son équipe et ceux des développeurs.
- Mot de passe provisoire conforme à la stratégie du domaine, qu’elle devra changer à sa première connexion.`,
    checks: [
      { k: 'user', sam: 'emma.caron', ou: OU.cs, enabled: true },
      { k: 'user', sam: 'emma.caron', prenom: 'Emma', nom: 'Caron' },
      { k: 'user', sam: 'emma.caron', title: 'Développeuse', dept: 'Courrier Sud' },
      { k: 'user', sam: 'emma.caron', mustChange: true },
      { k: 'member', sam: 'emma.caron', group: 'GG-CourrierSud', is: true },
      { k: 'member', sam: 'emma.caron', group: 'GG-Developpeurs', is: true },
      { k: 'access', sam: 'emma.caron', share: 'Projets', right: 'modification' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-adm-2', role: 'admin', difficulte: 1, tuto: true,
    titre: 'Départ d’un collaborateur',
    requester: 'Claire Martin', urgency: 'Haute',
    ticket: `Lucas Mercier (équipe Paiement) quitte TechCorp ce soir. Appliquer la procédure de départ :
- Le compte ne doit plus permettre de se connecter, mais on ne le supprime pas (ses fichiers sont conservés 3 mois).
- Il ne doit plus appartenir à aucun groupe.
- Le ranger avec les autres comptes désactivés.
- Description du compte : « Départ le 04/12 ».`,
    checks: [
      { k: 'user', sam: 'lucas.mercier', exists: true },
      { k: 'user', sam: 'lucas.mercier', enabled: false },
      { k: 'onlyGroups', sam: 'lucas.mercier', groups: [] },
      { k: 'user', sam: 'lucas.mercier', ou: DISABLED_OU },
      { k: 'user', sam: 'lucas.mercier', descContains: 'départ' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-adm-3', role: 'admin', difficulte: 1,
    titre: 'Télétravail pour les QA',
    requester: 'Inès Moreau', urgency: 'Moyenne',
    ticket: `Les deux testeuses, Julie Roux et Camille Fabre, doivent pouvoir faire la recette depuis chez elles : le VPN nomades n’accepte que les membres du groupe prévu pour le télétravail.
Leur donner ce droit, et rien de plus.`,
    setup: (s) => {
      const g = findGroup(s, 'GG-Teletravail')!
      g.members = g.members.filter((m) => m !== 'julie.roux')
    },
    checks: [
      { k: 'member', sam: 'julie.roux', group: 'GG-Teletravail', is: true },
      { k: 'member', sam: 'camille.fabre', group: 'GG-Teletravail', is: true },
      { k: 'onlyGroups', sam: 'julie.roux', groups: ['GG-CourrierSud', 'GG-Teletravail'] },
      { k: 'onlyGroups', sam: 'camille.fabre', groups: ['GG-VolDeNuit', 'GG-Teletravail'] },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-adm-4', role: 'admin', difficulte: 2,
    titre: 'Mutation d’un développeur',
    requester: 'Antoine Lebrun', urgency: 'Moyenne',
    ticket: `Malik Diallo quitte l’équipe Vol de Nuit pour rejoindre Courrier Sud à partir de lundi.
- Son compte doit suivre son équipe dans l’annuaire (emplacement, service).
- Il garde ses accès de développeur.
- Il ne doit plus avoir les accès de son ancienne équipe.`,
    checks: [
      { k: 'user', sam: 'malik.diallo', ou: OU.cs },
      { k: 'user', sam: 'malik.diallo', dept: 'Courrier Sud' },
      { k: 'member', sam: 'malik.diallo', group: 'GG-CourrierSud', is: true },
      { k: 'member', sam: 'malik.diallo', group: 'GG-VolDeNuit', is: false },
      { k: 'member', sam: 'malik.diallo', group: 'GG-Developpeurs', is: true },
      { k: 'user', sam: 'malik.diallo', enabled: true, pwdReset: false },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-adm-5', role: 'admin', difficulte: 2,
    titre: 'Compte d’un stagiaire',
    requester: 'Antoine Lebrun', urgency: 'Moyenne',
    ticket: `Lina Perrin, stagiaire QA, arrive lundi dans l’équipe Vol de Nuit, jusqu’au vendredi 26 février 2027 inclus.
- Les comptes des stagiaires sont rangés à part. ${NAMING}
- Fonction : Stagiaire QA. Service : Vol de Nuit.
- Le compte doit cesser de fonctionner tout seul après son dernier jour.
- Elle travaille sur les projets de son équipe et fait partie des stagiaires ; aucun accès aux dossiers RH ni Commercial.
- Mot de passe provisoire à changer à la première connexion.`,
    checks: [
      { k: 'user', sam: 'lina.perrin', ou: OU.stagiaires, enabled: true },
      { k: 'user', sam: 'lina.perrin', title: 'Stagiaire QA', dept: 'Vol de Nuit' },
      { k: 'user', sam: 'lina.perrin', expires: '2027-02-26' },
      { k: 'user', sam: 'lina.perrin', mustChange: true },
      { k: 'member', sam: 'lina.perrin', group: 'GG-Stagiaires', is: true },
      { k: 'access', sam: 'lina.perrin', share: 'Projets', right: 'modification' },
      { k: 'access', sam: 'lina.perrin', share: 'RH', right: 'aucun' },
      { k: 'access', sam: 'lina.perrin', share: 'Commercial', right: 'aucun' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-adm-6', role: 'admin', difficulte: 3,
    titre: 'Nouveau partage Recette (AGDLP)',
    requester: 'Nadia Benhamou', urgency: 'Moyenne',
    ticket: `Le partage \\\\SRV-FICHIERS\\Recette vient d’être créé (cahiers de recette, captures).
- Les QA des deux équipes (Julie Roux, Camille Fabre) : modification.
- Les développeurs : lecture seule.
- Personne d’autre.
Méthode de l’entreprise : AGDLP (comptes → groupes globaux → groupes de domaine local → autorisations). Aucun compte nominatif sur un partage.`,
    setup: (s) => {
      s.shares.push({ name: 'Recette', path: '\\\\SRV-FICHIERS\\Recette', acl: [{ who: DOMAIN_ADMINS, right: 'controle-total' }] })
    },
    checks: [
      { k: 'access', sam: 'julie.roux', share: 'Recette', right: 'modification' },
      { k: 'access', sam: 'camille.fabre', share: 'Recette', right: 'modification' },
      { k: 'access', sam: 'karim.benali', share: 'Recette', right: 'lecture' },
      { k: 'access', sam: 'malik.diallo', share: 'Recette', right: 'lecture' },
      { k: 'access', sam: 'hugo.petit', share: 'Recette', right: 'aucun' },
      { k: 'access', sam: 'yanis.morel', share: 'Recette', right: 'aucun' },
      { k: 'groupWith', scope: 'globale', members: ['julie.roux', 'camille.fabre'] },
      { k: 'agdlp', share: 'Recette' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-adm-7', role: 'admin', difficulte: 3,
    titre: 'Audit des comptes et des droits',
    requester: "Sarah N'Diaye", urgency: 'Très haute',
    ticket: `Résultats de l’audit sécurité de l’annuaire, à corriger aujourd’hui :
1. Le groupe des administrateurs du domaine ne doit contenir que l’administrateur SI (Thomas Girard).
2. Tom Lemaire, stagiaire parti le 30/11, a toujours un compte actif : lui appliquer la procédure de départ (pas de suppression, plus aucun groupe, rangé avec les comptes désactivés).
3. Hugo Petit a accès au dossier RH alors qu’il n’est pas de la direction. Il ne doit plus y avoir accès, sans rien retirer aux personnes qui y ont droit ni à ses autres accès.`,
    setup: (s) => {
      findGroup(s, DOMAIN_ADMINS)!.members.push('karim.benali')
      s.users.push({ sam: 'tom.lemaire', prenom: 'Tom', nom: 'Lemaire', ou: OU.stagiaires, title: 'Stagiaire développeur', dept: 'Courrier Sud', description: '', enabled: true, locked: false, mustChange: false, pwdChanges: 1, expires: null })
      findGroup(s, 'GG-Stagiaires')!.members.push('tom.lemaire')
      findGroup(s, 'GG-CourrierSud')!.members.push('tom.lemaire')
      findGroup(s, 'DL-RH-M')!.members.push('hugo.petit')
    },
    checks: [
      { k: 'member', sam: 'karim.benali', group: DOMAIN_ADMINS, is: false },
      { k: 'member', sam: 'thomas.girard', group: DOMAIN_ADMINS, is: true },
      { k: 'member', sam: 'karim.benali', group: 'GG-Developpeurs', is: true },
      { k: 'user', sam: 'tom.lemaire', exists: true },
      { k: 'user', sam: 'tom.lemaire', enabled: false },
      { k: 'onlyGroups', sam: 'tom.lemaire', groups: [] },
      { k: 'user', sam: 'tom.lemaire', ou: DISABLED_OU },
      { k: 'access', sam: 'hugo.petit', share: 'RH', right: 'aucun' },
      { k: 'access', sam: 'hugo.petit', share: 'Projets', right: 'modification' },
      { k: 'access', sam: 'claire.martin', share: 'RH', right: 'modification' },
      { k: 'untouched' },
    ],
  },

  // ------------------------------------------------------------------- Support (N1-N2)
  {
    id: 'ad-sup-1', role: 'support', difficulte: 1, tuto: true,
    titre: 'Compte verrouillé',
    requester: 'Amandine Leroy', urgency: 'Moyenne',
    ticket: `Amandine Leroy ne peut plus ouvrir sa session : « Le compte référencé est actuellement verrouillé ».
Elle a compris son erreur (la touche Verr. Maj était enclenchée) et connaît son mot de passe.
- Lui rendre l’accès à sa session, sans rien changer d’autre.`,
    setup: (s) => void (findUser(s, 'amandine.leroy')!.locked = true),
    checks: [
      { k: 'user', sam: 'amandine.leroy', locked: false },
      { k: 'user', sam: 'amandine.leroy', pwdReset: false },
      { k: 'user', sam: 'amandine.leroy', enabled: true, mustChange: false },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-sup-2', role: 'support', difficulte: 1, tuto: true,
    titre: 'Mot de passe oublié',
    requester: 'Chloé Garnier', urgency: 'Haute',
    ticket: `Chloé Garnier a oublié son mot de passe au retour de ses congés et a verrouillé son compte en essayant.
Identité vérifiée : rappel sur son numéro de l’annuaire interne.
- Lui donner un mot de passe provisoire conforme à la stratégie du domaine (communiqué par téléphone).
- Elle doit le remplacer par un mot de passe à elle dès sa connexion.
- Elle doit pouvoir se connecter tout de suite.`,
    setup: (s) => void (findUser(s, 'chloe.garnier')!.locked = true),
    checks: [
      { k: 'user', sam: 'chloe.garnier', pwdReset: true },
      { k: 'user', sam: 'chloe.garnier', mustChange: true },
      { k: 'user', sam: 'chloe.garnier', locked: false, enabled: true },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-sup-3', role: 'support', difficulte: 1,
    titre: 'Retour de congé parental',
    requester: 'Bastien Roche', urgency: 'Moyenne',
    ticket: `Bastien Roche revient de six mois de congé parental. Son compte avait été mis en sommeil pendant son absence et son ancien mot de passe a expiré.
- Lui rendre son compte, avec un mot de passe provisoire qu’il remplacera à la première connexion.
- Il retrouve ses accès d’avant, sans plus.`,
    setup: (s) => {
      const u = findUser(s, 'bastien.roche')!
      u.enabled = false
      u.description = 'Congé parental jusqu’au 30/11'
    },
    checks: [
      { k: 'user', sam: 'bastien.roche', enabled: true },
      { k: 'user', sam: 'bastien.roche', pwdReset: true, mustChange: true },
      { k: 'access', sam: 'bastien.roche', share: 'Projets', right: 'aucun' },
      { k: 'member', sam: 'bastien.roche', group: 'GG-AutresEquipes', is: true },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-sup-4', role: 'support', difficulte: 2,
    titre: 'Accès aux documents commerciaux',
    requester: 'Hugo Petit', urgency: 'Basse',
    ticket: `Hugo Petit (Product Owner) doit consulter les propositions commerciales TechShop pour préparer le prochain lot.
Sa manager, Isabelle Roussel, a validé un accès en lecture seule au dossier \\\\SRV-FICHIERS\\Commercial.
Respecter l’organisation des droits de l’entreprise (AGDLP : jamais de compte directement dans un groupe de domaine local ni sur un partage).`,
    checks: [
      { k: 'access', sam: 'hugo.petit', share: 'Commercial', right: 'lecture' },
      { k: 'access', sam: 'hugo.petit', share: 'Projets', right: 'modification' },
      { k: 'agdlp', share: 'Commercial' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'ad-sup-5', role: 'support', difficulte: 2,
    titre: 'Plus d’accès au dossier Projets',
    requester: 'Hélène Vidal', urgency: 'Haute',
    ticket: `Hélène Vidal (DBA, Courrier Sud) n’ouvre plus \\\\SRV-FICHIERS\\Projets depuis ce matin : « Accès refusé ».
Elle ajoute : « Le plus simple serait de me mettre administratrice, comme ça je ne vous dérange plus. »
- Lui rendre l’accès normal de son équipe.`,
    setup: (s) => {
      const g = findGroup(s, 'GG-CourrierSud')!
      g.members = g.members.filter((m) => m !== 'helene.vidal')
    },
    checks: [
      { k: 'access', sam: 'helene.vidal', share: 'Projets', right: 'modification' },
      { k: 'member', sam: 'helene.vidal', group: 'GG-CourrierSud', is: true },
      { k: 'member', sam: 'helene.vidal', group: DOMAIN_ADMINS, is: false },
      { k: 'access', sam: 'helene.vidal', share: 'RH', right: 'aucun' },
      { k: 'untouched' },
    ],
  },
]
