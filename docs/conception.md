# Open Space Simulator — Document de conception (v0.1)

Jeu 3D web multijoueur, pédagogique (BTS SIO), pour **découvrir les métiers de l'informatique**
et le travail en mode agile en vivant une journée dans un open space.

> **Mise à jour déc. 2026 — cadre « lobbies / jeu libre ».**
> On **abandonne le « entreprise vs entreprise »** et le classement automatique entre équipes. Le jeu
> propose des **lobbies indépendants** en **mode jeu libre** ; **l'enseignant compare lui‑même les
> lobbies en classe**. Le **score reste interne à un lobby** (points par joueur/rôle, progression),
> sans classement inter‑lobby. Chaque lobby partage un **projet à graine** pour la cohérence d'équipe.
> → Les mentions d'« entreprises concurrentes » (§1, §3) et de « score comparé entre entreprises »
> (§9) se lisent désormais dans ce cadre. Détail des parcours par rôle dans **`parcours-roles.md`**.

---

## 1. Concept

Deux (ou plus) **entreprises concurrentes**, chacune dans ses locaux, vivent la **même journée** de
travail. Des **clients** lancent des appels d'offres, des **managers** mettent la pression, des
**hackers** attaquent. Chaque étudiant incarne un **rôle** de la DSI et doit coopérer avec les autres :
le travail circule d'un rôle à l'autre, personne ne réussit seul. À la fin, les entreprises sont
**comparées sur un score composite**.

---

## 2. Technologies & architecture

- **Client** : Babylon.js (rendu 3D, caméra **3ᵉ personne**) + Vue.js (interface : tickets, backlog,
  emploi du temps, consoles métier).
- **Serveur** : Node.js **autoritatif** (temps réel, WebSocket — p. ex. Colyseus). Il tient l'état du
  monde, l'horloge globale, le moteur d'événements, le score. Les clients n'affichent que ce que le
  serveur valide (anti-triche, synchro).
- **Pas de LLM** : les PNJ sont **scriptés** + **aléatoire à graine** (une partie est reproductible et
  réglable par le prof).
- Projet à développer dans **Claude Code** (client + serveur), hébergé par l'école/le prof.

---

## 3. Les entreprises (équipes) et les joueurs

- **Au moins 2 entreprises** (configurable), locaux séparés, **horloge de journée commune** (toutes
  démarrent et terminent en même temps).
- **Équipe de taille variable, sans IA dans l'équipe** :
  - rôles manquants assurés par **doublement** (une personne tient 2 rôles, ex. Dev+SM, PO+SM) ;
  - joueurs en plus = **devs supplémentaires**.
- Les joueurs **s'auto-organisent** (notamment via l'emploi du temps) ; le jeu ne fait que donner de
  **petits tips contextuels** quand c'est utile — ils restent autonomes.

---

## 4. Les rôles joueurs

Chaque rôle a un **poste** dans l'open space et des **actions** propres. Le fil rouge : le travail
**circule** entre eux.

- **Business Analyst (BA)** — accueille le **client**, transforme une demande (souvent floue) en
  **spécifications claires**. Qualité des specs = base de tout le reste.
- **Product Owner (PO)** — tient le **backlog** : priorise, découpe, valide/refuse, répond au manager.
- **Scrum Master (SM)** — **anime l'auto-organisation** : planifie les réunions dans l'emploi du temps,
  débloque les obstacles, régule la charge (burnout), cadence l'équipe.
- **Développeur (Dev)** — prend un ticket « prêt », le **réalise** (mini-activité de code), **corrige
  les bugs** remontés par la QA.
- **QA / Testeur** — **rôle à part entière** : écrit et joue les tests, **valide (ou renvoie) le travail
  des devs** avant livraison, fait remonter les anomalies. Garant de la qualité.
- **Admin système / SI** — maintient l'**infra** : déploiements, disponibilité, **résout les pannes**
  (c'est « le SI » qu'on sollicite en cas de panne).
- **Cybersécurité** — surveille, **détecte et contre les attaques** des hackers, protège les données.

**7 rôles** au total : BA, PO, SM, Dev, QA, Admin/SI, Cyber.
Dépendance type : `Client → BA → PO → Dev → QA → Admin (déploiement)`, avec `Hacker → Cyber + Admin`
en parallèle et le `SM` qui huile toute la machine.

---

## 5. Les PNJ (IA scriptées)

- **Clients** — lancent des **appels d'offres** (besoins + échéance + budget/satisfaction), font des
  **relances**, demandent des **évolutions**, jugent la conformité à la livraison.
- **Managers** — fixent des objectifs, arbitrent, mettent la pression (deadlines, changements de
  priorité), évaluent.
- **Hackers** — déclenchent des **attaques** (phishing, intrusion, DDoS…) à gérer en urgence.
- **Pannes** (événement système) — l'infra tombe : il faut solliciter l'**Admin/SI**.

Comportement = **scénarios scriptés** déclenchés par le **moteur d'événements** (§8).

---

## 6. Boucle de jeu & cycle de vie d'un projet

1. **Appel d'offres** : un client publie un besoin. Dans chaque entreprise, le **BA** rédige une
   **proposition de spec**. On **remporte le contrat sur la qualité de la spec** au regard du besoin —
   évaluation **scriptée** : présence des **mots-clés attendus**, **formulation** des phrases,
   couverture des exigences (pas de LLM ; un barème de correspondance). L'entreprise la mieux-disante
   gagne le projet (le délai peut départager).
2. **Réalisation** : les **Devs** construisent → la **QA** teste et valide (ou renvoie) → l'**Admin**
   déploie.
3. **Livraison** : démo au client → **satisfaction** (selon conformité + délai).
4. **Maintenance & évolutions** : le code livré doit être **maintenu** (bugs, pannes, attaques sur le
   produit en prod) et le client demande des **évolutions** → nouveaux tickets.

Le **ticket** est un objet qui **circule physiquement** d'un poste à l'autre : c'est ce qui force la
collaboration et rend visible le rôle de chacun.

---

## 7. L'emploi du temps & les réunions

Un **planning d'équipe partagé** que les joueurs remplissent eux-mêmes (le **SM** en est le pilote
naturel) : on crée des créneaux de réunion et on **y convie les bonnes personnes**. Une réunion
**occupe ses participants** pendant son créneau (coût en temps) et donne un **effet** :

- **Daily stand-up** — synchro courte : bonus de coordination, débloque les tâches en attente.
- **Atelier de cadrage** (BA + client) — clarifie une demande floue → forte hausse de la **qualité des
  specs**.
- **Sprint planning** (PO + équipe) — priorise et met des tickets « **prêts** » pour les devs.
- **Comité sécurité** (Cyber + Admin) — durcit l'infra → **moins d'impact des attaques**.
- **Revue / démo** (équipe + client) — **satisfaction client**. **Rétro** (équipe) — **moins de
  burnout**, petit gain durable.

Savoir **quand** réunir qui, sans y passer toute la journée, est un enjeu de jeu.

---

## 8. Moteur d'événements aléatoires (paramètres + graine)

Un **générateur cadencé** côté serveur, alimenté par une **graine** (reproductible). Réglé par le prof
avant la partie. **Paramètres** :

- **Fréquence des demandes clients** (cadence des appels d'offres / évolutions).
- **Fréquence & sévérité des attaques** (combien de hackers, à quel point ça fait mal).
- **Complexité des tickets** (petites → grosses tâches).
- **Clarté des demandes** (à quel point les besoins sont flous → charge du BA).

(Extensibles : fréquence des pannes, pression manager, imprévus RH — à activer plus tard.)

---

## 9. Le score (composite, comparé entre entreprises)

Total de :

- **Satisfaction client** — besoins livrés à temps et conformes.
- **Qualité des specs & du code** — specs claires, peu de bugs, tickets bien faits.
- **Efficacité du SI** — disponibilité de l'infra, déploiements réussis, pannes vite résolues.
- **Sécurité** — attaques contrées, failles évitées, données protégées.

Classement des entreprises affiché en fin de journée.

---

## 10. Progression

- **Démarrage** : **petits projets** pour prendre en main l'agilité et **découvrir le travail de chaque
  rôle** (tutoriel intégré, tips).
- **Ensuite** : projets **plus gros**, maintenance + évolutions qui s'accumulent, attaques plus dures.

---

## 11. Rythme & horloge

- **Une journée = 9h → 17h en jeu = 6 minutes en temps réel** (échelle **×80** : 1 h de jeu ≈ **45 s**).
- **Horloge de journée propre à chaque lobby** ; début/fin synchronisés pour tous les joueurs du lobby ;
  bilan (points) en fin de journée.
- **Durée/échelle et nombre de journées réglables par le prof** (défaut : 6 min/jour).
- **Rotation des rôles : tous les 3 jours, les joueurs changent de rôle**, pour que **chacun passe par
  tous les rôles** au fil de la séance (7 rôles → cycle complet en **21 jours ≈ 2 h** à 6 min/jour ; le
  prof peut viser moins de rôles ou de journées). La rotation se fait **entre deux journées** (pas en
  plein milieu) ; le projet du lobby, lui, continue.

---

## 12. Autonomie & tips

Les joueurs s'organisent seuls. Le jeu glisse de **petits conseils contextuels** quand c'est utile
(ex. « un ticket attend d'être priorisé », « une attaque n'est pas traitée ») sans imposer la marche à
suivre.

---

## 13. Décisions prises

- **Rôle QA** : **rôle à part entière** (7 rôles au total).
- **Entreprises** : **au moins 2**, nombre fixé par le prof à la configuration.
- **Appel d'offres** : gagné sur la **qualité de la spec** (mots-clés + formulation vs besoin),
  évaluation scriptée ; le délai peut départager.
- **Mini-jeux par rôle** : **un mini-jeu cohérent par métier** (immersion) **avec une part de RNG** —
  à détailler rôle par rôle.
- **Hébergement** : **VPS du prof, via Docker** (serveur Node + client servis en conteneurs).
- **Persistance** : **aucune** pour l'instant — **une partie = une séance**.
- **Horloge** : **1 journée (9h→17h) = 6 min réelles** (×80), réglable par le prof.
- **Rotation des rôles** : **tous les 3 jours**, pour que chaque joueur découvre **tous les rôles**.
- **Cadre** : **lobbies indépendants en jeu libre** (plus de « entreprise vs entreprise ») ; le prof
  compare les lobbies lui‑même en classe (cf. note en tête du document).

## 13bis. Reste à détailler

- Le **contenu de chaque mini-jeu** (par rôle) et leur barème.
- Le **barème d'évaluation des specs** (liste de mots-clés/exigences par type de besoin).

---

## 15. Mise en place d'une séance

1. **Configuration (prof)** — avant d'ouvrir les inscriptions, le prof règle la partie : **durée et
   nombre de journées**, **rôles disponibles**, **nombre d'entreprises** (≥ 2), **paramètres aléatoires**
   (§8) et la **graine**.
2. **Inscriptions** — le prof **ouvre le salon** ; les étudiants **se connectent et s'ajoutent**
   (pseudo).
3. **Dispatch aléatoire** — au **lancement**, les joueurs sont **répartis au hasard** entre les
   entreprises et **affectés aléatoirement** à un rôle (en respectant les règles de doublement si
   l'effectif est faible, devs en plus si l'effectif est élevé).
4. **Partie** — la journée démarre pour toutes les entreprises en même temps.
5. **Fin de séance** — bilan + classement ; **pas de sauvegarde** (chaque séance repart de zéro).

### Déploiement (VPS + Docker)
- Conteneur **serveur** (Node autoritatif, WebSocket) + **client** (build Babylon.js/Vue.js servi en
  statique), orchestrés par **docker-compose**. Le prof lance la stack sur son VPS ; les étudiants
  rejoignent via l'URL.

---

## 14bis. Direction artistique (DA)

- **Style low-poly simple**, assumé et lisible — **pas de 3D réaliste**. Formes géométriques, couleurs
  plates, peu de textures.
- **Personnages « blocs »** façon Minecraft / Roblox (tête, torse, bras, jambes en cubes).
- **Open space statique** (décor fixe pour l'instant) : **postes informatiques** (bureaux + écrans +
  chaises) et **2 salles de réunion** par entreprise.
- **Pour l'instant, un seul open space** : les deux entreprises jouent la **même scène**, ouverte sur
  **deux sessions différentes** (des locaux distincts viendront plus tard).

---

## 14. Feuille de route (versions)

On construit par incréments jouables, du plus simple au plus complet.

> **État au 02/12/2026 (prototype mono-fichier `prototype/oss-v1.html`) :**
> - **V1–V3 faites** : open space low-poly (bureaux, 2 salles de réunion, salle serveurs, décor :
>   plantes, coin détente, fontaine, étagère, affiches), avatar 3ᵉ personne, déplacement **ZQSD**,
>   **caméra souris** (pointer lock) + molette zoom, caméra **qui suit le perso, au-dessus/derrière,
>   centrée**, 7 rôles avec sélecteur de test, HUD Vue.js (thème graphite/turquoise, opaque).
> - **Amorces V4/V5 en local (sans réseau)** : postes en **libre accès** (on s'**assoit**, un poste
>   occupé n'est pas prenable), **poste informatique** type OS Windows avec apps (Jira, GLPI, VS Code,
>   Calendrier, Specs), et un **premier mini-jeu métier (Product Owner)** : atelier user stories +
>   priorisation de backlog, **banque de quêtes tirées sans répétition**, compteur de **points**.
> - **Reste** : vrai multijoueur réseau (V4), tâches/circulation (V5), IA & events (V6), score (V7),
>   journées (V8), et décliner les mini-jeux sur les autres rôles.
>
> Le prototype valide le gameplay ; **la reprise se fait sur un projet Vue propre** (voir `CLAUDE.md`).

- **V1 — Environnement 3D + déplacement** *(solo, aucun réseau)*
  Open space modélisé, avatar en **3ᵉ personne**, déplacement (clavier + caméra souris),
  collisions de base. Objectif : pouvoir se balader dans les locaux.
- **V2 — Les rôles + bouton de test**
  Les 7 rôles et leurs **postes/zones** dans l'open space ; un **sélecteur** (bouton de test) pour
  changer de rôle et voir la différence. Encore solo.
- **V3 — L'ATH (HUD)**
  Interface d'infos utiles (rôle en cours, objectif, horloge…) et **raccourcis** clavier.
- **V4 — Multijoueur**
  **Serveur Node autoritatif** (WebSocket) : se connecter à plusieurs, synchro des avatars et de
  l'état partagé. On bascule l'architecture solo → réseau.
- **V5 — Les tâches**
  **Tickets / backlog** et leur **circulation** entre postes (BA → PO → Dev → Admin), premières
  interactions métier.
- **V6 — IA & événements**
  PNJ **clients, managers, hackers** scriptés + **moteur d'événements aléatoires** (paramètres +
  graine), de plus en plus d'événements (appels d'offres, relances, attaques, pannes).
- **V7 — Le score**
  Calcul du **score composite** (satisfaction, qualité, SI, sécurité).
- **V8 — Journées & comptabilisation**
  **Système de jour** (horloge globale, début/fin synchronisés) et **comptabilisation des points par
  journée** + bilan/classement.

> Note : **V1 à V3 sont des pages 3D autonomes** (prototypables tout de suite ici, Babylon.js + Vue.js).
> À partir de **V4**, le serveur entre en jeu → développement dans **Claude Code**.
