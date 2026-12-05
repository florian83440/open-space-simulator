# Open Space Simulator

Jeu 3D web **pédagogique (BTS SIO)** : une journée dans un open space pour découvrir les métiers
de l'informatique et le travail en mode agile. Plusieurs entreprises concurrentes, des rôles
distribués aux étudiants, des clients/managers/hackers scriptés qui donnent du travail, et un score
composite comparé en fin de journée.

Ce dossier est un **kit de reprise** : un prototype jouable qui valide le gameplay, la conception
complète, et des consignes pour repartir sur un **projet Vue.js propre**.

## Contenu

| Fichier | Rôle |
|---|---|
| `prototype/oss-v1.html` | **Prototype mono-fichier** (Babylon.js + Vue.js par CDN). Ouvre-le dans un navigateur récent : tout marche hors-ligne sauf le chargement des libs CDN. C'est la **référence de gameplay** à ré-implémenter proprement. |
| `docs/conception.md` | **Document de conception** (concept, rôles, boucle de jeu, score, aléatoire à graine, feuille de route V1→V8, DA, mise en place d'une séance). La source de vérité produit. |
| `CLAUDE.md` | **Consignes de reprise pour Claude Code** : architecture Vue cible, inventaire des features du prototype et où les trouver, conventions, feuille de route. À lire en premier. |

## Client Vue (projet de référence)

Le prototype est porté dans `client/` (Vite + Vue 3 + TypeScript + Pinia + Babylon.js npm).

```bash
cd client
npm install
npm run dev        # http://localhost:5173
npm test           # tests de la logique pure (tirage, barèmes)
npm run build      # typecheck + build de prod
```

Organisation : `src/game/` (scène 3D, joueur, caméra, interactions), `src/ui/` (HUD et OS du
poste en composants Vue), `src/stores/` (état partagé Pinia), `src/data/` (rôles, apps, banque de
quêtes), `src/logic/` (logique pure portable côté serveur : aléatoire à graine, barèmes).
En dev, `window.__oss` donne accès à la scène, au joueur et au store depuis la console.

Le client est en **vue à la première personne** avec un rendu plus réaliste que le prototype :
**clic** pour capturer la souris, **ZQSD** se déplacer, **Maj** courir, **A/E** tourner,
**G** sur le poste visé au réticule pour s'installer, **H** chat, **Échap** quitter le poste.

## Partie en classe (multijoueur, bêta sur le réseau de la salle)

Le serveur de partie (`server/`) tient la partie : code d'accès, répartition des étudiants, et
l'état partagé du projet (lots, Jira, mails, Confluence, dépôt, pipelines, horloge, score). Il
réutilise la logique du client et exécute le PHP (WebAssembly) côté serveur.

**Sur le PC de l'enseignant** (Node 20+) :

```bash
cd client && npm install            # une fois
cd ../server && npm install         # une fois
OSS_PROF_PASSWORD=monMotDePasse npm run dev     # terminal 1, dans server/ : serveur de partie (port 2567)
npm run dev                                     # terminal 2, dans client/ : le jeu, ouvert au réseau local
```

Sous PowerShell : `$env:OSS_PROF_PASSWORD='monMotDePasse'; npm run dev`.
Vite affiche l'adresse « Network » (ex. `http://192.168.1.20:5173`) : c'est celle que les
étudiants ouvrent. Le pare-feu Windows doit autoriser Node sur le réseau privé.

1. L'enseignant ouvre cette adresse, onglet **Enseignant**, saisit le mot de passe et **crée la partie** :
   un code à 6 caractères s'affiche.
2. Les étudiants ouvrent la même adresse, onglet **Étudiant**, saisissent le code et leur prénom.
3. L'enseignant clique **Répartir au hasard** (une chaîne BA-PO-Dev-QA par équipe d'abord, puis DevOps,
   DBA, SM, pôle transverse, puis des doublons), ajuste à la main, puis **lance la partie**.
4. Pendant la partie, l'espace enseignant affiche le score, les revenus et l'étape de chaque lot des deux
   équipes, et le fil des événements. On peut changer le rôle d'un étudiant en cours de partie.

Un étudiant qui recharge sa page retrouve sa place. **Jouer en solo** (sans serveur) reste possible
depuis l'accueil, ou avec `?solo` dans l'adresse.

## Mise en ligne (Docker, déployé par quai)

Une seule image (`Dockerfile` à la racine) : build du jeu, puis le serveur de partie sert le jeu compilé
**et** la WebSocket `/ws` sur un seul port. Le serveur est compilé en un seul fichier (`server/build.mjs`,
lancé par `node`, sans tsx) et le jeu est précompressé en gzip au build (le WASM PHP passe de 18 à 7 Mo). Le HTTPS
(`https://` et `wss://`) est fait par Traefik, piloté par quai sur le VPS.

Réglages de l'app dans quai :

| Champ | Valeur |
|---|---|
| Repo | `florian83440/open-space-simulator`, branche `main` |
| Domaine | `open-space.florian-aime.fr` (enregistrement A OVH → IP du VPS) |
| `dockerfilePath` | `Dockerfile` |
| `containerPort` | `2567` |
| `healthcheckPath` | `/` |
| Variable | `OSS_PROF_PASSWORD` (mot de passe de l'espace enseignant, **obligatoire**) |

La partie est **en mémoire** : redéployer pendant un cours la termine. Ne pas laisser l'auto-déploiement
sur push actif pendant les séances.

Essai local de l'image : `OSS_PROF_PASSWORD=… docker compose up --build` → http://localhost:2567.
Sans Docker : `npm run build` dans `client/`, puis `PORT=2567 OSS_PROF_PASSWORD=… npm start` dans `server/`.

## Démarrer le prototype

Ouvrir `prototype/oss-v1.html` dans Chrome/Edge/Firefox (connexion requise la 1ʳᵉ fois pour les
CDN Babylon/Vue). Commandes en jeu : **ZQSD** se déplacer, **souris** regarder (clic pour capturer),
**molette** zoom, **G** interagir (s'asseoir à un poste), **H** chat. Le sélecteur de rôle en haut
est un outil de test.

## État (02/12/2026)

Prototype : V1–V3 faites + amorces locales de V4/V5 (postes en libre accès avec assise, OS du poste
avec apps, 1ᵉʳ mini-jeu métier Product Owner avec banque de quêtes). Voir le détail dans
`docs/conception.md` §14 et dans `CLAUDE.md`.

La suite (multijoueur réseau, tâches, IA & events, score, journées) se construit sur le projet Vue
propre décrit dans `CLAUDE.md`.

## Préférences

- Ne **pas** co-signer les commits (`Co-Authored-By`).
