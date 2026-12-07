import type { RoleId } from './roles'
import type { PcAppId } from './workstation'

// Contenu de l'appli « Guide du métier » : comprendre son rôle et ses outils.
// Comme le guide F1, il explique la FORME (où aller, comment s'y prendre), jamais les réponses.

export interface ToolHowTo {
  /** À quoi sert l'outil pour ce métier. */
  usage: string
  /** Comment s'en servir, pas à pas. */
  steps: string[]
}

export interface RoleGuide {
  /** Le métier en deux phrases, dans la vraie vie. */
  metier: string
  /** Comment faire avancer le projet de l'équipe, dans l'ordre. */
  projet: string[]
  /** Avec qui travailler, et pourquoi. */
  collabore: { avec: RoleId | 'client'; pourquoi: string }[]
  /** Usage des outils propres à ce rôle (complète la fiche générique de l'outil). */
  outils: Partial<Record<PcAppId, ToolHowTo>>
  /** Erreurs fréquentes à éviter (sans donner de réponse). */
  pieges: string[]
  glossaire: [string, string][]
}

/** Fiche générique de chaque outil (valable pour tous les rôles qui l'ont). */
export const TOOL_BASICS: Record<PcAppId, ToolHowTo> = {
  work: {
    usage: 'Ton point d’entrée : ce que l’équipe attend de toi, l’état du projet, et des exercices d’entraînement.',
    steps: [
      'Onglet « Mon travail » : ta part du projet (ce qui attend ton rôle).',
      'Onglet « Projet de l’équipe » : où en est chaque lot, qui doit agir, le fil d’activité.',
      'Onglet « Entraînement » : exercices du métier, facultatifs.',
    ],
  },
  outlook: {
    usage: 'Messagerie et agenda : demandes du client, annonces de l’équipe, réunions.',
    steps: ['Courrier : lis les messages non lus (en gras), réponds ou transfère.', 'Calendrier : vois tes réunions et réserve une salle pour en créer une.'],
  },
  jira: {
    usage: 'Le suivi des tickets de l’équipe : stories, anomalies, tâches, et le tableau du sprint.',
    steps: [
      'Tableau : les colonnes À faire / En cours / En revue / Terminé ; glisse un ticket pour changer son état.',
      'Backlog : la liste priorisée de ce qui reste à faire.',
      'Clique sur un ticket pour lire sa description, ses critères et à qui il est assigné.',
    ],
  },
  confluence: {
    usage: 'La documentation partagée : specs, comptes rendus, architecture.',
    steps: ['Arbre à gauche : Spécifications contient une page « SPEC — … » par lot.', 'Clique sur une page pour la lire ; « Modifier » pour l’éditer.'],
  },
  sql: {
    usage: 'Le client SQL de la base TechShop : les tables, leurs colonnes et les données de développement.',
    steps: [
      'À gauche : clique sur une table pour voir ses colonnes et ses premières lignes.',
      'Écris une requête dans l’éditeur, puis Exécuter (Ctrl+Entrée) : le résultat s’affiche dessous.',
      'La base de développement est remise à neuf à chaque exécution : tu peux tout essayer.',
    ],
  },
  code: {
    usage: 'L’éditeur de code du dépôt techshop-api (PHP).',
    steps: [
      'Explorateur : ouvre un fichier de src/ (code) ou de tests/ (recettes de la QA).',
      'Écris, puis Ctrl+S pour enregistrer. Un point blanc sur l’onglet = non enregistré.',
      'Terminal : php -l <fichier> (syntaxe), php -r "…" (essayer une fonction), composer test (jouer les recettes).',
      'Contrôle de code source (icône git) : écris un message et « Valider » pour commiter sur main.',
    ],
  },
  tests: {
    usage: 'La gestion des tests : recettes automatisées des lots (PHP) et campagne manuelle de l’interface.',
    steps: [
      'Recette des lots : choisis un lot à gauche, ajoute des cas (entrées → résultat attendu).',
      'Publie la recette dans le dépôt, puis « Exécuter sur main » pour la jouer sur le code du Dev.',
      'Tout est vert : « Valider la recette ». Un cas échoue : « Déclarer une anomalie ».',
    ],
  },
  pipelines: {
    usage: 'L’intégration et le déploiement continus (CI/CD) : chaque commit sur main lance un pipeline.',
    steps: [
      'La liste montre chaque pipeline (vert, rouge, en cours, en attente de production).',
      'Ouvre un pipeline pour voir ses étapes et le journal de chaque job.',
      'Environnements : la configuration de chaque environnement (variables, secrets du coffre, règles de déploiement), le redémarrage avec contrôle de santé, ce qui y tourne et l’historique.',
    ],
  },
  glpi: {
    usage: 'Le centre de services : incidents et demandes des utilisateurs.',
    steps: ['Ouvre un ticket, lis la demande, ajoute un suivi.', 'Change son statut (en cours, en attente, résolu) au fil du traitement.'],
  },
  ad: {
    usage: 'L’annuaire du domaine techcorp.local : comptes des salariés, groupes et droits sur les dossiers partagés.',
    steps: [
      'À gauche, les unités d’organisation (UO) : clique sur l’une d’elles pour voir ses comptes et ses groupes, ou utilise la recherche.',
      'Sélectionne un objet : ses propriétés s’affichent à droite (onglets Général, Compte, Membre de) ; « Appliquer » enregistre.',
      'La barre d’outils crée un utilisateur, un groupe ou une UO ; « Partages (SRV-FICHIERS) » montre qui a quel droit sur chaque dossier, et l’accès effectif d’un compte.',
      'Le bandeau du haut rappelle la demande du ticket. Quand tout est fait, « Clôturer la mission » : une seule fois, le score ne dit pas ce qui manque.',
    ],
  },
  supervision: {
    usage: 'L’état des serveurs en temps réel : disponibilité, charge, disque, alertes.',
    steps: ['Repère les voyants orange et rouges.', 'Ouvre un serveur pour lire ses mesures et ses alertes.'],
  },
  siem: {
    usage: 'La console de sécurité : événements et alertes venant de tout le SI.',
    steps: ['Trie les alertes par gravité.', 'Ouvre un événement pour lire la source, la cible et le détail.'],
  },
  cmd: {
    usage: 'L’invite de commandes de Windows, ou le Terminal sur les postes Linux (Admin, Support, Cyber) : vérifier que le poste a bien du réseau.',
    steps: [
      'Windows : ipconfig donne l’adresse IP du poste, son masque et sa passerelle (ipconfig /all pour le détail).',
      'Linux : ip a donne l’adresse des cartes réseau, ip r la passerelle par défaut.',
      'ping <adresse ou nom> : tester si une machine répond (la passerelle, un serveur, Internet).',
      'Tape help pour la liste des commandes.',
    ],
  },
  guide: {
    usage: 'Ce guide : ton métier, ta place dans l’équipe et tes outils.',
    steps: ['Choisis une rubrique à gauche.', 'Tu peux aussi lire le guide des autres métiers pour comprendre leur travail.'],
  },
}

export const ROLE_GUIDES: Record<RoleId, RoleGuide> = {
  ba: {
    metier:
      'Le Business Analyst fait le lien entre le client et l’équipe technique. Il comprend le besoin, sépare l’essentiel du superflu et l’écrit sous forme de règles précises que tout le monde peut vérifier.',
    projet: [
      'Une demande du client arrive par mail (Outlook) et dans « Mon poste › Mon travail ».',
      'Trie chaque phrase : règle de gestion, simple contexte, ou demande hors du périmètre du lot.',
      'Pour chaque règle, choisis la formulation la plus précise et testable.',
      'Calcule le résultat attendu des exemples chiffrés : ce sont les critères d’acceptation.',
      'Publie : la spec part dans Confluence. Le PO, le Dev et la QA travaillent à partir de ton texte.',
      'Reste disponible : si le Dev ou la QA ont un doute, ils viennent te voir.',
    ],
    collabore: [
      { avec: 'client', pourquoi: 'C’est lui qui exprime le besoin ; une demande floue se clarifie avec lui.' },
      { avec: 'po', pourquoi: 'Il transforme ta spec en story et décide de la priorité.' },
      { avec: 'dev', pourquoi: 'Il code ce que dit ta spec : à toi de lever ses doutes.' },
      { avec: 'qa', pourquoi: 'Elle écrit ses tests à partir de tes exemples chiffrés.' },
    ],
    outils: {
      outlook: { usage: 'Les demandes du client arrivent ici, avec la référence du lot dans l’objet.', steps: ['Lis le mail en entier avant de commencer la spec.'] },
      confluence: { usage: 'Tes specs publiées sont dans Spécifications. Le modèle de spec montre la structure attendue.', steps: ['Relis ta spec publiée comme si tu étais le Dev.'] },
    },
    pieges: [
      'Prendre du contexte (une plainte, une remarque) pour une règle à coder.',
      'Garder une demande « pour plus tard » dans le lot : elle doit rester hors périmètre.',
      'Choisir une formulation vague : personne ne peut la tester.',
      'Lire trop vite les seuils (« à partir de », « au-delà de », TTC ou HT) : le Dev codera exactement ce que tu écris.',
    ],
    glossaire: [
      ['Règle de gestion', 'Ce que le système doit faire, formulé sans ambiguïté.'],
      ['Critère d’acceptation', 'Exemple vérifiable : « étant donné…, alors le résultat est… ».'],
      ['Périmètre', 'Ce que le lot couvre ; le reste est hors périmètre.'],
      ['Spec', 'Spécification fonctionnelle : le document qui décrit le besoin.'],
    ],
  },
  po: {
    metier:
      'Le Product Owner porte la vision du produit. Il transforme le besoin en user stories, les priorise selon la valeur pour le client et décide de ce qui entre dans le sprint.',
    projet: [
      'Quand le BA publie une spec, elle arrive dans « Mon poste › Mon travail ».',
      'Compose la user story : En tant que… je veux… afin de…',
      'Coche les critères d’acceptation qui font vraiment partie de cette story.',
      'Estime la complexité en points, puis envoie la story dans le sprint.',
      'La story devient un ticket Jira assigné au Dev, avec le contrat technique.',
      'Suis l’avancement dans Jira et le tableau du projet ; tranche quand il faut choisir.',
    ],
    collabore: [
      { avec: 'ba', pourquoi: 'Sa spec est ta matière première ; si elle te paraît fausse, dis-le-lui.' },
      { avec: 'dev', pourquoi: 'Il réalise tes stories ; il a besoin de critères clairs.' },
      { avec: 'sm', pourquoi: 'Il organise le sprint et les cérémonies autour de ton backlog.' },
      { avec: 'client', pourquoi: 'Il juge la valeur de ce qui est livré.' },
    ],
    outils: {
      jira: { usage: 'Ton outil principal : backlog, priorités, tableau du sprint.', steps: ['Dans le backlog, monte les tickets qui apportent le plus de valeur.'] },
      confluence: { usage: 'Pour relire la spec complète du BA avant de préparer la story.', steps: [] },
    },
    pieges: [
      'Écrire une story du point de vue de l’équipe technique au lieu de l’utilisateur.',
      'Mettre dans les critères une demande hors périmètre : le Dev la coderait pour rien.',
      'Sous-estimer une story qui réutilise beaucoup d’autres fonctions.',
    ],
    glossaire: [
      ['User story', '« En tant que <qui>, je veux <quoi> afin de <pourquoi> ».'],
      ['Backlog', 'Liste priorisée de tout ce qui reste à faire.'],
      ['Sprint', 'Période courte où l’équipe s’engage sur un lot de stories.'],
      ['Story points', 'Estimation relative de la complexité (1, 2, 3, 5, 8).'],
    ],
  },
  sm: {
    metier:
      'Le Scrum Master fait tourner l’équipe. Il anime les cérémonies agiles, protège l’équipe des interruptions et aide à lever ce qui bloque. Il ne décide pas du produit.',
    projet: [
      'Regarde souvent le tableau du projet (« Mon poste › Projet de l’équipe ») : où ça coince ?',
      'Une spec attend depuis longtemps ? Une anomalie reste ouverte ? Va voir les personnes concernées.',
      'Le daily n’est pas dans l’agenda : c’est à toi de le planifier (Outlook › Calendrier, type « Daily stand-up », répétition « Tous les jours »), puis de l’animer. Les invités y sont connectés automatiquement à l’heure dite.',
      'Après un incident en production, organise un point avec le Dev, la QA et le DevOps.',
    ],
    collabore: [
      { avec: 'po', pourquoi: 'Vous préparez ensemble le sprint et ses priorités.' },
      { avec: 'dev', pourquoi: 'Repère ce qui le bloque (spec floue, anomalie, pipeline rouge).' },
      { avec: 'qa', pourquoi: 'Une recette qui traîne retarde tout le lot.' },
    ],
    outils: {
      outlook: { usage: 'Le calendrier de l’équipe : c’est toi qui places les cérémonies.', steps: ['Crée une réunion, invite les bons rôles, réserve une salle.'] },
      jira: { usage: 'Le tableau du sprint montre ce qui avance et ce qui stagne.', steps: [] },
    },
    pieges: ['Faire le travail des autres à leur place au lieu de lever leur blocage.', 'Organiser trop de réunions : elles prennent du temps de travail.'],
    glossaire: [
      ['Daily', 'Point quotidien de 15 min : hier, aujourd’hui, blocages.'],
      ['Rétrospective', 'Réunion pour améliorer la façon de travailler.'],
      ['Blocage', 'Ce qui empêche quelqu’un d’avancer et qu’il ne peut lever seul.'],
    ],
  },
  dev: {
    metier:
      'Le développeur construit le produit. Il lit le besoin, écrit le code, le teste lui-même, le versionne et corrige les anomalies remontées par la QA ou par la production.',
    projet: [
      'Au daily, l’équipe se répartit les stories du sprint (écrites par le PO d’après la spec du BA) : ticket Jira assigné au Dev.',
      'Premiers lots : un squelette de fonction t’attend dans le dépôt. Ensuite, c’est à toi de créer le fichier indiqué par la story.',
      'Évolution d’un lot déjà livré (le client change une règle) : modifie la fonction existante sans casser le reste.',
      'Lis la story (Jira : fichier et signature à respecter) et les règles dans la spec (Confluence).',
      'Écris la fonction en PHP dans VS Code, enregistre (Ctrl+S).',
      'Essaie-la dans le terminal avec php -r, avec les exemples de la spec.',
      'composer test joue les recettes que la QA a publiées.',
      'Commite sur main : le pipeline vérifie la syntaxe et rejoue les recettes.',
      'Anomalie de la QA ou du client : relis la spec, corrige, recommite.',
    ],
    collabore: [
      { avec: 'ba', pourquoi: 'Une règle n’est pas claire ? Demande-lui plutôt que de deviner.' },
      { avec: 'qa', pourquoi: 'Ses recettes te disent si ton code respecte la spec.' },
      { avec: 'devops', pourquoi: 'Il met ton code en production quand la recette est validée.' },
    ],
    outils: {
      code: {
        usage: 'Ton outil principal.',
        steps: [
          'Exemple : php -r "var_dump(totalAvecCode([[\'prix\' => 10, \'qte\' => 2]], \'PROMO10\'));"',
          'Les fonctions des autres fichiers de src/ sont disponibles partout : réutilise-les.',
          'Explorateur › « + Fichier » : crée un fichier (chemin complet, ex. src/MonFichier.php) ; ✎ renomme ou déplace, 🗑 supprime.',
          'Terminal : ni, mv et rm font la même chose. Un fichier créé, déplacé ou supprimé part sur main au prochain commit.',
        ],
      },
      jira: { usage: 'Tes stories et les anomalies qui te sont assignées.', steps: [] },
      pipelines: { usage: 'Vérifie que ton commit passe (vert) ; lis le journal d’un job rouge.', steps: [] },
    },
    pieges: [
      'Coder de mémoire sans relire la spec.',
      'Oublier d’enregistrer (Ctrl+S) avant de tester : le terminal travaille sur les fichiers enregistrés.',
      'Oublier de commiter : la QA et le pipeline ne voient que le code commité.',
      'Recopier un calcul au lieu d’appeler la fonction qui existe déjà.',
      'Créer le fichier ailleurs que là où la story l’indique, ou changer la signature demandée.',
      'Sur une évolution, réécrire toute la fonction et casser une règle qui marchait (régression).',
    ],
    glossaire: [
      ['Commit', 'Enregistrement d’une version du code dans l’historique git.'],
      ['Signature', 'Nom de la fonction, ses paramètres typés et son type de retour.'],
      ['Anomalie (bug)', 'Écart entre ce que fait le code et ce que dit la spec.'],
      ['Régression', 'Une fonction qui marchait et ne marche plus après une modification.'],
    ],
  },
  qa: {
    metier:
      'La QA (assurance qualité) vérifie que le produit fait ce qui est demandé avant qu’il parte chez le client. Elle conçoit des cas de test, les exécute et remonte les anomalies.',
    projet: [
      'Dès qu’une spec est publiée, tu peux écrire ta recette, en parallèle du Dev.',
      'Dans Tests › Recette des lots, ajoute des cas : entrées → résultat attendu d’après la spec.',
      'Pense aux limites (pile sur un seuil, juste avant, juste après), aux valeurs vides ou négatives.',
      'Publie la recette dans le dépôt : elle devient un fichier PHPUnit joué par le pipeline.',
      'Exécute-la sur le dernier code commité.',
      'Tout est vert : valide la recette. Un cas échoue : déclare l’anomalie au Dev.',
    ],
    collabore: [
      { avec: 'ba', pourquoi: 'Ses exemples chiffrés sont tes premiers cas ; un doute sur une règle se règle avec lui.' },
      { avec: 'dev', pourquoi: 'Tes anomalies lui disent quoi corriger.' },
      { avec: 'devops', pourquoi: 'Il ne met en production que ce que tu as validé.' },
    ],
    outils: {
      tests: {
        usage: 'Ton outil principal.',
        steps: [
          'Formats : nombre (49,99), oui / non, texte, lignes de panier « 10x2; 5x1 » (prix HT x quantité).',
          'Au moins 3 cas valides pour pouvoir valider.',
          '« Voir le PHP généré » montre le vrai fichier de test.',
        ],
      },
      jira: { usage: 'Tes anomalies y sont créées, assignées au Dev.', steps: [] },
    },
    pieges: [
      'Ne tester que le cas « normal » : les erreurs se cachent aux limites.',
      'Recopier ce que renvoie le code comme résultat attendu : l’attendu vient de la spec.',
      'Valider une recette sur un vieux commit : réexécute-la après chaque correction du Dev.',
    ],
    glossaire: [
      ['Cas de test', 'Une situation (entrées) et le résultat attendu.'],
      ['Recette', 'Vérification que le livrable respecte le besoin, avant la mise en production.'],
      ['Valeur limite', 'Valeur pile sur un seuil, ou juste autour : là où le code se trompe le plus.'],
      ['PHPUnit', 'L’outil de tests automatisés de PHP.'],
    ],
  },
  dba: {
    metier:
      'Le développeur base de données écrit les requêtes SQL dont l’application a besoin (et, dans une vraie équipe, conçoit aussi les tables, les clés et les contraintes). Il garantit que les données restent justes, cohérentes, rapides à lire et protégées.',
    projet: [
      'Quand une spec est publiée, le lot a un besoin de données : lis-le dans Base de données (et les règles dans la spec Confluence). « Utilisée par » dit qui se sert de ta liste dans l’application.',
      'Explore les tables, écris la requête et essaie-la sur la base de développement.',
      'Vérifie les cas limites : lignes absentes (LEFT JOIN), valeurs NULL, statuts à exclure, égalité pile sur un seuil.',
      'Publie la requête dans le dépôt (sql/). Le lot ne part pas en production sans elle. Le pipeline l’exécute à chaque commit (job requetes-sql) : une requête en erreur ou sans les bonnes colonnes le met au rouge pour toute l’équipe.',
      'En production, le client la vérifie sur ses propres données : une requête qui rend de mauvaises lignes déclenche une anomalie à ton nom.',
    ],
    collabore: [
      { avec: 'ba', pourquoi: 'Ses règles disent quelles données compter ou exclure.' },
      { avec: 'dev', pourquoi: 'Ta requête et sa fonction PHP sont deux pièces du même lot : il calcule, tu fournis les lignes. Les règles de la spec valent pour les deux.' },
      { avec: 'devops', pourquoi: 'Il ne peut mettre le lot en production que si ta requête est publiée et que le pipeline est vert.' },
      { avec: 'qa', pourquoi: 'Elle connaît les cas limites qui font tomber une requête.' },
    ],
    outils: {
      sql: { usage: 'Ton outil principal : la base TechShop et tes requêtes.', steps: ['Choisis le lot, lis son besoin, écris, exécute, publie.'] },
      confluence: { usage: 'Les règles de chaque lot sont dans sa spec.', steps: [] },
      jira: { usage: 'Les stories du sprint de ton équipe.', steps: [] },
    },
    pieges: [
      'Oublier les lignes qui n’ont pas de correspondance (une jointure interne les fait disparaître).',
      'Comparer à NULL avec = au lieu de IS NULL.',
      'Compter les commandes annulées ou non livrées.',
      'Coller une saisie utilisateur dans une requête : c’est la porte ouverte à l’injection SQL.',
    ],
    glossaire: [
      ['Clé primaire', 'Colonne (ou groupe de colonnes) qui identifie une ligne de façon unique.'],
      ['Clé étrangère', 'Colonne qui fait référence à la clé primaire d’une autre table.'],
      ['Jointure', 'Assembler les lignes de deux tables qui se correspondent (JOIN … ON …).'],
      ['Agrégat', 'Calcul sur un groupe de lignes : SUM, COUNT, AVG, MIN, MAX, avec GROUP BY.'],
      ['Index', 'Structure qui accélère la recherche sur une colonne.'],
      ['Requête préparée', 'Requête dont les valeurs sont passées en paramètres : protège de l’injection SQL.'],
    ],
  },
  devops: {
    metier:
      'Le DevOps automatise le chemin du code jusqu’à la production : build, tests, déploiements. Il garantit que ce qui part en production est fiable, et qu’on peut revenir en arrière.',
    projet: [
      'Chaque commit sur main lance un pipeline : syntaxe PHP, recettes de la QA, qualité, déploiement en recette.',
      'Surveille les pipelines : un rouge bloque tout, lis le journal pour savoir qui doit agir.',
      'Quand la QA a validé la recette d’un lot, déclenche le job manuel de mise en production.',
      'Le client vérifie alors chaque lot livré. Anomalie en production : retour arrière possible, puis correction par le Dev.',
      'Tu tiens aussi la configuration des environnements : des demandes arrivent dans Pipelines › Environnements (panne, fuite de secret, nouvel environnement). Une seule clôture, notée en points de contrôle.',
    ],
    collabore: [
      { avec: 'qa', pourquoi: 'Son feu vert conditionne ta mise en production.' },
      { avec: 'dev', pourquoi: 'Un pipeline rouge ou une anomalie en production se règle avec lui.' },
      { avec: 'admin', pourquoi: 'Il tient les serveurs sur lesquels tu déploies.' },
    ],
    outils: {
      pipelines: {
        usage: 'Ton outil principal ; toi seul peux déclencher la production et modifier les environnements.',
        steps: [
          'Ouvre le pipeline vert, puis le job « deploy-production ».',
          'Environnements : lis la demande, compare la configuration aux « Ressources et coffre » et au .env.example, modifie, puis « Redémarrer et tester ».',
          'Lis le journal du démarrage : le message d’erreur dit quelle connexion échoue. Clôture quand tout est conforme à la demande.',
        ],
      },
      supervision: { usage: 'Vérifie la santé des serveurs avant et après un déploiement.', steps: [] },
      code: { usage: 'Lire le code et la configuration du dépôt.', steps: [] },
    },
    pieges: [
      'Mettre en production une version que la QA n’a pas validée.',
      'Relancer un pipeline rouge sans lire pourquoi il a échoué.',
      'Laisser un environnement hors production utiliser une ressource de production (base, mails, paiement réel), ou l’inverse.',
      'Écrire un mot de passe ou une clé en clair dans une variable : il finit dans les journaux.',
      'Corriger plus que ce que demande le ticket : chaque changement en production est un risque.',
    ],
    glossaire: [
      ['CI/CD', 'Intégration et déploiement continus : chaque modification est testée et livrée automatiquement.'],
      ['Pipeline', 'Suite d’étapes automatiques lancée à chaque commit.'],
      ['Environnement de recette', 'Copie de la production où l’on vérifie avant de livrer.'],
      ['Retour arrière (rollback)', 'Remettre en production la version précédente.'],
      ['Préproduction', 'Environnement le plus proche possible de la production, pour une répétition générale avant de livrer.'],
      ['Variable d’environnement', 'Réglage lu par l’application au démarrage (adresse de la base, mode debug…) : le même code tourne partout, seule la configuration change.'],
      ['Coffre de secrets', 'Stockage protégé des mots de passe et clés ; les variables y font référence au lieu de contenir la valeur.'],
      ['Contrôle de santé (health check)', 'Adresse que l’on appelle après un démarrage pour vérifier que l’application et ses connexions fonctionnent.'],
      ['Réplica', 'Copie de l’application qui tourne en parallèle pour absorber la charge.'],
    ],
  },
  admin: {
    metier:
      'L’administrateur systèmes et réseaux tient l’infrastructure debout : serveurs, réseau, comptes et droits. C’est vers lui qu’on se tourne quand quelque chose ne marche plus.',
    projet: [
      'Traite les incidents et demandes dans GLPI.',
      'Surveille les serveurs (Supervision) : un serveur en panne bloque les déploiements de toute l’équipe.',
      'Certaines interventions se font sur place, à la baie réseau de la salle serveurs (badge requis).',
    ],
    collabore: [
      { avec: 'devops', pourquoi: 'Il déploie sur tes serveurs.' },
      { avec: 'cyber', pourquoi: 'Vous traitez ensemble les incidents de sécurité.' },
    ],
    outils: {
      glpi: { usage: 'Ton outil principal : incidents, demandes, bons d’intervention.', steps: [] },
      ad: {
        usage: 'Tu administres tout l’annuaire : création des comptes, départs, mutations, groupes et droits sur les partages.',
        steps: [
          'Relis la procédure de l’entreprise dans le ticket (convention de nommage, départ, AGDLP) avant de toucher à quoi que ce soit.',
          'AGDLP : les comptes vont dans des groupes globaux (GG-), les groupes globaux dans des groupes de domaine local (DL-), et seuls les DL- reçoivent des droits sur un partage.',
          'Vérifie le résultat avec l’accès effectif du partage avant de clôturer.',
        ],
      },
      supervision: { usage: 'L’état de l’infrastructure en temps réel.', steps: [] },
    },
    pieges: ['Donner plus de droits que nécessaire.', 'Clôturer un ticket sans avoir vérifié que le problème est réglé.'],
    glossaire: [
      ['Incident', 'Interruption ou dégradation d’un service.'],
      ['VLAN', 'Réseau virtuel qui sépare des groupes de machines.'],
      ['Moindre privilège', 'Ne donner que les droits strictement nécessaires.'],
      ['Unité d’organisation (UO)', 'Dossier de l’annuaire qui range les comptes et les groupes (et reçoit les stratégies).'],
      ['AGDLP', 'Comptes → groupes Globaux → groupes de Domaine Local → Permissions : on ne donne jamais un droit à une personne directement.'],
    ],
  },
  support: {
    metier:
      'Le technicien support (niveaux 1 et 2) est la porte d’entrée des utilisateurs. Il enregistre les demandes, diagnostique, résout ce qui est courant et transmet le reste au bon niveau, sans rien perdre en route.',
    projet: [
      'Les tickets des utilisateurs arrivent dans GLPI, assignés au support.',
      'Lis la demande, qualifie-la (catégorie, urgence) et pose les questions qui manquent.',
      'Diagnostique du plus simple au plus poussé.',
      'Résous ce qui est de ton niveau, ou escalade à l’Admin avec tout ce que tu as trouvé.',
      'Vérifie avec l’utilisateur avant de clôturer.',
      'Un problème qui revient ? Écris une fiche dans Confluence.',
    ],
    collabore: [
      { avec: 'admin', pourquoi: 'Il reprend les incidents de niveau 3 (serveurs, réseau).' },
      { avec: 'cyber', pourquoi: 'Un utilisateur piégé par un faux mail, c’est pour elle, tout de suite.' },
      { avec: 'dev', pourquoi: 'Un bug dans une application de l’équipe se signale au Dev.' },
    ],
    outils: {
      glpi: { usage: 'Ton outil principal : tickets, suivis, escalades.', steps: ['Ouvre un ticket qui t’est assigné et utilise « Traiter le ticket ».'] },
      ad: {
        usage: 'Tu as une délégation sur les comptes : déverrouiller, réinitialiser un mot de passe, activer ou désactiver, gérer l’appartenance aux groupes de l’UO Groupes. Le reste (créer, déplacer, administrateurs, partages) est pour l’Admin.',
        steps: [
          'Retrouve le compte avec la recherche, puis l’onglet Compte de ses propriétés.',
          'Un mot de passe provisoire se donne avec l’obligation de le changer à la connexion.',
          'Ne fais que ce que demande le ticket : chaque droit en plus est un risque.',
        ],
      },
      confluence: { usage: 'La base de connaissances : procédures et fiches de résolution.', steps: [] },
    },
    pieges: ['Fermer un ticket sans vérifier avec l’utilisateur.', 'Escalader sans rien noter : le niveau 3 refait tout le diagnostic.', 'Donner un mot de passe sans vérifier l’identité.'],
    glossaire: [
      ['Niveau 1 / 2 / 3', 'Du plus courant (support) au plus expert (administrateur, éditeur).'],
      ['Escalade', 'Transmettre un ticket au niveau supérieur, avec le diagnostic déjà fait.'],
      ['Base de connaissances', 'Recueil de fiches pour résoudre plus vite les problèmes connus.'],
      ['Compte verrouillé', 'Bloqué après trop d’erreurs de mot de passe ; se déverrouille sans changer le mot de passe.'],
      ['Délégation', 'Droits limités donnés au support sur une partie de l’annuaire.'],
    ],
  },
  cyber: {
    metier:
      'L’analyste cybersécurité protège le système d’information : il surveille, détecte les attaques, y répond et aide l’équipe à ne pas créer de failles.',
    projet: [
      'Surveille les alertes du SIEM et traite-les par gravité.',
      'Déclare et suis les incidents de sécurité dans GLPI, avec l’Admin.',
      'Repère les mails d’hameçonnage reçus par l’équipe.',
    ],
    collabore: [
      { avec: 'admin', pourquoi: 'Il applique les mesures sur l’infrastructure (blocage, droits).' },
      { avec: 'dev', pourquoi: 'Une faille dans le code se corrige avec lui.' },
    ],
    outils: {
      siem: {
        usage: 'Ton outil principal : toutes les alertes de sécurité.',
        steps: [
          'Quand une alerte de corrélation s’ouvre (bandeau rouge), remonte le flux : filtre par gravité, par IP, par compte.',
          'Ouvre le détail des événements pour relier la source, le compte et l’hôte touchés.',
          '« Répondre à l’incident » : qualifie l’attaque, désigne ce que tu as trouvé, choisis tes mesures et écris ton rapport. Une seule clôture.',
        ],
      },
      glpi: { usage: 'Le suivi des incidents de sécurité.', steps: [] },
    },
    pieges: ['Traiter les alertes dans l’ordre d’arrivée plutôt que par gravité.', 'Bloquer sans vérifier : on peut couper un service légitime.'],
    glossaire: [
      ['SIEM', 'Outil qui centralise et corrèle les journaux de sécurité.'],
      ['Hameçonnage (phishing)', 'Faux message qui cherche à voler des identifiants.'],
      ['Injection SQL', 'Faille où une saisie utilisateur modifie une requête à la base de données.'],
    ],
  },
}
