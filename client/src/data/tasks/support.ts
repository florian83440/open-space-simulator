import { bank } from './build'

const { choisir, ordonner, completer, trier, trouver } = bank('support')

// Technicien support (niveaux 1 et 2) : accueil des utilisateurs, diagnostic, résolution ou escalade.
export const SUPPORT_TASKS = [
  // --- Tuto ---
  choisir(
    'Premier réflexe',
    'Un utilisateur appelle : « Mon ordinateur ne marche plus ! ». Que fais-tu d’abord ?',
    ['Je crée un ticket et je pose des questions pour préciser le problème', 'Je lui dis de racheter un ordinateur', 'Je transfère tout de suite à l’administrateur', 'J’attends qu’il rappelle'],
    [0],
    { tuto: true },
  ),
  trier(
    'Niveau 1 ou niveau 3 ?',
    'Range chaque demande selon qui la traite.',
    ['Support (niveau 1-2)', 'Administrateur (niveau 3)'],
    [
      ['Réinitialiser un mot de passe oublié', 0],
      ['Remettre du papier et relancer l’imprimante', 0],
      ['Le serveur de base de données ne répond plus', 1],
      ['Créer un nouveau VLAN pour un service', 1],
    ],
    { tuto: true },
  ),

  // --- Banque ---
  ordonner(
    'Traiter un incident',
    'Remets dans l’ordre les étapes de traitement d’un incident.',
    ['Enregistrer le ticket', 'Qualifier (catégorie, urgence)', 'Diagnostiquer', 'Résoudre ou escalader', 'Vérifier avec l’utilisateur', 'Clôturer le ticket'],
  ),
  choisir(
    'Mot de passe oublié',
    'Un utilisateur a oublié son mot de passe et appelle le support. Que faire ?',
    ['Vérifier son identité, puis réinitialiser le mot de passe avec changement obligatoire', 'Lui lire son ancien mot de passe', 'Lui donner le mot de passe d’un collègue', 'Lui envoyer un nouveau mot de passe sur sa messagerie personnelle sans vérifier'],
    [0],
  ),
  completer(
    'Priorité',
    'Complète.',
    'La priorité d’un ticket dépend de son {{impact|auteur|heure}} (combien de personnes sont touchées) et de son {{urgence|titre|statut}} (dans combien de temps ça devient grave).',
  ),
  trouver(
    'Ticket mal rédigé',
    'Quelle ligne de ce ticket ne permet pas d’agir ?',
    [
      'Demandeur : Chloé Garnier, poste PC-ADM-12',
      'Symptôme : « ça marche pas »',
      'Depuis : ce matin 9 h, après la mise à jour Windows',
      'Message affiché : « Profil temporaire chargé »',
    ],
    1,
  ),
  choisir(
    'Imprimante',
    'L’imprimante du coin impression affiche « Bourrage papier ». Que fais-tu ?',
    ['Je suis la procédure : ouvrir le capot, retirer la feuille, relancer, puis vérifier avec l’utilisateur', 'J’escalade tout de suite à l’administrateur réseau', 'Je commande une nouvelle imprimante', 'Je ferme le ticket sans rien faire'],
    [0],
  ),
  choisir(
    'Escalade',
    'Plusieurs utilisateurs ne peuvent plus ouvrir l’application de paie : le serveur ne répond plus. Que fais-tu ?',
    ['J’escalade au niveau 3 (administrateur) avec les informations collectées et je préviens les utilisateurs', 'Je redémarre le serveur de production moi-même', 'Je dis aux utilisateurs d’attendre demain', 'Je réinstalle l’application sur chaque poste'],
    [0],
  ),
  trier(
    'Catégories GLPI',
    'Range chaque ticket dans sa catégorie.',
    ['Matériel', 'Compte / accès', 'Application'],
    [
      ['Écran qui reste noir', 0],
      ['Compte bloqué après 5 erreurs', 1],
      ['Outlook se ferme à l’ouverture', 2],
      ['Souris sans fil qui ne répond plus', 0],
      ['Accès à un dossier partagé refusé', 1],
    ],
    { d: 2 },
  ),
  choisir(
    'Hameçonnage signalé',
    'Une utilisatrice signale avoir cliqué sur un lien suspect et saisi son mot de passe. Que fais-tu ?',
    ['Je fais changer son mot de passe tout de suite et je préviens la cybersécurité', 'Je lui dis que ce n’est pas grave', 'Je supprime le mail et je ferme le ticket', 'Je lui demande de transférer le mail à toute l’entreprise'],
    [0],
    { d: 2 },
  ),
  completer(
    'Base de connaissances',
    'Complète.',
    'Quand je résous un problème qui revient souvent, j’écris une {{fiche|plainte|facture}} dans la base de connaissances (Confluence) pour que le prochain technicien le résolve plus {{vite|tard|cher}}.',
    { d: 2 },
  ),
  ordonner(
    'Diagnostic réseau',
    'Un poste n’a plus Internet. Remets dans l’ordre du plus simple au plus poussé.',
    ['Vérifier que le câble ou le Wi-Fi est connecté', 'Vérifier l’adresse IP du poste (ipconfig)', 'Tester la passerelle (ping)', 'Tester la résolution de noms (nslookup)', 'Escalader au réseau si tout le reste est bon'],
    { d: 3 },
  ),
]
