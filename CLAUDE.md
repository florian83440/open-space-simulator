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
      Hud.vue RoleCard.vue RoleSelector.vue Shortcuts.vue Prompt.vue Chat.vue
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
coloré, terminal ; `npm test` exécute vraiment `src/cart.js` dans un Worker), **Tests** (campagne de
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
| Admin | Mon poste, Outlook, GLPI, Supervision, Confluence |
| Cyber | Mon poste, Outlook, SIEM, GLPI, Supervision |

Les mini-jeux détaillés par rôle viendront ensuite dans ces outils (ex. bug TS-44 déjà présent dans le
dépôt du Dev). Les fenêtres du poste sont **carrées façon Windows** (réduire / agrandir / fermer).

## Tâches par rôle et guide (décision du 03/12/2026, cf. `docs/parcours-roles.md`)

- **Moteur commun** `logic/tasks.ts` (pur, portable serveur) : types `trier`, `ordonner`, `composer`,
  `completer`, `choisir`, `trouver` (+ `stories` pour l'atelier PO), barème `scoreTask` → **score sans
  correction**, **une seule tentative**, tirage `pickNext` **sans répétition, difficulté croissante**.
- **Banques** `data/tasks/<rôle>.ts` : une ligne par tâche via `bank(role)` (`build.ts`). 2 tâches
  **tuto** + ≥ 8 tâches par rôle, toutes ancrées au projet du lobby (`PROJECT`, TechShop). Les anciennes
  banques PO (`data/quests/po.ts`) sont converties en tâches. Objectif ~100 par rôle.
- **« Mon poste »** (`ui/pc/apps/work/`) : présentation du rôle (place dans la chaîne, outils) →
  tuto (aide sur la **forme** uniquement) → tâches du jour. Progression gardée **par rôle**
  (`stores/tasks.ts`) pour la rotation des rôles.
- **Guide « Que faire ? »** (`ui/GuideTip.vue`, logique `logic/guide.ts`) : infobulle en haut de
  l'écran (touche **T** ou **F1**, ou clic) avec l'objectif du moment, les étapes et où trouver l'info.
  Il dit quoi faire et où cliquer, **jamais la réponse**. Le sélecteur de rôle (test) est en haut à droite.

## Étage, places assises et inventaire (décision du 03/12/2026)

- **Plan** dans `game/world/layout.ts` (source unique : construction, zones, apparition dans le hall
  d'entrée) : 6 îlots de 2 × 3 postes (`desks.ts`), 2 salles de réunion vitrées au nord avec écran de
  réservation piloté par le calendrier (`logic/rooms.ts`), cabine téléphonique, espace détente,
  cafétéria, hall (casiers, logo TechCorp), **salle serveurs fermée à badge** (Admin et Cyber seulement,
  `SERVER_ACCESS` dans `stores/game.ts`), façades vitrées sur une vue de ville procédurale, horloge
  murale à l'heure du jeu. Panneaux texte : `world/signs.ts` (canvas).
- **Places assises génériques** (`world/seats.ts`, `SeatRegistry`) : `desk` ouvre le poste fixe ;
  `meeting` / `sofa` / `stool` / `booth` assoient sans UI. G ou un déplacement pour se lever.
- **Inventaire** (`ui/Hotbar.vue`) : **1** portable (même bureau Windows, cadre portable, seulement
  assis, posé en 3D devant soi ; le refermer ne lève pas), **2** téléphone (`ui/Phone.vue` : Mail,
  Agenda du jour avec salles, Messages), badge passif. Notifications (`ui/Toasts.vue`) : nouveau mail,
  rappel 5 min avant une réunion.
- **PNJ vivants** (`logic/npcs.ts`, pur et à graine ; rendu `game/npcs.ts`) : assis la plupart du temps, au plus
  2 debout à la fois ; ils vont de temps en temps au café, à la fontaine, à l'imprimante, au kanban, à la
  fenêtre ou voir un collègue, en suivant les allées (`NAV`, `NPC_SPOTS` dans `layout.ts`, chemins
  `logic/nav.ts`), puis reviennent à leur poste. Les PNJ en réunion restent assis.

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
  dont le job de tests **exécute vraiment** `tests/cart.test.js` sur le code commité (le bug TS-44 rend
  le pipeline #409 rouge tant que le Dev ne l'a pas corrigé). Les Devs voient les pipelines mais ne
  déploient pas en production.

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
