import type { RoleId } from './roles'
import type { PcAppId } from './workstation'

// Bouton « Astuces » des fenêtres du poste : à qui demander, selon l'outil et le rôle du joueur.
// Chaque ligne décrit une SITUATION où la personne peut aider, jamais ce qu'elle répondrait.

export interface AskWho {
  /** Qui peut aider. */
  avec: RoleId | 'client'
  /** Dans quel cas aller le voir (une situation, pas une réponse). */
  quand: string
  /** Rôles à qui ce conseil s'adresse (absent : tous ceux qui ont l'outil). */
  pour?: readonly RoleId[]
}

const PROJET: readonly RoleId[] = ['ba', 'po', 'sm', 'dev', 'dba', 'qa']

export const APP_ASK: Record<PcAppId, readonly AskWho[]> = {
  work: [
    { avec: 'sm', quand: 'Un lot ne bouge plus et tu ne sais pas qui doit agir.', pour: PROJET },
    { avec: 'po', quand: 'Tu ne sais pas quel lot passe en premier.', pour: ['sm', 'dev', 'dba', 'qa'] },
    { avec: 'support', quand: 'Ton poste ou ton compte te bloque (réseau, mot de passe).', pour: PROJET },
    { avec: 'admin', quand: 'Une intervention te demande un accès ou un matériel que tu n’as pas.', pour: ['support', 'devops', 'cyber'] },
    { avec: 'support', quand: 'Tu veux savoir ce que les utilisateurs ont déjà constaté ou essayé.', pour: ['admin', 'cyber'] },
    { avec: 'cyber', quand: 'Une intervention touche à la sécurité (droits, pare-feu, compte suspect).', pour: ['admin', 'support', 'devops'] },
  ],
  outlook: [
    { avec: 'client', quand: 'Une phrase de sa demande te semble ambiguë : relis tout le mail, le contexte aide souvent.', pour: ['ba'] },
    { avec: 'po', quand: 'Tu ne sais pas si une demande reçue est prioritaire.', pour: ['ba', 'sm'] },
    { avec: 'sm', quand: 'Tu ne sais pas quand a lieu une réunion, qui y est invité ou quelle salle est prise.', pour: ['ba', 'po', 'dev', 'dba', 'qa'] },
    { avec: 'po', quand: 'Tu veux savoir qui doit venir à une cérémonie (planning, revue de sprint).', pour: ['sm'] },
  ],
  jira: [
    { avec: 'po', quand: 'Tu ne sais pas quelle story passe en premier, ou si un critère fait partie de la story.', pour: ['ba', 'sm', 'dev', 'dba', 'qa', 'devops'] },
    { avec: 'sm', quand: 'Un ticket est bloqué depuis longtemps, ou personne ne s’en occupe.', pour: ['ba', 'po', 'dev', 'dba', 'qa'] },
    { avec: 'qa', quand: 'Une anomalie qu’on t’a assignée ne dit pas clairement quel cas échoue.', pour: ['dev', 'dba'] },
    { avec: 'dev', quand: 'Tu veux savoir où en est un ticket « En cours » ou un correctif.', pour: ['po', 'sm', 'qa', 'devops'] },
    { avec: 'devops', quand: 'Tu veux savoir quand un lot validé partira en production.', pour: ['po', 'sm', 'qa'] },
  ],
  confluence: [
    { avec: 'ba', quand: 'Une règle de la spec te paraît ambiguë ou incomplète : ne devine pas.', pour: ['po', 'sm', 'dev', 'dba', 'qa', 'devops'] },
    { avec: 'po', quand: 'Tu hésites à savoir si un point fait partie du lot ou non.', pour: ['ba'] },
    { avec: 'admin', quand: 'Une procédure manque ou te paraît dépassée.', pour: ['support'] },
    { avec: 'support', quand: 'Tu veux savoir quels problèmes reviennent souvent chez les utilisateurs.', pour: ['admin'] },
  ],
  code: [
    { avec: 'ba', quand: 'Tu hésites sur une règle (un seuil, TTC ou HT, un arrondi, un cas particulier).', pour: ['dev'] },
    { avec: 'po', quand: 'La story ne te dit pas clairement le fichier ou la signature attendus.', pour: ['dev'] },
    { avec: 'qa', quand: 'composer test échoue et tu ne vois pas quelle situation le cas vérifie.', pour: ['dev'] },
    { avec: 'dba', quand: 'Ta fonction s’appuie sur des données : mettez-vous d’accord sur les colonnes.', pour: ['dev'] },
    { avec: 'devops', quand: 'Ton commit fait échouer un job du pipeline que tu ne comprends pas.', pour: ['dev'] },
    { avec: 'dev', quand: 'Tu veux savoir à quoi sert un fichier ou ce qu’a changé un commit.', pour: ['devops'] },
  ],
  sql: [
    { avec: 'ba', quand: 'Tu ne sais pas quelles lignes compter ou exclure (statut, période, seuil).', pour: ['dba', 'dev'] },
    { avec: 'dev', quand: 'Tu veux savoir comment le code PHP utilisera ta requête.', pour: ['dba'] },
    { avec: 'qa', quand: 'Tu cherches les cas limites qui pourraient faire tomber ta requête.', pour: ['dba'] },
    { avec: 'dba', quand: 'Tu veux savoir ce que renvoie la requête publiée d’un lot.', pour: ['dev'] },
  ],
  tests: [
    { avec: 'ba', quand: 'Un exemple de la spec ne te suffit pas pour savoir quel résultat attendre.', pour: ['qa'] },
    { avec: 'dev', quand: 'Une recette échoue et tu veux savoir si un correctif est en cours.', pour: ['qa'] },
    { avec: 'devops', quand: 'Tu veux savoir si le pipeline rejoue bien ta recette publiée.', pour: ['qa'] },
  ],
  pipelines: [
    { avec: 'dev', quand: 'Un job est rouge à cause du code (syntaxe, recette qui échoue).', pour: ['devops'] },
    { avec: 'qa', quand: 'Tu ne sais pas si la recette d’un lot a été validée.', pour: ['devops', 'dev'] },
    { avec: 'admin', quand: 'Un serveur, une base ou un service ne répond pas pendant un déploiement.', pour: ['devops'] },
    { avec: 'cyber', quand: 'Une demande parle d’un secret exposé ou d’une clé compromise.', pour: ['devops'] },
    { avec: 'devops', quand: 'Tu veux savoir quand ton code partira en production, ou lire un job que tu ne comprends pas.', pour: ['dev'] },
  ],
  glpi: [
    { avec: 'admin', quand: 'Le problème dépasse le poste de l’utilisateur (serveur, réseau) : escalade avec ton diagnostic.', pour: ['support'] },
    { avec: 'cyber', quand: 'Un ticket ressemble à une attaque (faux mail, compte suspect, fichiers chiffrés).', pour: ['support', 'admin'] },
    { avec: 'support', quand: 'Il te manque ce que l’utilisateur a constaté ou déjà essayé.', pour: ['admin', 'cyber'] },
    { avec: 'admin', quand: 'Une mesure doit être appliquée sur l’infrastructure (pare-feu, comptes).', pour: ['cyber'] },
  ],
  ad: [
    { avec: 'admin', quand: 'La demande sort de ta délégation (créer ou déplacer un compte, toucher à un partage).', pour: ['support'] },
    { avec: 'support', quand: 'Tu veux savoir ce que l’utilisateur a demandé exactement, ou s’il a été vérifié.', pour: ['admin'] },
    { avec: 'cyber', quand: 'Un compte a un comportement qui te paraît suspect.', pour: ['admin', 'support'] },
  ],
  supervision: [
    { avec: 'admin', quand: 'Un serveur passe à l’orange ou au rouge et ce n’est pas ton périmètre.', pour: ['devops', 'support', 'cyber'] },
    { avec: 'devops', quand: 'Une alerte apparaît juste après une mise en production.', pour: ['admin', 'support'] },
    { avec: 'cyber', quand: 'Une charge ou un trafic inhabituel n’a pas d’explication.', pour: ['admin'] },
  ],
  siem: [
    { avec: 'admin', quand: 'Une mesure doit être appliquée sur l’infrastructure (pare-feu, comptes, serveurs).', pour: ['cyber'] },
    { avec: 'support', quand: 'Tu veux savoir si des utilisateurs ont signalé quelque chose d’étrange.', pour: ['cyber'] },
    { avec: 'dev', quand: 'L’attaque semble viser l’application elle-même.', pour: ['cyber'] },
  ],
  cmd: [
    { avec: 'support', quand: 'Ton poste n’a plus de réseau : préviens le support plutôt que de bricoler.', pour: ['ba', 'po', 'sm', 'dev', 'dba', 'qa', 'devops'] },
    { avec: 'admin', quand: 'Ton diagnostic montre que la panne ne vient pas du poste.', pour: ['support'] },
  ],
  guide: [],
}
