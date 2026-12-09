# CLAUDE.md — Reprise du projet « Open Space Simulator »

Tu reprends un jeu 3D web pédagogique (BTS SIO). Il existe un **prototype mono-fichier jouable**
(`prototype/oss-v1.html`, Babylon.js + Vue par CDN) qui **valide le gameplay**. Ta mission : le
**ré-implémenter dans un projet Vue.js propre et modulaire** (Vite + Vue 3), sans régression de
comportement, puis continuer la feuille de route.

Lis d'abord `docs/conception.md` (source de vérité produit) et ce fichier. Le prototype est une
**référence de comportement**, pas un modèle de code : n'y recopie pas le style mono-fichier.

## Règles de travail

- **Ne pas co-signer les commits** (pas de ligne `Co-Authored-By`).
- Commits petits et par incrément jouable. Branche de travail, pas de commit direct sur `main`.
- Conserver le comportement du prototype (feutrage des entrées quand une UI est ouverte, logique
  d'assise, mini-jeu PO). Vérifier à l'écran.
- **Décision du 02/12/2026** : le client est passé en **vue à la première personne** (on vise un poste
  au réticule) avec un **rendu plus réaliste** (ombres, textures procédurales, mobilier détaillé,
  persos aux proportions humaines). La caméra 3ᵉ personne et le low-poly du proto sont abandonnés ;
  voir `docs/conception.md` §14bis. Garder des performances correctes sur PC de salle (meshes
  statiques fusionnés, pas d'assets lourds).
- Le jeu est **pour des étudiants** : rester lisible, sobre, sans contenu inapproprié.

## Stack cible

- **Client** : Vite + **Vue 3** (`<script setup>`), **Pinia** pour l'état, **Babylon.js** (npm, pas CDN)
  pour la 3D. TypeScript recommandé.
- **Rendu vs UI** : Babylon tient la scène 3D ; Vue tient l'**overlay HUD** et les **fenêtres du
  poste** (OS/apps/mini-jeux). Les deux partagent l'état via Pinia (le prototype partage un objet
  `hud` réactif — remplace-le par des stores).
- **Serveur (V4+)** : **Node autoritatif** temps réel (WebSocket, p. ex. **Colyseus**). Il tient
  l'horloge de journée, le moteur d'événements **scripté + aléatoire à graine (PAS de LLM)**, le
  score. Les clients n'affichent que ce que le serveur valide. Le prototype est 100 % local : isole
  dès maintenant la logique « monde/état » pour la rendre portable côté serveur ensuite.

## Arborescence proposée

```
client/
  src/
    main.ts  App.vue
    game/
      engine.ts            # bootstrap moteur + boucle de rendu
      world/               # office.ts, desks.ts, meetingRooms.ts, serverRoom.ts, decor.ts
      player/
        avatar.ts          # perso articulé (PNJ, autres joueurs en V4 ; anim marche/assise)
        controller.ts      # déplacement ZQSD, assise/lever
        camera.ts          # caméra première personne (souris pointer-lock, A/E)
      interaction.ts       # prompts de proximité + occupation des postes
    data/
      roles.ts             # les 7 rôles
      icons.ts             # icônes SVG
      quests/po.ts         # banque PO (user stories + backlog)  ← à étendre, voir plus bas
    stores/
      game.ts              # Pinia : rôle courant, points, zone, état du poste (pcOpen/pcApp)
      quests.ts            # tirage sans remise des quêtes
    ui/
      Hud.vue RoleCard.vue RoleSelector.vue Shortcuts.vue Prompt.vue
      pc/ Desktop.vue Window.vue Taskbar.vue
      pc/apps/ WorkApp.vue + un dossier par outil réaliste (voir ci-dessous)
      pc/minigames/po/ UserStories.vue BacklogPriority.vue
    styles/ theme.css       # thème graphite #22262b + accent turquoise #12b5a6
server/    # V4+ : Node autoritatif (Colyseus)
shared/    # types partagés client/serveur (rôles, état, events)
```

## Outils du poste (décision du 02/12/2026)

Les applis du poste imitent les vrais outils (sans marque ni logo officiels) : **Outlook** (courrier +
calendrier semaine de travail, réunions avec salles), **Jira** (tableau Scrum glisser-déposer, backlog,
fiche ticket), **Confluence** (arbre de pages, édition), **VS Code** (explorateur, recherche, git, éditeur
coloré, terminal PHP : `php -r`, `php -l`, `composer test` exécutés en vrai PHP 8.3 WebAssembly), **Tests** (campagne de
recette), **GLPI** (tickets, suivis), **Supervision** et **SIEM** (flux déterministes à graine,
`logic/monitoring.ts` / `logic/securityEvents.ts`). Données : `data/apps/*`, `data/people.ts`, stores
dédiés (`mail`, `calendar`, `jira`, `docs`, `code`, `tests`, `glpi`, `clock`).

**Chaque rôle n'a que ses outils** (`ROLE_APPS` dans `data/workstation.ts`, appliqué par le bureau et
par `game.openApp`) — un PO n'a pas le code :

| Rôle | Outils |
|------|--------|
| BA, PO, SM | Mon poste, Outlook, Jira, Confluence |
| Dev | + VS Code, Pipelines |
| QA | + Tests |
| DevOps | Mon poste, Outlook, Pipelines, VS Code, Supervision, Jira, Confluence |
| Admin | Mon poste, Outlook, GLPI, Active Directory, Supervision, Confluence |
| Cyber | Mon poste, Outlook, SIEM, GLPI, Supervision |
| Support | Mon poste, Outlook, GLPI, Active Directory, Supervision, Confluence |

Tous les rôles ont aussi le **Guide du métier** (`ui/pc/apps/guide/Guide.vue`, contenu `data/guides.ts`) : le
métier, les étapes du projet, l'usage de chaque outil du rôle, avec qui travailler, les pièges et un glossaire.
On peut aussi y lire le guide des autres rôles.

**Bouton « 💡 Astuces »** (décision du 07/12/2026) dans la barre de titre de chaque fenêtre du poste (`Window.vue` prop `app`,
panneau `ui/pc/AppTips.vue`, logique pure `logic/appTips.ts`) : à quoi sert l'outil pour ce rôle, ce qui l'y attend
(`todoFor`, ou dans quel outil aller), comment s'y prendre (`TOOL_BASICS` + `ROLE_GUIDES[r].outils`) et **à qui demander**
(`data/appTips.ts`, `APP_ASK` : une *situation* par personne, jamais ce qu'elle répondrait ; nom du joueur connecté qui tient
le rôle, sinon le collègue PNJ). Même règle que F1 : la forme, jamais la réponse.

**Postes Linux** (décision du 05/12/2026) : Admin, Support et Cyber (`LINUX_ROLES`, `osFor` dans `data/workstation.ts`,
`game.pcOs`) ont un bureau façon GNOME (`ui/pc/LinuxPanel.vue`, dock, vue d'ensemble, fenêtres arrondies) et un
**Terminal** bash (`logic/network/shell.ts` : `ip a`, `ip r`, `ping`, `nslookup`, `host`, `sudo dhclient`, réponses
tirées du vrai réseau comme `cmd.ts`). Sur un poste d'îlot d'équipe (où le support vient tester), le poste reste Windows. Comme le guide F1, il explique la forme, **jamais les réponses**.
Le travail réel de chaque rôle passe par ces outils (voir « Projet d'équipe en PHP » plus bas). Les fenêtres du poste sont **carrées façon Windows** (réduire / agrandir / fermer).

## Tâches par rôle et guide (décision du 03/12/2026, cf. `docs/parcours-roles.md`)

- **Moteur commun** `logic/tasks.ts` (pur, portable serveur) : types `trier`, `ordonner`, `composer`,
  `completer`, `choisir`, `trouver` (+ `stories` pour l'atelier PO), barème `scoreTask` → **score sans
  correction**, **une seule tentative**, tirage `pickNext` **sans répétition, difficulté croissante**.
- **Banques** `data/tasks/<rôle>.ts` : une ligne par tâche via `bank(role)` (`build.ts`). 2 tâches
  **tuto** + ≥ 8 tâches par rôle, toutes ancrées au projet du lobby (`PROJECT`, TechShop). Les anciennes
  banques PO (`data/quests/po.ts`) sont converties en tâches. Objectif ~100 par rôle.
- **« Mon poste »** (`ui/pc/apps/work/`) : présentation du rôle → onglets « Mon travail » (projet),
  « Projet de l'équipe » et « Entraînement » (ces tâches, facultatives, aide sur la **forme** uniquement). Progression gardée **par rôle**
  (`stores/tasks.ts`) pour la rotation des rôles.
- **Guide « Que faire ? »** (`ui/GuideTip.vue`, logique `logic/guide.ts`) : infobulle en haut de
  l'écran (touche **F1** ou clic) avec l'objectif du moment, les étapes, où trouver l'info et les
  touches. Il dit quoi faire et où cliquer, **jamais la réponse**. Il reste affiché devant le poste (en bas, au-dessus
  de la barre des tâches) et suit **tout** le travail du rôle : urgences (panne, attaque) puis lot du projet puis missions
  (bons d'intervention, AD, interventions support, environnements, demandes du jour, daily à planifier pour le SM), chacun
  avec sa marche à suivre « Comment faire » (`PROJECT_STEPS`, `MISSION_HOW`). Le sélecteur de rôle (test) est
  sous le panneau équipe.

## ATH (décision du 03/12/2026, cf. `docs/Pack_maquettes_OpenSpace/` : `ATH_specs.md` + `ATH_maquette.html`)

- Style carré / rétro : tokens `--ath-*` dans `styles/ath.css` (accent ambre `#F5B83D`, bordures 2 px,
  ombre dure), polices IBM Plex Mono + Chakra Petch embarquées (`@fontsource`). Le bureau Windows du
  poste garde son thème (`theme.css`).
- `ui/Hud.vue` : calque maquetté en **1600×900** mis à l'échelle de la fenêtre, panneaux ancrés aux coins.
  Haut-gauche `RoleCard` (niveau/XP = points de tâches du rôle, tâches du rôle : intro, tuto, réunions,
  objectif du jour) ; haut-droite `TeamPanel` (horloge, sprint, énergie/stress, **autres joueurs connectés** de sa zone — liste `roster` envoyée par le serveur, pas de PNJ) ;
  bas-gauche `TaskTracker` (tâche « Mon poste », tickets Jira/GLPI du rôle, info-bulle au survol) ;
  bas-centre `Hotbar` 6 touches + `Inventory` (sac 18 cases, glisser vers la barre) ; `Phone`
  (**téléphone façon Android** : accueil, Messages, Mail, Agenda ; ouvert par T ou la barre rapide, pas
  de bouton à l'écran).
- Logique pure `logic/hud.ts` (niveaux, statut déterministe des collègues, énergie/stress) ; stores
  `inventory.ts` et `vitals.ts`. Touches : **1–6** barre rapide, **I** sac, **T** téléphone, **G**
  interagir (E reste la rotation caméra), Échap ferme sac et téléphone.

## Étage, places assises et inventaire (décision du 03/12/2026)

- **Plan** dans `game/world/layout.ts` (source unique : construction, zones, apparition dans le hall
  d'entrée) : 6 îlots de 2 × 3 postes (`desks.ts`), 2 salles de réunion vitrées au nord avec écran de
  réservation piloté par le calendrier (`logic/rooms.ts`), cabine téléphonique, espace détente,
  cafétéria, hall (casiers, logo TechCorp), **salle serveurs fermée à badge** (Admin et Cyber seulement,
  `SERVER_ACCESS` dans `stores/game.ts`), façades vitrées sur une vue de ville procédurale, horloge
  murale à l'heure du jeu. Panneaux texte : `world/signs.ts` (canvas).
- **Places assises génériques** (`world/seats.ts`, `SeatRegistry`) : `desk` ouvre le poste fixe ;
  `meeting` / `sofa` / `stool` / `booth` assoient sans UI. G ou un déplacement pour se lever.
- **Inventaire** (`ui/Hotbar.vue`, `stores/inventory.ts`, objets `data/items.ts`) : portable (même
  bureau Windows, cadre portable, seulement assis, posé en 3D devant soi ; le refermer ne lève pas),
  téléphone (`ui/Phone.vue`), badge (affiche ses accès), café (+25 énergie, recharge en s'asseyant à la
  cafétéria). Notifications (`ui/Toasts.vue`) : nouveau mail, rappel 5 min avant une réunion.
- **PNJ vivants** (`logic/npcs.ts`, pur et à graine ; rendu `game/npcs.ts`) : assis la plupart du temps, au plus
  2 debout à la fois ; ils vont de temps en temps au café, à la fontaine, à l'imprimante, au kanban, à la
  fenêtre ou voir un collègue, en suivant les allées (`NAV`, `NPC_SPOTS` dans `layout.ts`, chemins
  `logic/nav.ts`), puis reviennent à leur poste. Les PNJ en réunion restent assis.
- **Personnages** (`game/player/avatar.ts`, PNJ, managers et autres joueurs) : visage (yeux, sourcils, nez, bouche,
  oreilles), coiffures (court, rasé, long, chignon, bouclé), barbe et lunettes, tenues t-shirt / chemise / pull /
  veste tirées à graine ; la couleur du rôle reste celle du haut. Pièces fusionnées par articulation et matériau.

## Inventaire du prototype → où regarder dans `oss-v1.html`

Tout est dans un seul fichier. Les repères (constantes/fonctions) :

- **Rôles** : `const ROLES` (7 rôles : ba, po, sm, dev, qa, admin, cyber — `id,court,nom,color,mission`).
- **État UI** : `const hud = Vue.reactive({...})` (rôle courant, zone, points, état du poste `pcOpen`/
  `pcApp`, calendrier, specs, `po{...}`). → à éclater en stores Pinia.
- **Scène 3D** : `createScene()` — sol/murs, **bureaux** `desk()` (+ boucle de placement, tableau
  `DESKS` avec siège/point d'interaction/occupation), **PNJ** `character()`/`seatNPC()`, **salles de
  réunion** `meetingRoom()` (porte côté open space), **salle serveurs**, **décor** `plant()`/`sofa()`/
  `cooler()`/`shelf()`/`poster()`.
- **Avatar joueur** : `character("#...")` + `collider` (ellipsoïde, `moveWithCollisions`).
- **Caméra 3e personne** : `ArcRotateCamera` — suivi centré sur le perso (target lerp), **au-dessus et
  derrière**, souris via **pointer lock** (`pointermove` → alpha/beta), **molette** zoom, léger
  recalage dans le dos quand on avance (bloc `getDirection(Axis.Z)`), relâche le pointer lock quand une
  UI est ouverte.
- **Déplacement & entrées** : boucle `onBeforeRenderObservable` (mouvement relatif caméra, anim marche),
  handlers `keydown/keyup` (ZQSD, G interagir, H chat), `isTyping()` et gardes `pcOpen/chatOpen` pour
  **ne pas déclencher les raccourcis pendant la saisie**.
- **Postes en libre accès** : `INTER` (zones de proximité), `sitAt()`/`standUp()` (assise, occupation
  `DESKS[i].occupied`, un poste occupé affiche « Poste occupé » et n'est pas prenable).
- **OS du poste** : HUD markup `div.pcback > .pc > .os` — icônes bureau (`PCAPPS`), fenêtre, barre des
  tâches ; apps : `work` (mini-jeu du rôle), `jira`, `glpi`, `code`, `cal`, `specs` (remplacées par les
  outils réalistes ci-dessus).
- **Mini-jeu Product Owner** : banque `PO_STORY_SETS` (atelier user stories, 3 bonnes + pièges) et
  `PO_BACKLOG_SETS` (priorisation), **tirage sans remise** (`sQ`/`bQ`, `poNextStory`/`poNextBacklog`),
  validation (`poValidateStories`/`poValidateBacklog`) → **score sans jamais montrer la correction**,
  compteur `hud.points`.
- **Thème** : panneaux opaques graphite `#22262b`, accent turquoise `#12b5a6`, coins ~4px.

## Principes de gameplay à respecter (issus de la conception)

- **Rôle tiré au hasard** par joueur ; le mini-jeu du poste dépend du rôle.
- **Mini-jeux : ne rien guider.** L'étudiant fait le travail (blocs à placer, ordonner, compléter,
  choisir la bonne formulation). Le retour est un **score**, jamais une correction qui révèle la
  réponse. Décliner le modèle PO aux autres rôles : Dev (code à compléter/débugger), BA (specs depuis
  un mail client / appel d'offre — c'est la boucle qui fait gagner l'appel d'offre), QA (tests),
  Cyber (events d'attaque), etc.
- **Banque de quêtes** : viser **~100 scénarios par type**, **tirés sans répétition** sur une partie.
  La structure `sset(...)`/`bset(...)` du proto est faite pour s'étendre ligne à ligne.
- **PNJ & événements** : **scriptés + aléatoire à graine** (reproductible, réglable par le prof).
  **Jamais de LLM.**
- **Autonomie** : seulement de petits tips contextuels ; les joueurs s'auto-organisent (emploi du temps
  piloté notamment par le Scrum Master).

## Feuille de route (détail en `docs/conception.md` §14)

Fait dans le proto : V1–V3 + amorces locales de postes/assise/OS + 1ᵉʳ mini-jeu (PO).
À faire : **V4** multijoueur réseau (serveur autoritatif, synchro avatars + état), **V5** tâches &
circulation (BA→PO→Dev→QA→Admin), **V6** IA & events (appels d'offres, relances, attaques, pannes),
**V7** score composite, **V8** journées & comptabilisation. Et décliner les mini-jeux sur tous les rôles.

## Première étape suggérée

1. Scaffolder `client/` (Vite + Vue 3 + TS + Pinia), installer `babylonjs`.
2. Porter la **scène + caméra + déplacement + assise** (game/) à l'identique du proto, vérifier à
   l'écran.
3. Porter le **HUD** et l'**OS du poste** en composants Vue + stores Pinia.
4. Porter le **mini-jeu PO** (data/quests + stores/quests + ui/.../po), garder le tirage sans remise.
5. Puis attaquer la **feuille de route** (serveur à partir de V4).

## Rôle DevOps (décision du 03/12/2026)

- 8ᵉ rôle `devops` (Nathan Lopez), entre la QA et la production dans la chaîne ; Admin passe « en appui »
  (`SUPPORT_ROLES`) avec SM et Cyber. Banque `data/tasks/devops.ts` (2 tuto + 11 tâches).
- Outil **Pipelines** (`ui/pc/apps/pipelines/`, logique pure `logic/pipelines.ts`, store `pipelines`) :
  build → tests → qualité → déploiement recette → production (**manuelle, DevOps seulement**),
  environnements avec historique et retour arrière. Chaque commit VS Code sur `main` lance un pipeline
  dont les jobs `lint-php` et `tests-recette` **exécutent vraiment** `php -l` et les recettes de la QA sur
  le code commité (le bug TS-44 de `src/Panier.php` rend le pipeline #409 rouge tant que le Dev ne l'a pas corrigé). Les Devs voient les pipelines mais ne
  déploient pas en production.
- **Environnements** (décision du 06/12/2026) : Pipelines › Environnements (`ui/pc/apps/pipelines/EnvConfig.vue`) tient la
  configuration de chaque environnement : variables, secrets (références au **coffre**, valeurs jamais affichées), règles de
  déploiement (approbation, branche, réplicas), création (vide ou copie) et suppression (pas la production). Logique pure
  `logic/envconfig.ts` : **démarrage simulé** qui lit la config comme l'appli et rend le vrai message d'erreur (SQLSTATE,
  clé révoquée, hôte inconnu…), zones production / hors production (`crossZone`). Infra et config saine `data/envconfig.ts`
  (bases, Redis, capteur de mails / relais SMTP, paiement bac à sable / réel, coffre, `.env.example`).
- **Demandes DevOps** `data/interventions/devops.ts` (2 tuto + 7, store `stores/envconfig.ts`, local au joueur comme l'AD) :
  recette en panne après rotation, debug en production, mails de recette chez les clients, branches non protégées, recette
  sur la base de prod, clé de paiement exposée et révoquée, paiement en bac à sable en prod, créer la préproduction, Black
  Friday (réplicas + sessions). Une à la fois, clôture **unique** → « n / m points de contrôle » sémantiques (`allowed` borne
  ce qu'on a le droit de changer), points du rôle. `logic/envconfig.test.ts` : rien faire < 100 %, solution de référence = 100 %.
  Seul le DevOps modifie ; les autres consultent. Pas encore relié au pipeline partagé (les jobs de déploiement ignorent la config).

## Temps de jeu et daily (décision du 03/12/2026)

- **Horloge** `logic/clock.ts` (pur) : une journée 9 h → 18 h dure **10 min réelles** (`DAY_REAL_SECONDS`).
  Le daily du calendrier dure **1 min 30 réelle** (`DAILY_REAL_SECONDS`) quelle que soit sa durée de jeu :
  le temps y ralentit et le reste de la journée accélère d'autant. `stores/clock.ts` expose `day`,
  `minutes`, `realSeconds`, `realAt(jour, minute)` et `advance(s)` (avance rapide pour les tests).
- **Daily** (`logic/daily.ts`, `stores/daily.ts`, `ui/daily/DailyRoom.vue`) : à l'heure du daily, les
  invités sont **connectés d'office** à une salle virtuelle vue de dessus (toute l'équipe autour de la
  table). **Seul le Scrum Master écrit** et **donne la parole** (clic sur un membre) ; les membres non
  joués font leur point scripté (`UPDATES`, ancré TechShop). Sans SM joueur, un SM automatique donne la
  parole dans l'ordre (`autoFloor`) et rédige le compte rendu. Le joueur qui a la parole parle à voix
  haute en classe. Écran de fin avec le compte rendu.
- **Le daily n'est pas dans l'agenda au départ** : c'est le Scrum Master qui le planifie (Outlook ›
  Calendrier, type « Daily stand-up ») ; mail de Claire au SM et rappel dans sa carte de rôle.
- **Réunions récurrentes** (décision du 07/12/2026) : `repeat: 'daily'` sur un événement = chaque jour ouvré à partir de
  son `day` (un daily est répété par défaut à la création). Ne jamais tester `e.day === jour` : passer par `occursOn(e, jour)`
  (`logic/recurrence.ts`), utilisé par l'horloge, le daily, les écrans de salle, les rappels, l'agenda, la carte de rôle et
  les conflits de salle (`shareADay`). Modifier ou supprimer une occurrence agit sur toute la série.

## Interventions physiques de l'Admin (décision du 03/12/2026)

- **Baie réseau** dans la salle serveurs (`game/world/networkRack.ts`, mur est) : panneau de brassage,
  switch d'étage SW-ETAGE-01 (24 ports), pare-feu FW-01. La face avant 3D reflète le brassage et les
  LED des ports. On vise le switch ou le pare-feu et **G** ouvre l'équipement (`ui/equipment/`).
- **Switch** : brassage au clic (prise murale → port) + **console série** façon IOS sans marque
  (`logic/network/cli.ts` : modes `>`/`#`/`(config)`, abréviations, `?`, `interface range`, VLAN,
  access/trunk, `shutdown`, `show vlan brief` / `show interfaces status` / `show run`, `write memory`).
- **Pare-feu** : interface web (VPN nomades : protocole, pool, annuaire + groupe, double
  authentification ; règles lues de haut en bas avec refus final ; « Appliquer » obligatoire).
  Les contrôles sont **sémantiques** (`decide()` simule les flux) : plusieurs solutions sont acceptées.
- **Bons d'intervention** (`data/interventions/admin.ts`, 2 tuto + 7) : ticket GLPI assigné à l'Admin,
  rappel dans « Mon poste », clôture **unique** → score « n / m points de contrôle », jamais la correction ;
  points ajoutés à ceux du rôle (`stores/network.ts`). Exemples : raccorder des postes, VLAN imprimantes,
  isoler un poste infecté (le brassage ne suit pas la doc), borne Wi-Fi en trunk, débloquer le
  télétravail par VPN, moindre privilège.

## Projet d'équipe en PHP (décision du 03/12/2026)

Le cœur du jeu n'est plus une série de tâches par jour : **l'équipe réalise un projet commun**, l'API
PHP de TechShop (dépôt `techshop-api`), découpé en **lots**. Chaque rôle est **indispensable** : il est le
seul à faire avancer son étape. **Pas d'objectif du jour** : chaque équipe avance à son rythme, les points
montent avec l'avancement réel.

- **Chaîne d'un lot** (`logic/project.ts`, pur ; état `stores/project.ts`, actions nommées portables
  serveur) : `besoin` (mail du client au BA et au PO) → `spec` (BA) → `pret` (PO : ticket Jira dans le
  sprint + squelette PHP commité) → `valide` (QA) → `livre` (DevOps, prod conforme) ou `incident`.
  Une demande du client arrive à chaque spec publiée (2 au départ ; TS-44 est déjà en cours).
- **BA** (`work/SpecWorkshop.vue`) : trie les phrases du mail (règle / contexte / hors périmètre),
  rapproche chaque règle de sa formulation testable (pool mélangé de toutes les formulations), chiffre
  les exemples, publie → page Confluence `SPEC — …`. **Ce texte est ce que l'équipe construit** : une règle
  ratée chez le BA devient un bug en production.
- **PO** (`work/StoryWorkshop.vue`) : compose la story, coche les critères (règles de la spec + demandes
  hors périmètre en pièges), estime, envoie au sprint.
- **Dev** : écrit **à la main** la fonction PHP du lot dans VS Code (`php -r`, `php -l`, `composer test`).
  Les lots se réutilisent (TS-63 appelle `totalAvecCode()` de TS-44 et `fraisDePort()` de TS-61) ; tout
  `src/*.php` est chargé (autoload Composer).
- **Fichiers et évolutions** (décision du 07/12/2026) : pas de file de tickets Dev à part, les stories se répartissent au
  daily. Les premiers lots arrivent avec un squelette ; ceux marqués `scaffold: false` non : le Dev **crée le fichier**
  (VS Code : « + Fichier », ✎ renommer/déplacer, 🗑 supprimer, ↶ annuler ; terminal `ni`, `mv`, `rm` ; état A/M/D,
  `stores/code.ts` `create`/`rename`/`remove`/`discard`, un `null` dans `commitFiles` supprime). La fonction est cherchée
  dans tout `src/` (`lotFile`, `lotSource`). Une **évolution** (`evolves: <lot parent>`, même `code`) arrive quand le
  parent est livré : le client change une règle, le Dev **modifie le code existant** (`baselines` : il doit différer de
  la version livrée), la recette part des cas du parent, et l'évolution remplace le parent (`superseded`) dès qu'elle est prête.
- **QA** (Tests › « Recette des lots », `tests/Recette.vue`) : tableau de cas entrées → attendu, écrit en
  parallèle depuis la spec, généré en vrai PHPUnit (`tests/XxxTest.php`), joué sur main ; anomalie Jira
  au Dev ou validation. La qualité de la recette est mesurée **sans la montrer** : cas conformes à la
  référence × **mutants** détectés.
- **DevOps** : met en production ; le client joue alors ses **tests d'acceptation cachés** sur le code
  livré → `livre` (+ revenus continus `valeur` pts/min) ou `incident` (mail du client, bug Jira, −20).
- **SM, Admin, Cyber** : en appui pour l'instant (texte dans « Mon travail ») ; leurs étapes projet
  (revue sécurité du code, environnements/BDD, déblocage) sont la prochaine étape.
- **Données** `data/project/lots.ts` : un lot = mail, règles + formulations + exemple chiffré, pièces de
  story, contrat (fichier, signature), `reference`, `mutants`, `acceptance` (internes, jamais montrés).
  `logic/project.test.ts` vérifie chaque lot **en vrai PHP** (référence verte, mutants tués, squelette rouge).
- **PHP** : `php/harness.ts` (pur : script de test, `php -l`, `php -r`), `php/worker.ts` + `php/runner.ts`
  (PHP 8.3 WebAssembly `@php-wasm/web-8-3` dans un Worker, délai max, chargé à la 1ʳᵉ utilisation),
  `php/active.ts` (exécuteur injectable : `nodeRunner.ts` / `@php-wasm/node-8-3` dans Vitest, conteneur en
  V4). Vite : n'exclure que `@php-wasm/web-8-3` du pré-bundling (universal dépend de modules CommonJS).
- **Points** (`POINTS`) : spec ×20, story ×10, recette ×20 (× score), anomalie déclarée +3, livraison +40
  (+20 si le code livré est celui recetté), correctif +15, incident −20, + revenus des lots en prod.

## Départ scripté et relais des collègues (décision du 09/12/2026)

- **Personne ne reste sans travail ni bloqué** : des lots démarrent déjà avancés par les collègues (`startAt: 'spec' | 'pret'`
  dans `data/project/lots.ts` : TS-61 prêt, TS-62 et TS-63 spec publiée), donc BA, PO, Dev, QA ont une tâche dès la 1ʳᵉ minute.
  Les tests de chaîne complète le coupent (`setScriptedStart(false)`).
- **Relais** (`logic/relay.ts`, pur ; machinerie dans `stores/project.ts`) : `blockerOf` dit quel rôle fait attendre un lot
  et pour quelle étape (spec, story, code, sql, recette, prod). Au bout de `RELAY_DELAY` (45 s si aucun joueur ne tient le rôle,
  5 min s'il est tenu ; prévenu 1 min avant), le **collègue PNJ** fait l'étape (solution de référence, recette des exemples de la
  spec, déploiement `pipelines.autoDeploy`) **sans points**. Présence : le joueur en solo, la liste des joueurs connectés en ligne
  (`setPresence`, appelé par `hub.pushRoster`). Le serveur seul relaie (`!isReplica()`).
- **Interface** : `ui/pc/apps/work/RelayHint.vue` (compte à rebours dans « Mon travail », ateliers BA / PO, et « Où en est l'équipe »).

## Immersion pédagogique (décision du 03/12/2026)

Chaque élément d'immersion porte une information sur le métier ou le projet (rien de purement décoratif).

- **Management visuel** (`game/world/wallboard.ts`, logique pure `logic/wallboard.ts`) : le **kanban** physique
  recopie le sprint Jira (un post-it par ticket, rouge pour une anomalie de production) ; l'**écran mural** à
  côté montre les lots et leur étape, le dernier pipeline, la version en production et les revenus. Bandeau
  rouge si pipeline en échec, clignotant si **incident en production** (des PNJ viennent alors voir l'écran,
  `NpcSim.gather`).
- **Son** (Web Audio, tout synthétisé, aucun fichier) : `audio/context.ts` (débloqué au 1ᵉʳ clic, bus effets /
  ambiance), `audio/sfx.ts` (notification, mail, réussite, échec, alarme, points, question),
  `audio/reactions.ts` (sons branchés sur les stores), `audio/ambience.ts` (murmure, claviers, téléphones au
  loin, ventilation de la salle serveurs ; mélange par zone, baissé devant un écran). Réglages `stores/audio.ts`
  (gardés en localStorage), touche **M** pour couper.
- **Collègues PNJ** (`data/colleagues.ts`) : 8 collègues d'autres équipes de TechCorp, un par poste PNJ. On
  les vise et **G** pour parler : répliques de bons réflexes du métier ou commentaire de la situation
  (incident, pipeline rouge, livraison) — jamais de réponse.
- **Questions au poste** (`data/questions.ts` ≥ 8 par rôle, `logic/visits.ts`, `stores/colleagues.ts`,
  `ui/colleagues/VisitDialog.vue`) : quand le joueur travaille à son poste fixe, un collègue vient de temps en
  temps (à graine) avec une question du métier du joueur. **Impossible à passer** (Échap sans effet), une
  seule réponse, +5 points (XP du rôle) si juste, **la bonne réponse n'est jamais affichée**.
- **Intégration** (décision du 04/12/2026 ; `logic/welcome.ts`, `stores/welcome.ts`, `game/manager.ts`,
  `game/world/onboarding.ts`, `ui/colleagues/WelcomeDialog.vue`) : chaque joueur commence **seul** dans la
  **salle d'intégration** (`ONBOARDING` dans `layout.ts`, salle aveugle hors de l'étage ; en ligne, les autres
  joueurs qui s'y trouvent ne sont pas affichés). Claire Martin (directrice des projets) y explique le rôle
  (métier du guide) et l'organisation du projet (tableau « comment avance un lot » : chaîne client → BA → PO →
  Dev/DBA → QA → DevOps → client, rôles en appui, équipes ; rôle et équipe du joueur en ambre). Puis le joueur
  s'installe à l'**unique poste** de la salle (pas avant la fin des explications), découvre « Mon poste » et le
  guide (bandeau de Claire au-dessus du bureau), referme le poste, et « Rejoindre l'open space » le
  **téléporte assis à une place libre de son espace** (poste ouvert). « Passer l'intégration » fait de même. La
  salle est ensuite désactivée (meshes `keep`, sans ombre) et Claire reste à l'accueil. F1 suit ces étapes.
- **Plus tard** : interactions avec le client (appels) et attaques (hacker).

## Technicien support, demandes et parc (décision du 03/12/2026)

- **Rôle `support`** (Yanis Morel, pôle transverse) : **niveaux 1-2**, l'utilisateur et son poste de travail
  (compte, mot de passe, matériel, logiciel). L'**Admin = niveau 3**, l'infrastructure (serveurs, réseau,
  baie). La différence se voit partout : groupes GLPI, fiches du parc, questions, guide.
- **Groupes GLPI** (`stores/glpi.ts`, `TICKET_GROUPS`) : « Support (N1/N2) », « Systèmes & réseau (N3) »,
  « Sécurité ». Un nouveau ticket arrive au support ; le support **escalade** (avec son diagnostic en suivi
  obligatoire) vers l'Admin ou la Sécurité. File « mon groupe » par défaut.
- **Demandes scriptées** (`data/requests.ts`, `logic/requests.ts`, `stores/requests.ts`,
  `ui/pc/apps/common/RequestReply.vue`) : **une par rôle et par jour** (entre 10 h et 16 h, heure à graine) :
  mail du client au BA/PO, QA ou Dev d'une autre équipe, direction… ; ticket GLPI pour le support et
  parfois l'Admin. Une seule réponse parmi plusieurs (mélangées), points selon la qualité, jamais la
  correction. Jamais de LLM.
- **Parc GLPI** (`stores/parc.ts`, `data/parc.ts`, `ui/pc/apps/glpi/ParcView.vue`) : fiches matériel
  (type, modèle, n° de série, statut en service / en stock / en réparation / au rebut, utilisateur, lieu).
  Le support modifie les postes de travail, l'Admin les serveurs et le réseau, les autres consultent.
- **Interventions physiques du support** (`logic/fieldwork.ts` pur, `data/interventions/support.ts`,
  `stores/fieldwork.ts`, `ui/fieldwork/FieldView.vue`, local `game/world/stockRoom.ts` dans `STOCK_ROOM`, dans le hall à côté de la salle serveurs, porte à badge Support et Admin `STOCK_ACCESS`) :
  **une par jour** (le matin), ticket GLPI au nom d'un collègue PNJ. On va à son poste (G sur la personne :
  diagnostic, actions logicielles, remplacer / ajouter le matériel porté, faire vérifier), on va chercher le
  matériel au **stock informatique** (une seule pièce en main), on rapporte l'ancien, on **met à jour les
  fiches du parc** et on écrit le suivi, puis on résout ou on escalade. **La réalité physique est distincte
  de la fiche GLPI** : c'est au technicien de tenir la doc à jour. Clôture unique → « n / m points de
  contrôle » (ordre de la procédure, bon matériel, fiches à jour, test utilisateur, suivi, escalade).

## Annuaire Active Directory (décision du 04/12/2026)

- **Logique pure** `logic/ad.ts` : domaine `techcorp.local`, UO, comptes (verrouillé, désactivé, « doit changer le
  mot de passe », expiration), groupes (étendues globale / domaine local / universelle, règles d'imbrication), partages
  de SRV-FICHIERS et leurs droits. Les opérations renvoient l'erreur de la vraie console (stratégie de mot de passe,
  imbrication, délégation), jamais une correction. Accès effectif calculé (`effectiveAccess`). Annuaire de départ
  `data/ad.ts` (mêmes personnes que l'open space, méthode **AGDLP** : GG- → DL- → partages).
- **Délégation** : l'Admin (N3) a tout ; le support (N1-N2) gère les comptes existants (déverrouiller, mot de passe,
  activer, propriétés) et l'appartenance aux groupes de l'UO Groupes. Pas de création, de déplacement, d'Admins du
  domaine ni de partages.
- **Missions** `data/interventions/ad.ts` (Admin 2 tuto + 5, Support 2 tuto + 3) : arrivée, départ, mutation,
  stagiaire (expiration), télétravail, partage AGDLP, audit des privilèges ; compte verrouillé, mot de passe oublié,
  retour de congé, accès en lecture, « mettez-moi admin ». Ticket GLPI assigné au joueur, une mission à la fois
  (`stores/ad.ts`, tutos puis difficulté croissante), clôture **unique** → « n / m points de contrôle » (contrôles
  sémantiques : plusieurs solutions passent ; `untouched` pénalise tout changement hors demande), points du rôle.
- **Console** `ui/pc/apps/ad/` (appli `ad` « Active Directory », réseau requis) : arborescence des UO, liste, propriétés
  (Général / Compte / Membre de), partages avec autorisations et accès effectif, journal des opérations, bandeau de
  la mission. `logic/ad.test.ts` vérifie chaque mission (rien faire < 100 %, solution de référence = 100 %).
- Local au joueur (pas encore partagé en ligne).

## Deux équipes, managers et DBA (décision du 03/12/2026)

- **Deux équipes** dans TechCorp, sur le **même projet TechShop**, lots répartis (`data/teams.ts`) :
  **Équipe Courrier Sud** (`a`), **Équipe Vol de Nuit** (`b`) et le **Pôle Aéropostale** (transverse :
  DevOps, Admin, Support, Cyber, qui servent les deux). Rôles d'équipe `TEAM_ROLES` (BA, PO, SM, Dev, DBA, QA).
  Le champ `team?` des lots, tickets Jira, mails et réunions dit à quelle équipe ils appartiennent (absent =
  toute l'entreprise) ; `concerns(role, équipe du joueur, team)` décide qui les voit. Chaque équipe a son
  espace (cloisons, panneaux, kanban et écran mural), son score et ses revenus (`stores/project.ts`).
- **Managers PNJ** non jouables dans le bureau vitré « Direction des projets » (`MANAGERS` dans
  `data/colleagues.ts`, routines à graine).
- **DBA** (`dba`, Développeur base de données) : appli **Base de données** (`ui/pc/apps/sql/SqlClient.vue`) sur
  une base SQLite (PDO dans le même PHP WebAssembly, `logic/sql.ts`, schéma et données `data/project/database.ts`).
  Chaque lot a un besoin de données `sql` (colonnes imposées, requête de référence et presque-justes internes).
  Le DBA essaie ses requêtes sur la base de dev (copie neuve à chaque exécution), puis **publie** une seule
  requête de lecture → `sql/TS-xx.sql`, notée sur la base de dev + les **données du client (internes)**,
  jamais la correction. Sans requête publiée, le lot n'est pas mis en production ; une requête fausse sur
  les données du client → incident assigné au DBA. `logic/sql.test.ts` vérifie chaque lot en vrai SQL.

## Écran de connexion et paramètres (décision du 06/12/2026, maquette `docs/Pack_maquettes_OpenSpace/Connexion_A_menu.html`)

- **Accueil** `ui/lobby/Home.vue` (calque 1600×900 comme l'ATH) : menu de jeu à gauche (Rejoindre une partie / Jouer en
  solo / Paramètres, ↑↓ Entrée Échap), panneau à droite (`JoinPanel` étudiant ou enseignant, `SoloPanel` rôle + équipe,
  `SettingsPanel`), barre du bas (version `__APP_VERSION__`, état du serveur par `probeServer()` de `net/client.ts`).
  Fond : capture fixe de l'open space (`assets/lobby-openspace.jpg`, lent panoramique CSS) plutôt qu'une scène 3D (RAM).
- **Comptes : interface seulement** (`AccountBox`, `AccountModal` marqués « Bientôt ») : on joue en invité avec son prénom,
  l'enseignant garde `OSS_PROF_PASSWORD`. Le serveur est en mémoire, sans volume : pas de comptes sans stockage.
- **Paramètres** locaux (localStorage) : `stores/audio.ts` (général, effets, ambiance, couper en arrière-plan) et
  `stores/settings.ts` (touches, sensibilité souris, inverser Y, aides de touches).
- **Touches réaffectables** (`logic/keys.ts`, pur) : on lit `KeyboardEvent.code` (touche physique, AZERTY comme QWERTY),
  défauts = touches du jeu (ZQSD, A/E caméra, G, H, I, T, M) ; une touche déjà prise est échangée ; Échap, F1, flèches
  et 1–6 sont réservées. **Dans les textes, ne jamais écrire une touche en dur** : écrire `[[interact]]`, `[[phone]]`,
  `[[fwd]]`… et afficher via `settings.text()` (ou `settings.label(action)`), qui met la touche choisie, nommée selon
  la disposition du clavier.

## Partie en ligne (V4, décision du 04/12/2026)

- **Accueil** (`Root.vue` → `ui/lobby/`) : onglet Étudiant (code de partie + prénom → salle d'attente),
  onglet Enseignant (mot de passe `OSS_PROF_PASSWORD` → `ProfDashboard.vue` : créer la partie, code,
  « Répartir au hasard » puis ajustement, lancer, suivi des deux équipes, terminer). Solo : bouton ou `?solo`.
  Une partie à la fois par serveur (bêta) ; un code = toute l'entreprise (deux équipes + pôle).
- **Serveur** `server/` (Node + `ws`, lancé par `tsx` avec l'alias `@` vers `client/src`) : `hub.ts`
  (salle d'attente, enseignant, droits), `index.ts` (WebSocket `/ws`, sert `client/dist`). Vite relaie `/ws`
  en dev (`server.proxy`), et `host: true` ouvre le jeu au réseau de la salle.
- **Monde partagé** `net/world.ts` : le serveur fait tourner **les mêmes stores Pinia** (sans interface) et
  exécute les actions des joueurs avec leur rôle et leur équipe (contrôle : lot de son équipe, action de son
  rôle). `net/shared.ts` liste ce qui est partagé : état envoyé aux clients (`keys`), brouillons d'équipe
  écrits entrée par entrée par le rôle concerné (`drafts`), actions exécutées par le serveur (`actions`),
  boîtes mail filtrées par joueur (`entries`). Tout le reste (poste, GLPI, réseau, inventaire…) reste local.
- **Client** `net/client.ts` : en partie, les actions partagées deviennent des appels au serveur (promesses :
  l'interface les `await`), l'état arrive par `state`, les points et notifications par `effect`
  (`net/effects.ts`). `net/mode.ts` (`isReplica`) coupe chez les clients les automatismes que seul le
  serveur doit faire (revenus, CI, fermeture des anomalies). Pages Confluence nettoyées par DOMPurify.
- **À ajouter un store partagé** : l'ajouter à `SHARED`, faire passer ses points et notifications par
  `effects`, garder ses automatismes sous `!isReplica()`, et `await` ses actions dans l'interface.
- **Avatars** : chaque client envoie sa position (`pose` : x, z, cap, index de la place assise) au plus 10 fois/s
  quand il bouge ; le serveur relaie la liste des autres (`avatars`, 10 Hz si ça bouge, sinon toutes les 2 s).
  `game/remotePlayers.ts` les affiche (couleur du rôle, prénom au-dessus de la tête, marche lissée, assis) et
  marque leur place occupée.
- **Pas de chat** (décision du 08/12/2026) : le chat texte a été retiré (ATH, poste, téléphone, serveur). Les
  joueurs se parlent de vive voix en classe, par mail (Outlook) ou au daily.
- **Écrans par équipe** : les ateliers BA / PO, la recette QA et le tableau du projet listent `project.myLots` (lots de
  l'équipe du joueur, tous pour le pôle), jamais `project.lots` (sinon deux BA voient le même lot et le serveur refuse
  en silence les brouillons de l'autre équipe).
- **Pas encore partagé** : GLPI et parc, daily (la salle virtuelle reste scriptée chez chacun), interventions physiques. Répartition pure `logic/lobby.ts`.

## Incidents réseau en production (décision du 04/12/2026)

- **Réseau réel de l'open space** (`logic/network/floor.ts`, pur) : switch de production **SW-OPEN-01**
  (distinct du switch d'atelier SW-ETAGE-01 des bons d'intervention). Gi0/1..6 = un îlot chacun (switch
  d'îlot non administrable), Gi0/23 trunk de la borne Wi-Fi, Gi0/24 uplink trunk vers FW-01 (DHCP).
  VLAN 21 Courrier Sud, 22 Vol de Nuit, 23 Aéropostale, 10 serveurs. Ce que vit un poste (`islandStatus`,
  `wifiStatus`) **découle de la vraie config** : `ok`, `cable` (pas de lien), `apipa` (169.254), `wrongnet`.
- **Pannes** (`logic/network/pannes.ts`, 6 scénarios à l'îlot ou à la zone : port shutdown, mauvais VLAN, port
  en trunk, brassage, VLAN retiré de l'uplink, VLAN supprimé). Déclenchées par l'**enseignant** (tableau de
  bord : scénario ou hasard, rétablir) ou **automatiquement** (option, une par jour, heure à graine). Jamais de LLM.
- **Effet** : sur un poste sans réseau, les applis réseau (Outlook, Jira, Confluence, Pipelines, Tests, SQL,
  GLPI, Supervision, SIEM) affichent « Aucun accès réseau » (`ui/pc/NoNetwork.vue`) ; commit VS Code et
  publications BA/PO refusés (`incident.requireNetwork()`). VS Code, invite de commandes et guide restent.
- **Support (N1-2)** : ticket GLPI partagé (`ui/incident/IncidentTicket.vue`, bandeau dans GLPI) qui décrit
  les symptômes, jamais la portée. Il vise un poste touché → **G « Dépanner le réseau de ce poste »**
  (`ui/incident/DeskDiag.vue` : constat physique + invite de commandes `logic/network/cmd.ts` : ipconfig,
  ping, nslookup), puis **escalade une seule fois** avec un diagnostic parmi plusieurs → points (portée + test sur place).
- **Admin (N3)** : en salle serveurs, le switch a deux onglets (Atelier / **Production**,
  `ui/equipment/switchTarget.ts`) ; console et brassage de SW-OPEN-01 passent par le store partagé
  `stores/incident.ts`. Clôture unique → « n / 4 points de contrôle » (rétabli, config enregistrée, rien
  d'autre modifié, délai) via `effects.rolePoints`. Appli **Invite de commandes** (`cmd`) sur tous les postes.
- En ligne : store `incident` partagé (actions réservées au rôle, `INCIDENT_ROLES` dans `net/world.ts`),
  message `prof:incident`, suivi dans `GameStats`. En solo : bouton « Réseau (test) » du sélecteur de rôle.

## Cyberattaques (décision du 07/12/2026)

- Pendant de la panne réseau pour l'analyste **Cyber**. Logique pure `logic/attacks.ts` : 5 scénarios (force brute SSH,
  hameçonnage, rançongiciel, injection SQL, exfiltration par un compte de service), indicateurs tirés à graine (IP source,
  compte, hôte), événements scriptés injectés dans le flux du SIEM au milieu du bruit (signes faibles puis **alerte de
  corrélation** à `alertDt`, puis un événement répété tant que l'incident est ouvert).
- Store **partagé** `stores/attack.ts` (`SHARED`, action `respond` réservée au Cyber, `ATTACK_ROLES` dans `net/world.ts`).
  Déclenchement par l'**enseignant** (tableau de bord : scénario ou hasard, arrêter, option automatique une par jour entre
  11 h et 16 h, message `prof:attack`) ou en solo (« Sécurité (test) » du sélecteur de rôle).
- SIEM (`ui/pc/apps/siem/AttackResponse.vue`) : bandeau d'incident, fiche de réponse (type d'attaque, IP, compte, hôte
  parmi ce que montre le flux, mesures mélangées dont des nuisibles, rapport). **Clôture unique** → « n / m points de
  contrôle » (qualification, indicateurs, chaque mesure attendue — groupes « l'une ou l'autre » —, rien de nuisible, délai),
  jamais la correction. `logic/attacks.test.ts` : réponse de référence = 100 %, rien faire < 100 %.
- Pas encore : effet dans le monde (postes chiffrés, mails d'hameçonnage reçus), mesures appliquées par l'Admin (pare-feu, AD).

## Mode Campagne (décision du 05/12/2026, cf. `docs/campagne.md`)

- Suite de **missions guidées** à 1 ou 2 rôles jouables, **dans l'ordre de la chaîne** (M1 BA + PO phase client,
  M2 SM + PO sprint, puis Dev/DBA, QA, DevOps, Support/Admin, Cyber, finale à tous), toutes sur le même lot
  **TS-70 « Remise étudiante »**. Même open space, mêmes outils ; les rôles non joués sont tenus par leurs PNJ.
- Chaque mission = **script de tâches dans un ordre imposé**, en actes ; validée quand toutes les tâches
  obligatoires sont faites ; score /100 et 1 à 3 étoiles, **jamais la correction**. Duo ou solo (bascule de rôle).
- `docs/campagne.md` contient les réponses : ne jamais l'afficher aux joueurs.
- **Missions 1 et 2 jouables en solo** (décision du 09/12/2026) : accueil › « Campagne » (`ui/lobby/CampaignPanel.vue`) ou
  `?campagne=m1`. Moteur pur `logic/campaign.ts` (`CAMPAIGN.mission`, `inCampaign()`, tâches « événement » validées sur
  l'état des stores via un `Ctx`, tâches interactives `ui` : choice / form / questions / order / classify / number / select /
  daily / talk / confirm / bilan, notes cachées, score par livrable, étoiles). Scripts `data/campaign/mission1.ts`,
  `mission2.ts` ; store `stores/campaign.ts` (horloge **arrêtée**, elle saute au moment de chaque acte ; effets scriptés :
  mails, Jira, GLPI, pages Confluence ; résultats en localStorage `oss-campaign`). UI `ui/campaign/` : `CampaignGuide`
  (remplace le guide F1 et cache le sélecteur de rôle), `CampaignWindow` (fenêtre de tâche, `game.missionOpen`),
  `CampaignReply` (réponse sous le mail dans Outlook). Lot **TS-70** (`campaign: true`) : absent du jeu libre, seul lot en
  jeu pendant une mission (`inPlay` dans `stores/project.ts`). En mission : pas de relais, de demande du jour, de visite au
  poste ni de daily du calendrier. Tests : `stores/campaign.test.ts` (mission parfaite = 100, bâclée < 40).
  Pas encore : duo en ligne, missions 3 à 8.
