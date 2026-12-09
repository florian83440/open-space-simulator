# Mode Campagne — Open Space Simulator

> Document de conception (05/12/2026). **Contient les réponses attendues** : réservé à l'enseignant et au
> développement, jamais affiché aux joueurs (même règle que `reference` / `mutants` des lots).

## 1. Principe

Le mode Campagne est une **suite de missions courtes et guidées** qui font découvrir les rôles **un ou deux à
la fois**, dans l'ordre de la chaîne d'un lot. Toutes les missions suivent **le même lot**, du mail du client
jusqu'à la production : on voit ce que chaque rôle reçoit, ce qu'il produit, et à qui il le passe.

- **Même monde** : l'open space, les postes, les outils (Outlook, Jira, Confluence…), les PNJ et l'horloge
  restent ceux du jeu libre. Seuls les rôles de la mission sont jouables ; les autres sont tenus par leurs PNJ
  (Léa, Hugo, Inès, Karim… cf. `data/people.ts`), qui répondent de façon scriptée.
- **Un script par mission** : une liste de **tâches dans un ordre imposé**, regroupées en **actes**. Une tâche
  ne se débloque que quand la précédente est faite. Le guide F1 suit le script (quoi faire, où cliquer,
  **jamais la réponse**).
- **Mission validée** quand **toutes les tâches obligatoires** sont faites. La qualité du travail donne un
  score sur 100 et 1 à 3 étoiles, sans jamais montrer la correction. Une erreur ne bloque pas : elle se paie
  plus tard (une règle oubliée chez le BA réapparaîtra comme bug en mission 4).
- **Jouable en duo ou en solo** : une mission à 2 rôles se joue à 2 étudiants (un par rôle) ou seul ; en solo,
  le joueur **change de rôle** aux points de bascule indiqués (🔁), comme le sélecteur de rôle de test.
- **Pas de LLM** : dialogues, réponses du client et réactions des PNJ sont scriptés.

## 2. Arc de la campagne

Le lot de la campagne est **TS-70 « Remise étudiante »** (équipe Courrier Sud). Il est neuf, il touche le
panier comme TS-44 (le code promo) : la question du cumul des deux remises fait le lien entre les équipes.

| Mission | Rôles jouables | Phase | Ce qu'on découvre |
|---|---|---|---|
| **1. Le premier client** | **BA, PO** | Phase client | Recueillir un besoin, écrire une spec testable, en faire une story priorisée |
| **2. Le sprint démarre** | **SM, PO** | Organisation | Préparer et planifier un sprint, animer le daily, lever les obstacles, rétro |
| 3. On construit | Dev, DBA | Réalisation | Fonction PHP + requête SQL à partir de la story |
| 4. Ça passe ou ça casse | QA (+ Dev) | Recette | Cas de test, anomalie, correctif |
| 5. Mise en production | DevOps | Livraison | Pipeline, prod, tests d'acceptation du client |
| 6. Plus de réseau ! | Support, Admin | Exploitation | Ticket N1/N2, escalade N3, panne réseau |
| 7. Mail suspect | Cyber | Sécurité | Hameçonnage, alerte SIEM |
| 8. Finale | tous | Projet complet | Un nouveau lot de bout en bout, en équipe |

Les missions 1 et 2 sont détaillées ici.

---

## 3. Mission 1 — « Le premier client » (BA + PO, phase client)

### 3.1 Fiche mission

- **Durée visée** : 25 à 35 min réelles (environ 3 journées de jeu).
- **Rôles** : BA (Léa Bernard) et PO (Hugo Petit), équipe Courrier Sud.
- **PNJ** : Claire Martin (directrice des projets), Marc Lefèvre (client TechShop), Karim Benali (Dev,
  pour l'estimation), Inès Moreau (SM, pour le sprint).
- **Objectif** : transformer une demande floue du client en **spec publiée** et en **story prête dans le
  sprint**, puis le confirmer au client.
- **Livrables** : compte rendu d'atelier (Confluence), `SPEC — Remise étudiante` (Confluence), ticket TS-70
  (Jira, sprint en cours), mail de confirmation au client.
- **Ce que la mission apprend** : un besoin client contient du bruit et des oublis ; on **pose des questions**
  avant d'écrire ; une règle doit être **testable** (chiffrée) ; le PO **découpe et priorise**, il ne promet
  pas tout au client ; BA et PO **se relisent**.

### 3.2 Le besoin du client

Mail de Marc Lefèvre à Léa et Hugo, **lundi 9 h 10**, objet « Une offre pour la rentrée » :

| # | Phrase | Nature (interne) |
|---|---|---|
| 1 | Bonjour, la rentrée approche et nous voulons attirer les étudiants sur TechShop. | contexte |
| 2 | Nous voulons offrir une remise de 15 % aux étudiants sur le montant hors taxes. | règle R1 |
| 3 | Il faudra bien sûr vérifier qu'ils sont vraiment étudiants. | **flou** → précisé à l'atelier (R2) |
| 4 | Pas question de donner des remises énormes sur les gros paniers. | **flou** → précisé à l'atelier (R3) |
| 5 | Notre agence prépare une campagne sur les réseaux sociaux. | contexte |
| 6 | Ce serait bien aussi d'avoir une remise pour les enseignants. | hors périmètre |
| 7 | Il faut que ce soit en ligne avant le 1ᵉʳ septembre. | contrainte (date) |

Ce que le client ne dit pas et qu'il faut **aller chercher** à l'atelier : le cumul avec PROMO10 (R4) et la
TVA/arrondi (R5, comme TS-44).

**Règles de référence de TS-70** (internes) :

- **R1** — Un client étudiant a 15 % de remise sur le montant HT des articles.
- **R2** — La remise ne s'applique que si la carte étudiante est **valide à la date de la commande**.
- **R3** — La remise est **plafonnée à 30 €** HT par commande.
- **R4** — La remise étudiante **ne se cumule pas** avec PROMO10 : on applique la plus avantageuse pour le client.
- **R5** — TVA de 20 % après remise, total arrondi au centime.

Exemples chiffrés (servent au BA, puis à la QA en mission 4) :

| Cas | Attendu TTC |
|---|---|
| 2 articles à 50,00 € HT, étudiant, carte valide | 102,00 € |
| 1 article à 300,00 € HT, étudiant, carte valide (plafond) | 324,00 € |
| 2 articles à 50,00 € HT, étudiant, carte expirée | 120,00 € |
| 2 articles à 50,00 € HT, étudiant + PROMO10 | 102,00 € (15 % > 10 %) |

---

### 3.3 Script de la mission

Légende : 🟧 tâche du BA · 🟪 tâche du PO · 🔁 bascule de rôle en solo · ⭐ tâche notée (sinon : faite / pas
faite). Les tâches marquées **∥** peuvent se faire en parallèle en duo (en solo, dans l'ordre affiché).

#### Acte 0 — Briefing (lundi 9 h 00)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 0.1 | tous | Écouter Claire dans la salle d'intégration : la campagne, TechShop, la chaîne d'un lot (tableau existant), le rôle du BA et du PO, l'objectif de la mission. | Salle d'intégration | Dialogue terminé |
| 0.2 | tous | Rejoindre l'open space : téléportation à son poste (îlot Courrier Sud). | — | Assis au poste |

> Réutilise l'intégration (`logic/welcome.ts`) avec un texte de Claire propre à la mission. En solo, le joueur
> commence BA.

#### Acte 1 — Le besoin arrive (lundi matin)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 1.1 | 🟧 | Lire le mail de Marc Lefèvre. | Outlook › Courrier | Mail ouvert |
| 1.2 | 🟧 ⭐ | **Accuser réception** au client : choisir la bonne réponse parmi 3 (mélangées). | Outlook, réponse guidée (`RequestReply`) | Réponse envoyée |
| 1.3 | 🔁🟪 ∥ | Lire le même mail. | Outlook › Courrier | Mail ouvert |
| 1.4 | 🟪 ⭐ | **Planifier l'atelier de cadrage** : réunion « Atelier client — Remise étudiante », mardi entre 9 h et 12 h, invités Léa + Marc Lefèvre, **salle de réunion réservée**. | Outlook › Calendrier | Réunion créée, écran de la salle à jour |

Réponses de 1.2 (internes) :
- ✅ « Bonjour M. Lefèvre, merci pour votre demande. Nous vous proposons un atelier pour préciser les
  règles (justificatif, plafond) avant de chiffrer. Hugo vous envoie une invitation. »
- ➖ « Bien reçu, c'est noté, on s'en occupe. » (poli mais ne lance rien)
- ❌ « Parfait, ce sera en ligne pour le 1ᵉʳ septembre, enseignants compris. » (promet sans savoir, accepte
  le hors périmètre)

Barème de 1.4 : réunion créée (obligatoire) ; bon créneau, les deux invités, une salle libre : 1 point chacun.
Une salle déjà occupée est refusée par le calendrier (comportement existant).

#### Acte 2 — L'atelier client (mardi matin)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 2.1 | 🟧 🟪 | Rejoindre la salle de réunion réservée et **s'asseoir** avant l'heure (rappel 5 min avant, existant). | Salle de réunion nord | Assis (place `meeting`) |
| 2.2 | 🟧 ⭐ | **Questions du BA** : Marc est en visio sur l'écran de la salle. Le BA a **3 questions** à poser parmi 6. | Dialogue d'atelier | 3 questions posées |
| 2.3 | 🔁🟪 ⭐ | **Questions du PO** : 2 questions à poser parmi 5. | Dialogue d'atelier | 2 questions posées |
| 2.4 | 🟧 | Le **compte rendu** se remplit au fil des réponses ; le BA le publie. | Confluence › `CR — Atelier remise étudiante` | Page publiée |

Questions du BA (3 parmi 6) :
| Question | Réponse de Marc | Apporte |
|---|---|---|
| « Comment vérifie-t-on qu'un client est étudiant ? » | « Il enregistre sa carte étudiante dans son compte, avec une date de fin de validité. » | **R2** |
| « Qu'entendez-vous par "remises énormes" ? Il y a un maximum ? » | « Oui : jamais plus de 30 € de remise HT par commande. » | **R3** |
| « Un étudiant peut-il utiliser aussi PROMO10 ? » | « Non, pas les deux. On lui donne la meilleure des deux. » | **R4** |
| « De quelle couleur voulez-vous la bannière ? » | « Voyez avec notre agence. » | rien (hors sujet) |
| « Vous voulez aussi la remise enseignants ? » | « Plus tard, oui. Ce n'est pas urgent. » | confirme le hors périmètre |
| « Le site sera-t-il plus rapide après ? » | « … Je ne vois pas le rapport. » | rien |

Questions du PO (2 parmi 5) :
| Question | Réponse de Marc | Apporte |
|---|---|---|
| « Qu'est-ce qui compte le plus pour vous : la date ou toutes les options ? » | « La date. La remise de base pour la rentrée, le reste peut attendre. » | priorité (acte 4) |
| « Comment saurez-vous que l'offre marche ? » | « Si le nombre de commandes étudiantes augmente en septembre. » | bénéfice de la story |
| « Le 1ᵉʳ septembre, c'est la mise en ligne ou le début de la campagne ? » | « La campagne démarre le 1ᵉʳ : il faut que ce soit en ligne avant. » | contrainte confirmée |
| « On peut ajouter un chat en direct sur le site ? » | « Ce n'est pas le sujet. » | rien (et Marc est agacé) |
| « Combien coûte la remise pour vous ? » | « C'est notre décision commerciale. » | rien |

Notation (cachée) : chaque question utile rapporte des points ; une question hors sujet en coûte. **Une règle
non obtenue manque au compte rendu** : le BA ne pourra pas l'écrire dans la spec (pas de phrase à trier), et
le lot partira sans elle (bug du client en mission 5). Le jeu ne dit pas quelle question était la bonne.

> En duo, le BA pose ses questions puis passe la parole au PO (même principe que le daily : le joueur qui a la
> parole lit à voix haute en classe).

#### Acte 3 — La spec (mardi après-midi)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 3.1 | 🟧 ⭐ | **Trier** les phrases du mail + du compte rendu : règle / contexte / hors périmètre. | Mon poste › Mon travail (`SpecWorkshop`) | Tri validé |
| 3.2 | 🟧 ⭐ | **Rapprocher** chaque règle de sa formulation testable (pool mélangé : juste / vague / fausse). | Idem | Fait |
| 3.3 | 🟧 ⭐ | **Chiffrer** les exemples (montant TTC attendu de chaque cas). | Idem | Fait |
| 3.4 | 🟧 | **Publier** la spec. | Confluence › `SPEC — Remise étudiante` | Page publiée |
| 3.5 | 🔁🟪 ⭐ | **Relecture croisée** : le PO lit la spec et signale **un** point (ou « rien à signaler ») parmi une liste : règle manquante, règle vague, exemple faux, hors périmètre inclus, rien. | Confluence, bouton « Demander une précision » | Retour envoyé |
| 3.6 | 🔁🟧 | Si le PO a signalé un point : le BA **corrige une fois** l'élément concerné et republie. | `SpecWorkshop` | Republiée (ou rien à faire) |

Notation de 3.5 (cachée) : le bon signalement est celui qui correspond à une **vraie** faiblesse de la spec
publiée (calculé sur le travail du BA) ; « rien à signaler » est juste seulement si la spec est parfaite. C'est
la tâche « synergie » : un PO attentif rattrape une erreur du BA avant qu'elle ne coûte cher.

#### Acte 4 — La story (mercredi matin)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 4.1 | 🟪 ⭐ | **Composer la story** : « En tant que … je veux … afin de … ». | Mon poste › Mon travail (`StoryWorkshop`) | Story composée |
| 4.2 | 🟪 ⭐ | **Cocher les critères d'acceptation** : les règles de la spec, sans les pièges (remise enseignants, bannière, réseaux sociaux). | Idem | Critères cochés |
| 4.3 | 🟪 ⭐ | **Estimer** : aller voir **Karim** (G sur le PNJ) qui donne son avis sur la complexité (« le plafond et le non-cumul, c'est deux cas de plus à coder »), puis choisir une estimation. | Îlot Courrier Sud puis Mon poste | Estimation choisie |
| 4.4 | 🟪 ⭐ | **Prioriser le backlog** : placer TS-70 parmi les tickets du backlog en tenant compte de la date du client. | Jira › Backlog (glisser-déposer) | Ordre validé |
| 4.5 | 🟪 | **Envoyer au sprint** : TS-70 passe dans le sprint en cours (Inès, SM PNJ, accepte par mail). | Jira | Ticket dans le sprint |

Pièces de la story (internes) :
- Rôle : ✅ *étudiant qui achète sur TechShop* · ❌ *agence de communication* · ❌ *enseignant*
- Action : ✅ *payer moins cher avec ma carte étudiante* · ❌ *voir une bannière de rentrée* · ❌ *cumuler toutes les remises*
- Bénéfice : ✅ *m'équiper pour la rentrée sans dépasser mon budget* · ❌ *que le site soit plus joli* · ❌ *gagner des points de fidélité*

Estimation attendue : 3 ou 5 points (1 = trop optimiste, 8+ = trop prudent). Priorité : TS-70 dans le
**premier tiers** du backlog (le client a dit que la date compte le plus) ; la remise enseignants, si le PO l'a
créée en ticket, en **bas** du backlog.

#### Acte 5 — Retour au client (mercredi après-midi)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 5.1 | 🟪 ⭐ | **Confirmer au client** ce qui sera fait : choisir le mail parmi 3. | Outlook, réponse guidée | Mail envoyé |
| 5.2 | 🟧 🟪 | Marc répond (réponse selon le choix) ; Claire passe à l'îlot pour le **bilan**. | Outlook + PNJ Claire | Bilan affiché |

Mails de 5.1 (internes) :
- ✅ « La remise étudiante (15 %, carte valide, plafond 30 €, non cumulable avec PROMO10) est planifiée dans le
  sprint en cours pour une mise en ligne avant le 1ᵉʳ septembre. La remise enseignants est notée pour plus
  tard. »
- ➖ « C'est dans le sprint, on vous tient au courant. » (ne reformule pas le périmètre)
- ❌ « Tout sera prêt pour le 1ᵉʳ septembre, enseignants compris. » (promesse hors périmètre)

### 3.4 Validation et score

**Mission validée** quand les tâches 0.1 → 5.2 sont toutes faites (3.6 seulement si un point a été signalé).

Score sur 100, jamais détaillé par bonne réponse — le bilan montre seulement un total par livrable :

| Livrable | Tâches | Points |
|---|---|---|
| Relation client | 1.2, 5.1 | 10 |
| Atelier | 1.4, 2.2, 2.3 | 20 |
| Spec | 3.1, 3.2, 3.3 | 35 |
| Relecture croisée | 3.5 | 10 |
| Story et backlog | 4.1 à 4.4 | 25 |

Étoiles : ★ mission validée · ★★ ≥ 60 · ★★★ ≥ 85. Le bilan de Claire commente **la forme** (« Le client
a eu l'impression qu'on ne l'écoutait pas », « La spec a été relue avant le sprint, bravo ») sans révéler la
réponse. La spec, la story et l'estimation publiées sont **gardées pour la mission 2** et la suite.

---

## 4. Mission 2 — « Le sprint démarre » (SM + PO, organisation)

### 4.1 Fiche mission

- **Durée visée** : 30 à 35 min réelles (une semaine de sprint ; le jeu **avance l'horloge** entre les actes,
  `clock.advance`, pour ne pas attendre 5 journées entières).
- **Rôles** : SM (Inès Moreau) et PO (Hugo Petit), équipe Courrier Sud. Le PO reprend son travail de la
  mission 1 (TS-70, son estimation, son backlog).
- **PNJ** : Claire Martin, Karim Benali (Dev), Hélène Vidal (DBA), Julie Roux (QA), Léa Bernard (BA, jouée en
  mission 1), Yanis Morel (support), Marc Lefèvre (client).
- **Objectif** : lancer le sprint qui contient TS-70 et l'amener jusqu'à la fin de semaine **sans que l'équipe
  reste bloquée** : sprint planifié avec un objectif, daily tenu, obstacles levés, rétrospective avec une action.
- **Livrables** : daily récurrent et sprint planning dans l'agenda, sprint Jira (objectif + tickets), compte
  rendu du daily, ticket GLPI d'obstacle, page Confluence `Rétro — Sprint 12`.
- **Ce que la mission apprend** : le SM **ne fait pas le travail des autres**, il crée les conditions pour
  qu'ils le fassent (cérémonies, temps limité, obstacles, protection du sprint) ; le PO **décide du contenu**,
  le SM **du cadre** ; on s'engage sur ce que l'équipe **peut** faire (capacité), pas sur tout le backlog.

### 4.2 La situation de départ

Lundi 9 h, mail de Claire à Inès et Hugo : « Le sprint 12 démarre aujourd'hui. Inès, organise-le ; Hugo, le
backlog doit être prêt pour le planning de 10 h 30. »

Backlog de Courrier Sud (ordre du PO à la fin de la mission 1 ; TS-71 arrive dans la nuit) :

| Ticket | Titre | Points | Prêt ? (interne) |
|---|---|---|---|
| TS-71 | **Anomalie de production** : commande bloquée quand le panier contient un article à 0 € | 3 | ✅ |
| TS-70 | Remise étudiante | estimation du PO en M1 (5 par défaut) | ✅ |
| TS-62 | Contrôle du code postal | 5 | ✅ |
| TS-64 | Points de fidélité | 5 | ✅ |
| TS-72 | Export des commandes pour la comptabilité | 3 | ✅ |
| TS-73 | Bannière de rentrée (demande de l'agence) | 2 | ❌ aucun critère d'acceptation |
| TS-74 | Remise enseignants (si créée par le PO en M1, sinon absente) | — | ❌ pas de spec, pas estimé |

Rapport Jira « Vélocité » des 3 derniers sprints : **21, 18, 24** points (moyenne 21). Agenda de l'équipe :
Karim en congé **mercredi**, Julie en formation **jeudi**. L'équipe qui produit : Dev, DBA, QA (3 personnes ×
5 jours = 15 jours-personne ; 13 disponibles).

**Capacité de référence** (interne) : 21 × 13/15 ≈ **18 points** (17 à 19 acceptés).
**Sélection de référence** : TS-71 + TS-70 + TS-62 + TS-64 = 18 points.

---

### 4.3 Script de la mission

Légende : 🟨 tâche du SM · 🟪 tâche du PO · 🔁 bascule de rôle en solo · ⭐ tâche notée · ⏩ l'horloge avance
jusqu'au prochain moment du script · **∥** faisable en parallèle en duo. En solo, le joueur commence SM.

#### Acte 0 — Briefing (lundi 9 h 00)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 0.1 | tous | Claire rappelle la mission 1 (TS-70 est prêt grâce au BA et au PO) et présente le Scrum Master : « Tu ne codes pas, tu ne décides pas du contenu : tu fais en sorte que l'équipe avance. » | Salle d'intégration (ou bureau de Claire si déjà intégré) | Dialogue terminé |
| 0.2 | tous | Rejoindre son poste. | — | Assis au poste |

#### Acte 1 — Préparer le sprint (lundi matin)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 1.1 | 🟨 | Lire le mail de Claire. | Outlook › Courrier | Mail ouvert |
| 1.2 | 🟨 ⭐ | **Planifier le daily** : type « Daily stand-up », **tous les jours** du sprint, à heure fixe le matin, 15 min, toute l'équipe invitée (BA, PO, Dev, DBA, QA). | Outlook › Calendrier (fonction existante) | Série créée |
| 1.3 | 🟨 ⭐ | **Planifier le sprint planning** : lundi 10 h 30, salle de réunion, PO + Dev + DBA + QA (+ BA facultatif). | Outlook › Calendrier | Réunion créée |
| 1.4 | 🔁🟪 ⭐ ∥ | **Vérifier que le backlog est prêt** (« définition de prêt ») : pour chaque ticket du haut du backlog, marquer *Prêt* ou *Pas prêt*. | Jira › Backlog, case « Prêt » | Tous les tickets marqués |
| 1.5 | 🟪 ⭐ | **Placer l'anomalie TS-71** dans le backlog (elle vient d'arriver). | Jira › Backlog (glisser-déposer) | Ordre validé |

Barème de 1.2 : série quotidienne, matin, ≤ 15 min, les 5 invités. Une réunion de 1 h ou sans la QA coûte des
points (le daily est court et concerne toute l'équipe). Barème de 1.5 : une anomalie qui bloque des commandes
en production passe **en tête**.

#### Acte 2 — Sprint planning (lundi 10 h 30)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 2.1 | 🟨 🟪 | Rejoindre la salle et s'asseoir. | Salle de réunion | Assis |
| 2.2 | 🟨 ⭐ | **Calculer la capacité** de l'équipe à partir du rapport de vélocité et des absences de l'agenda : saisir un nombre de points. | Écran de la salle : planning (vélocité + agenda) | Capacité saisie |
| 2.3 | 🔁🟪 ⭐ | **Proposer l'objectif du sprint** : choisir parmi 3 formulations. | Idem | Objectif choisi |
| 2.4 | 🟪 ⭐ | **Sélectionner les tickets** du sprint, dans l'ordre du backlog, jusqu'à la capacité. Karim et Julie (PNJ) réagissent si on dépasse (« Ça fait 26 points, on n'a jamais fait ça »). | Jira › Backlog → Sprint | Sprint démarré |
| 2.5 | 🔁🟨 | **Démarrer le sprint** : le kanban physique et l'écran mural se mettent à jour (existant). | Jira | Sprint actif |

Objectifs de 2.3 (internes) :
- ✅ « Les étudiants peuvent profiter de leur remise pour la rentrée, et plus aucune commande n'est bloquée. »
- ➖ « Faire TS-71, TS-70, TS-62 et TS-64. » (une liste de tickets, pas un objectif)
- ❌ « Terminer tout le backlog avant le 1ᵉʳ septembre. » (irréaliste, pas l'objectif d'un sprint)

Barème de 2.4 : TS-71 et TS-70 dans le sprint ; total ≤ capacité de référence + 1 ; aucun ticket *pas prêt* ;
l'ordre du backlog respecté (pas de TS-72 à la place de TS-62). Si le SM a saisi une capacité fausse, le PO
peut sélectionner « juste » par rapport à elle : seule la capacité du SM est pénalisée (chacun sa
responsabilité).

#### Acte 3 — Le daily (mardi, heure choisie en 1.2) ⏩

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 3.1 | 🟨 🟪 | Être connecté d'office à la salle virtuelle du daily (existant, `DailyRoom`). | Daily | Connecté |
| 3.2 | 🟨 ⭐ | **Donner la parole** à chaque membre (clic). Tout le monde doit parler une fois. | Daily | Tous ont parlé |
| 3.3 | 🟨 ⭐ | **Tenir le temps** : quand Julie et Karim lancent une discussion sur une règle, choisir entre « On règle ça maintenant » et « Vous en parlez juste après le daily avec Hugo ». | Daily, choix | Choix fait |
| 3.4 | 🟨 ⭐ | **Compte rendu** : cocher les lignes à retenir parmi les phrases entendues (obstacles, décisions), sans le détail technique. | Daily, écran de fin | CR publié |

Points scriptés des PNJ (`UPDATES` de la campagne) :
- **Karim (Dev)** : « Hier : j'ai corrigé TS-71 en local. Aujourd'hui : je commence TS-70. Blocage : **mon compte
  est verrouillé sur la base de dev depuis ce matin**. » → obstacle A
- **Hélène (DBA)** : « Hier : requête de TS-71. Aujourd'hui : requête des cartes étudiantes. Blocage : aucun. »
- **Julie (QA)** : « Hier : recette de TS-71. Aujourd'hui : recette de TS-70. Blocage : **si la carte expire le
  jour même de la commande, la remise s'applique ou pas ?** » → obstacle B, et c'est elle qui lance la
  discussion de 3.3. *(Si la spec de M1 avait une formulation de R2 ou R3 vague, Julie pose la question sur
  cette règle-là à la place : la mission 1 a des conséquences.)*
- **Léa (BA)** : « Hier : spec de TS-62 relue. Aujourd'hui : prochain mail du client. Blocage : aucun. »
- **Hugo (PO)**, s'il est joué : il parle à voix haute ; sinon point scripté.

Bonnes lignes du compte rendu (internes) : le compte verrouillé de Karim ; la question de Julie sur la date
d'expiration (à traiter avec le PO) ; « TS-71 corrigé, en recette ». À ne pas retenir : le détail des
requêtes SQL, « aucun blocage » de chacun.

#### Acte 4 — Lever les obstacles (mardi, après le daily)

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 4.1 | 🟨 ⭐ | **Obstacle A — compte verrouillé** : ouvrir un ticket GLPI pour Karim : bon groupe, bonne description. | GLPI › Nouveau ticket | Ticket créé |
| 4.2 | 🟨 | Suivre le ticket : Yanis (support, PNJ) le résout en ~30 min de jeu ; prévenir Karim (G sur le PNJ). Son post-it avance sur le kanban. | GLPI + îlot | Karim débloqué |
| 4.3 | 🔁🟪 ⭐ | **Obstacle B — question de Julie** : choisir la réponse du PO. | Dialogue avec Julie (G) | Réponse donnée |
| 4.4 | 🟪 | Si le PO a choisi de demander au client : Marc répond par mail (« jusqu'à la date de fin incluse »), Léa (PNJ) met la spec à jour. | Outlook, Confluence | Spec mise à jour |
| 4.5 | 🔁🟨 ⭐ | **Obstacle C — le client court-circuite** (mercredi ⏩) : Marc écrit directement à Karim, Inès en copie : « Ajoutez la remise enseignants vite fait, c'est 5 minutes. » Le SM répond. | Outlook, réponse guidée | Mail envoyé |
| 4.6 | 🔁🟪 ⭐ | Le PO **répond au client** sur la remise enseignants. | Outlook, réponse guidée | Mail envoyé |

Réponses (internes) :
- **4.1 groupe** : ✅ *Support (N1/N2)* (un compte verrouillé, c'est le poste de l'utilisateur) · ❌ *Systèmes &
  réseau (N3)* · ❌ *Sécurité*. **Description** : ✅ « Compte de Karim Benali verrouillé sur la base de dev
  depuis ce matin, il ne peut plus travailler sur TS-70. » · ➖ « Karim a un problème. » · ❌ « Merci de donner
  à toute l'équipe les droits administrateur pour éviter ça. »
- **4.3** : ✅ « Je ne sais pas, je demande au client et je fais mettre la spec à jour. » · ❌ « Oui, incluse,
  ça me paraît logique. » (le PO invente une règle) · ❌ « Fais comme tu veux, Julie. »
- **4.5 (SM)** : ✅ « Karim, reste sur le sprint. Monsieur Lefèvre, je transmets votre demande à Hugo, notre
  PO, qui décide de ce qui entre dans le produit. » · ❌ « OK Karim, fais-le, c'est rapide. » · ❌ « Monsieur,
  merci de ne plus écrire à l'équipe. »
- **4.6 (PO)** : ✅ « Votre demande est dans le backlog ; nous la chiffrerons et la planifierons au prochain
  sprint planning, sans retarder la remise étudiante. » · ➖ « C'est noté. » · ❌ « On l'ajoute au sprint
  en cours. »

#### Acte 5 — Suivre et s'améliorer (vendredi) ⏩

| # | Rôle | Tâche | Où | Validation |
|---|---|---|---|---|
| 5.1 | 🟨 ⭐ | **Lire l'avancement** : Claire passe à l'îlot (« Vous allez tenir l'objectif ? »). Le SM répond en lisant le burndown et le kanban (selon ce qui a été fait : obstacles levés vite ou non, sprint surchargé ou non). | Jira › Rapports › Burndown, kanban physique | Réponse donnée |
| 5.2 | 🟨 ⭐ | **Rétrospective** (vendredi 16 h, salle) : les PNJ posent leurs post-its « Continuer / Arrêter / Commencer » ; le SM les **regroupe** en thèmes. | Salle de réunion, mur de post-its | Regroupé |
| 5.3 | 🟨 ⭐ | Choisir **une** action d'amélioration et la publier. | Confluence › `Rétro — Sprint 12` | Page publiée |
| 5.4 | 🟨 🟪 | Bilan de Claire. | PNJ Claire | Bilan affiché |

Réponses de 5.1 : la réponse honnête qui correspond aux chiffres réels (« Oui, il reste 5 points et 1 jour »
ou « Non, TS-64 ne sera pas fini : on prévient le PO maintenant »). Annoncer « oui » alors que le burndown dit
non coûte plus cher que de reconnaître le retard.

Post-its (scriptés) : « Le daily était court » · « Je suis resté bloqué une demi-journée » · « Le client
m'a écrit directement » · « La question sur la date d'expiration aurait dû être vue avant » · « Bonne ambiance ».
Thèmes attendus : *obstacles*, *communication avec le client*, *qualité des specs*.

Actions de 5.3 (internes) :
- ✅ « Avant chaque sprint planning, Julie et Léa relisent ensemble les specs des tickets prêts (Léa organise, dès
  lundi). » (concrète, quelqu'un s'en charge, une date)
- ➖ « Mieux communiquer. » (vague, personne ne s'en charge)
- ❌ « Interdire au client d'écrire à l'équipe. » (ni réaliste ni du ressort de l'équipe)

### 4.4 Validation et score

**Mission validée** quand les tâches 0.1 → 5.4 sont toutes faites (4.4 seulement si le PO a demandé au client).

| Livrable | Tâches | Points |
|---|---|---|
| Préparation | 1.2, 1.3, 1.4, 1.5 | 20 |
| Sprint planning | 2.2, 2.3, 2.4 | 30 |
| Daily | 3.2, 3.3, 3.4 | 15 |
| Obstacles | 4.1, 4.3, 4.5, 4.6 | 20 |
| Suivi et rétro | 5.1, 5.2, 5.3 | 15 |

Étoiles comme en mission 1. **Conséquences pour la suite** : le contenu du sprint, la capacité et l'action de
rétro passent à la mission 3 (un sprint surchargé met Karim sous pression : plus de stress dans l'ATH, moins de
temps pour TS-70) ; si la question de Julie a été « réglée » par le PO sans le client, la règle inventée part
dans le code et peut faire échouer les tests d'acceptation en mission 5.

### 4.5 Nouveautés à prévoir pour la mission 2

- Jira : case **« Prêt »** sur un ticket, **objectif du sprint**, bouton **démarrer le sprint**, rapports
  **Vélocité** et **Burndown** (calculés sur les tickets du sprint et l'horloge, `logic/` pur).
- Écran de sprint planning dans la salle (vélocité + absences tirées de l'agenda + saisie de la capacité).
- Daily : points scriptés propres à la campagne, choix « temps limité » pendant le daily, compte rendu par
  lignes à cocher (le compte rendu libre actuel reste pour le jeu libre).
- Mur de post-its de rétrospective (glisser pour regrouper), sur le modèle du kanban physique.
- Absences dans l'agenda des PNJ (Karim mercredi, Julie jeudi) : les PNJ absents ne sont pas à leur poste.

---

## 5. Notes de mise en œuvre

> **Fait (09/12/2026)** : missions 1 et 2 jouables en solo (voir CLAUDE.md, « Mode Campagne »). Écarts avec le script
> ci-dessus : le mail du client contient aussi deux phrases floues pour R4 (« pas de mélange avec nos autres codes promo »)
> et R5 (prix TTC), sans quoi le BA ne pourrait pas les écrire dans la spec ; la correction 3.6 du BA après la relecture
> n'est pas encore faite ; Karim et Julie viennent au poste (fenêtre de mission) au lieu d'un PNJ à viser ; l'horloge est
> arrêtée pendant la mission et saute au moment de chaque acte ; la question de Julie au daily ne dépend pas encore de
> la spec de la mission 1 ; le PO n'a pas créé TS-74 en mission 1 (il est toujours dans le backlog de la mission 2).

Tout en réutilisant l'existant, dans l'esprit de `logic/welcome.ts` :

- `data/campaign/missions.ts` : la liste des missions (rôles jouables, lot, script) ; `data/campaign/mission1.ts`
  : actes, tâches, dialogues d'atelier, réponses guidées. Le lot TS-70 rejoint `data/project/lots.ts` avec un
  champ `campaign: true` (exclu du jeu libre) et ses `reference` / `mutants` / `acceptance` vérifiés par
  `project.test.ts`.
- `logic/campaign.ts` (pur, portable serveur) : machine à états du script (`taskStatus`, `canStart`,
  `complete(task, résultat)`, `missionScore`, `stars`). Une tâche = `{ id, act, role, kind, where, scored }`.
  Les tâches se valident sur des **événements des stores existants** (mail lu, réunion créée, page publiée,
  ticket au sprint) : pas de nouveau chemin pour faire le travail.
- `stores/campaign.ts` : mission en cours, progression (gardée en localStorage), bascule de rôle en solo.
- Nouveaux éléments d'interface seulement là où rien n'existe : dialogue d'atelier (`ui/campaign/Workshop.vue`,
  sur le modèle de `VisitDialog`), « Demander une précision » dans Confluence, bilan de mission. Le
  `GuideTip` (F1) lit la tâche courante.
- Pendant la mission, les automatismes du jeu libre qui détourneraient l'attention (demande du jour, visite
  de collègue, panne réseau automatique) sont coupés ; l'open space, les PNJ et l'horloge tournent normalement.
- Accueil : bouton « Campagne » à côté de « Solo » ; en ligne, l'enseignant pourra plus tard lancer une mission
  pour des binômes.
