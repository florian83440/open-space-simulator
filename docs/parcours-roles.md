# Parcours de gameplay par rôle — Open Space Simulator

Document compagnon de `conception.md`. Il détaille, **pour chacun des 7 rôles**, le parcours du joueur :
sa **présentation** (onboarding), ses **tâches tuto** (prise en main) et son flux de **tâches
aléatoires** cohérentes avec le reste de l'équipe.

---

## 0. Changement de cadre (déc. 2026) — lobbies & jeu libre

On **abandonne le « entreprise vs entreprise »** et le classement automatique entre équipes.

- Le jeu propose des **lobbies indépendants** en **mode jeu libre**. Un lobby = un open space
  autonome avec ses joueurs et ses rôles. Les lobbies **ne communiquent pas** et ne sont **pas
  comparés automatiquement**.
- **L'enseignant compare lui‑même les lobbies en classe** (observation, points affichés par lobby,
  discussion). Le jeu n'impose ni gagnant ni compétition.
- Le **score reste utile à l'intérieur d'un lobby** : points par joueur et par rôle, progression,
  retour « validé / à revoir ». Il sert la motivation et le repère de l'enseignant, pas un classement
  inter‑lobby.
- Chaque lobby partage un **contexte de projet à graine** (ex. « appli de réservation RestoLib ») :
  toutes les tâches des différents rôles tournent **autour du même projet**, pour que l'équipe se
  sente cohérente même si, en jeu libre, la circulation stricte des tickets n'est pas imposée.
- **Horloge & rotation :** une journée = **9h→17h en 6 min réelles** (×80). **Tous les 3 jours, les
  joueurs changent de rôle** → chacun finit par **jouer tous les rôles** ; d'où l'importance que chaque
  parcours ci‑dessous ait une **présentation claire** et des **tâches tuto** (on redécouvre un métier à
  chaque rotation).

> Impact conception : les sections « entreprises concurrentes » et « score comparé entre entreprises »
> de `conception.md` sont remplacées par cette logique de lobbies. Voir la mise à jour en tête de
> `conception.md`.

---

## 0 bis. Projet d'équipe (déc. 2026) — tous les rôles indispensables

Le lobby réalise **un projet commun** : l'API PHP de la boutique TechShop, découpée en **lots**. Chaque lot
traverse toute la chaîne et **chaque rôle est le seul à pouvoir faire son étape** :

| Étape | Rôle | Travail réel | Sans lui… |
|---|---|---|---|
| Demande | Client (PNJ) | mail avec règles, contexte et demandes hors périmètre | — |
| Spec | **BA** | trie le mail, formule des règles testables, chiffre les exemples → Confluence | le Dev ne connaît pas les règles |
| Story prête | **PO** | story, critères d'acceptation, estimation → ticket dans le sprint | rien n'arrive au Dev |
| Code | **Dev** | écrit **à la main** la fonction PHP (les lots réutilisent les fonctions des précédents) | — |
| Recette | **QA** | écrit **en parallèle** des cas entrée → attendu (vrais tests PHPUnit), les joue sur le code, valide ou ouvre une anomalie | pas de validation |
| Production | **DevOps** | met en production ; le client vérifie alors chaque lot avec ses propres tests | le lot n'est pas livré |

Les erreurs se propagent comme en vrai : une règle mal écrite par le BA, mal comprise par le Dev (il peut
**aller voir le BA**) ou non testée par la QA ressort **en production** (mail du client, anomalie, points
perdus). Retour toujours sous forme de **score**, jamais de correction.

**Pas d'objectif du jour** : chaque équipe avance à son rythme ; les points montent avec l'avancement
(spec, story, recette, livraison) et chaque lot en production rapporte **en continu**. Les tâches tirées
au hasard ci-dessous restent dans « Mon poste › Entraînement ». SM, Admin et Cyber sont en appui pour
l'instant ; leurs étapes projet (déblocage, environnements et base de données, revue sécurité du code)
sont la suite.

---

## 1. Principes communs à tous les parcours

1. **Présentation du rôle** à la première connexion au poste : qui tu es, ta mission, tes outils, ta
   **place dans la chaîne** d'équipe. Court, lisible, non bloquant.
2. **Tâches tuto** (1 à 3) : des versions simples et balisées du métier pour prendre en main
   l'interface et le type de mini‑jeu. On guide la **forme** (où cliquer), **jamais le fond** (la
   bonne réponse).
3. **Flux de tâches aléatoires** : tirées **sans répétition** d'une banque (viser ~100 par rôle),
   **difficulté croissante**, autour du **projet du lobby**.
4. **Ne rien guider** : chaque tâche est un **mini‑jeu** (placer, ordonner, compléter, choisir la
   bonne formulation, trouver l'erreur). Le retour est un **score**, jamais une correction qui révèle
   la réponse.
5. **Cohérence d'équipe** : l'entrée d'une tâche peut être la sortie d'un autre rôle (chaîne
   `Client → BA → PO → Dev → QA → Admin`, le **Cyber** protège, le **SM** fluidifie). En jeu libre
   on ne force pas la circulation, mais on **ancre tout au même projet** à graine.

### Gabarit d'une tâche (à implémenter de façon uniforme)

```
Tâche {
  id
  role                     # ba | po | sm | dev | qa | cyber | admin
  titre
  type                     # trier | ordonner | composer | completer | choisir | trouver-erreur
  contexte                 # rappel du projet du lobby (graine)
  consigne                 # courte, sans guider
  donnees                  # banque (fragments, lignes, cas, logs…)
  solution                 # interne, jamais montrée
  validation(reponse)      # -> { score, pts }  (retour chiffré, pas de correction)
  dependance?              # optionnel : issue d'un autre rôle (ex. bug QA -> Dev)
  difficulte               # 1..n (progression)
}
```

### Rôles → apps du poste (« Mon poste »)

| Rôle | Apps principales |
|---|---|
| BA | Specs, Mail client, Jira |
| PO | Jira (backlog), Specs |
| SM | Calendrier (emploi du temps), Jira (board) |
| Dev | VS Code, Jira |
| QA | Tests, Jira (bugs), VS Code (lecture) |
| Cyber | SOC / supervision, GLPI (incidents) |
| Admin | GLPI (incidents), Terminal / supervision |

---

## 2. Parcours détaillés

### 🟧 BA — Business Analyst

**Présentation.** Tu es l'oreille du client. Tu recueilles le besoin, tu cadres le **périmètre** et tu
rédiges des **spécifications** claires et testables. Sans toi, l'équipe code à l'aveugle.
**Place dans l'équipe :** reçoit le besoin (client / appel d'offre) → produit des specs → **PO**.

**Tâches tuto.**
- Lire un court mail client et cocher les 2 phrases qui sont un **vrai besoin**.
- Compléter une règle de gestion avec le bon mot.

**Tâches aléatoires (types).**
- **Trier** les phrases d'un mail / appel d'offre : *dans le périmètre* vs *hors périmètre* (pièges).
- **Choisir** la meilleure formulation d'une règle de gestion (précise et testable).
- **Composer** une exigence « étant donné… quand… alors… » à partir de fragments.
- **Trouver** le critère d'acceptation manquant.
- **Compléter** un cahier des charges : glisser chaque exigence dans la bonne rubrique.

**Cohérence.** Entrée = mail / appel d'offre (PNJ client). Sortie = specs → alimentent les **US du PO**.

---

### 🟪 PO — Product Owner  *(déjà prototypé)*

**Présentation.** Tu portes la **vision produit**. Tu transformes les specs en **user stories** et tu
**priorises** le backlog par valeur métier. Tu décides quoi faire d'abord.
**Place dans l'équipe :** reçoit les specs (BA) → produit un backlog priorisé → **Dev / SM**.

**Tâches tuto.**
- Assembler 1 user story correcte à partir de blocs (déjà en place).
- Mettre 3 items de backlog dans l'ordre de priorité.

**Tâches aléatoires (types).**
- **Atelier user stories** : composer *En tant que… je veux… afin de…* (3 bonnes + pièges). ✅ fait
- **Priorisation du backlog** par valeur métier (ordonner). ✅ fait
- **Découper** une epic en stories cohérentes (choisir les bonnes).
- **Rejeter** les stories hors périmètre / sans valeur (trier).
- **Estimer** la valeur métier d'items (choisir le bon niveau).

**Cohérence.** Entrée = specs (BA). Sortie = backlog priorisé → **Dev** (quoi coder) et **SM** (quoi planifier).

---

### 🟨 SM — Scrum Master

**Présentation.** Tu es l'huile dans les rouages. Tu organises les **cérémonies**, tu pilotes
l'**emploi du temps**, tu lèves les **blocages**. Tu ne décides pas du produit : tu fais tourner l'équipe.
**Place dans l'équipe :** fluidifie tout le monde ; cadence Dev/QA à partir du backlog (PO).

**Tâches tuto.**
- Placer le **Daily** au bon créneau dans le calendrier.
- Identifier le blocage évident dans une liste.

**Tâches aléatoires (types).**
- **Planifier la journée** : placer les cérémonies (daily, planning, revue, rétro, comité sécu) aux
  bons créneaux (calendrier).
- **Planning poker** : estimer des tâches, en déduire une **vélocité**.
- **Lever un blocage** : choisir la bonne action de déblocage.
- **Rétrospective** : trier *ce qui a marché* / *à améliorer* / *actions*.
- **Réordonner le board** : remettre les tickets dans le bon état (To do / Doing / Done).

**Cohérence.** Entrée = backlog (PO) + capacité de l'équipe. Sortie = **plan / cadence** pour Dev et QA.

---

### 🟦 Dev — Développeur

**Présentation.** Tu construis le produit. Tu prends un **ticket** priorisé et tu écris le code qui
répond à la story, en t'appuyant sur les specs.
**Place dans l'équipe :** reçoit les stories (PO) + specs (BA) → produit une feature → **QA** la teste.

**Tâches tuto.**
- Remettre 3 lignes de code dans le bon ordre.
- Compléter un mot‑clé manquant.

**Tâches aléatoires (types).**
- **Ordonner** des lignes / blocs de code mélangés pour former une fonction correcte.
- **Compléter** un mot‑clé, un opérateur ou une condition manquante.
- **Trouver** la ligne qui bugge (sans montrer la correction).
- **Implémenter un ticket** : choisir la bonne approche parmi plusieurs.
- **Corriger un bug** remonté par la QA (lien d'équipe, cf. QA).

**Cohérence.** Entrée = ticket priorisé (PO) + spec (BA). Sortie = feature testable → **QA** ; les
**bugs** reviennent du QA au Dev.

---

### 🟩 QA — Testeur / Qualité

**Présentation.** Tu es le garde‑fou de la qualité. Tu écris et joues les **tests**, tu vérifies que la
feature respecte les **critères d'acceptation**, et tu **remontes les bugs**.
**Place dans l'équipe :** reçoit la feature (Dev) + critères (BA/PO) → renvoie les **bugs** au Dev.

**Tâches tuto.**
- Ordonner un scénario de test simple (étapes).
- Repérer le cas de test qui manque.

**Tâches aléatoires (types).**
- **Composer** un scénario *Étant donné / Quand / Alors* à partir de blocs.
- **Associer** chaque exigence à son cas de test (appariement).
- **Trouver** le **cas limite** manquant.
- **Reproduire un bug** : ordonner les étapes de reproduction.
- **Corriger un jeu de données** de test pour que les tests passent.

**Cohérence.** Entrée = feature (Dev) + critères (BA/PO). Sortie = **bugs** → **Dev** ; feuille verte → la story avance.

---

### 🟥 Cyber — Cybersécurité

**Présentation.** Tu protèges le SI. Tu surveilles, tu détectes et tu **réponds aux attaques**. Beaucoup
de tes tâches sont déclenchées par des **événements aléatoires** (le hacker PNJ).
**Place dans l'équipe :** réagit aux **events d'attaque**, coordonne avec l'**Admin**.

**Tâches tuto.**
- Repérer la ligne de log « anormale » évidente.
- Reconnaître un mail de phishing flagrant.

**Tâches aléatoires (types, souvent déclenchées par un event).**
- **Trouver** la connexion malveillante dans des logs (choisir la ligne).
- **Bloquer** le bon port / la bonne IP (choisir).
- **Trier** des alertes par gravité.
- **Phishing** : vrai mail vs tentative (classer).
- **Durcir** une config : cocher les bonnes options.

**Cohérence.** Déclencheur = **event d'attaque** (hacker PNJ) → Cyber **+** Admin. Une attaque non
traitée dégrade le lobby (petit tip/indicateur, pas de game over).

---

### 🟩 Admin — Admin système & réseaux (SI)

**Présentation.** Tu tiens l'infrastructure debout. Tu traites les **incidents** (GLPI), tu gères les
**accès**, tu fournis l'environnement aux Devs. Les **pannes** (events) t'arrivent dessus.
**Place dans l'équipe :** traite incidents/pannes, outille le Dev, collabore avec le **Cyber**.

**Tâches tuto.**
- Classer un ticket GLPI selon sa priorité.
- Choisir le bon niveau de droits pour une demande d'accès simple.

**Tâches aléatoires (types).**
- **Diagnostiquer** un incident GLPI : choisir la cause probable.
- **Ordonner** les étapes de résolution d'une panne.
- **Attribuer un accès** : le bon niveau de droits (ni trop, ni trop peu).
- **Réseau / DNS** : trouver la clé (port, enregistrement, route).
- **Sauvegarde / restauration** : ordonner la procédure.

**Cohérence.** Déclencheur = **event panne** + demandes (tickets) des autres rôles. Sortie = **SI
opérationnel** pour toute l'équipe ; travaille avec le Cyber sur les incidents de sécurité.

---

## 3. Événements aléatoires (amorce, détaillé en V6)

Les events alimentent surtout **Cyber** et **Admin**, mais touchent aussi les autres :

- **Client** : nouvelle demande / appel d'offre → tâche **BA** ; relance → pression (tip).
- **Manager** : met la pression sur les délais → impacte la cadence (**SM**).
- **Hacker** : attaque → tâche **Cyber** (+ Admin).
- **Panne** : incident infra → tâche **Admin**.

Les events sont **scriptés + aléatoires à graine** (reproductibles, réglables par le prof), **sans LLM**.
En jeu libre, ils rythment la session sans imposer d'échec : un event non traité = indicateur en baisse
et petit tip, pas de défaite.

---

## 4. Banque de tâches

- Même moteur que le PO : **banque par rôle**, **tirage sans remise** (pas de répétition dans une
  session), **difficulté croissante**.
- Objectif : **~100 tâches par rôle**, extensibles ligne à ligne (comme `sset()`/`bset()` du prototype).
- Toutes les tâches d'un lobby partagent le **contexte de projet** (graine) pour la cohérence d'équipe.
