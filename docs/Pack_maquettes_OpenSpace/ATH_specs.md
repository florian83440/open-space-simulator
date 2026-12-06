# ATH – Open Space Simulator : spécifications pour l'intégration

Référence visuelle : `ATH_maquette.html` (ouvrir dans un navigateur ; touches I, T, 1–6, Échap fonctionnelles).
Résolution de référence : **1600×900**. Toutes les positions sont en px à cette résolution ; à mettre à l'échelle (canvas scaler / anchors) pour les autres résolutions.

## Direction artistique

- Style **carré / rétro jeu** : aucun coin arrondi (sauf le boîtier du téléphone : 6 px), bordures 2 px, ombre portée dure `4px 4px 0` noire à 45 %.
- Panneaux semi-transparents sombres posés sur la scène 3D.
- Polices : **IBM Plex Mono** (texte), **Chakra Petch** 600/700 (titres, chiffres, glyphes d'objets). Google Fonts, licence OFL.

### Couleurs (tokens)

| Token | Valeur | Usage |
|---|---|---|
| panel | `rgba(12,14,17,0.90)` | fond des panneaux |
| panel-strong | `rgba(12,14,17,0.96)` | inventaire ouvert |
| border | `#3A414B` | bordures des panneaux |
| text | `#E8EAED` | texte principal |
| muted | `#9AA3AE` | labels, métadonnées |
| dim | `#6B7480` | tâches faites, slots vides |
| accent | `#F5B83D` | couleur principale (XP, slot actif, info-bulle, onglet actif) |
| ok | `#4ADE80` | dispo, tâche faite |
| info | `#60A5FA` | en réunion, énergie |
| warn | `#F97316` | concentré, stress, tâche non commencée |
| violet | `#C084FC` | pause café |
| danger | `#EF4444` | badge de notifications |
| track | `rgba(255,255,255,0.10)` | fond des jauges |

### Typo
- Labels de section : 11 px, MAJUSCULES, interlettrage 0.12em, couleur muted.
- Texte courant : 13 px. Métadonnées : 12 px. Micro-texte (slots) : 10 px.
- Titres : Chakra Petch 700 — rôle 19 px, horloge 26 px, inventaire 18 px, téléphone 30 px.

## Disposition (ancrages)

| Bloc | Ancrage | Position / taille |
|---|---|---|
| Rôle + tâches du rôle | haut-gauche | x 24, y 24, largeur 340 |
| Horloge + jauges + équipe | haut-droite | marge 24/24, largeur 300 |
| Suivi de tâches | bas-gauche | marge 24/24, largeur 360 |
| Barre rapide (hotbar) | bas-centre | marge bas 24 |
| Inventaire complet | bas-centre | marge bas 116, largeur 520 |
| Bouton téléphone | bas-droite | marge 24/24, 64×76 |
| Téléphone ouvert | bas-droite | marge droite 104, bas 24, 280×470 |
| Réticule | centre | carré 6×6 blanc |
| Prompt d'interaction | centre | 30 px sous le réticule |

Espacement entre panneaux empilés : 10 px. Padding des panneaux : 12–16 px.

## Composants

### 1. Carte de rôle (haut-gauche)
- Avatar carré 52×52 fond accent, initiales.
- Label « Ton rôle · Niv. N », nom du rôle, jauge d'XP (6 px de haut) + « xp / xpMax XP ».

### 2. Tâches du rôle
- En-tête « Tâches du rôle » + compteur `faites / total`.
- Ligne : case à cocher carrée (verte cochée si faite, grise sinon), libellé (gris si fait), heure limite ou « Fait ».

### 3. Horloge + jauges (haut-droite)
- « Jour · Sprint N », heure en grand.
- Jauges Énergie (info) et Stress (warn), 90×6 px.

### 4. Équipe
- Par membre : avatar carré 34×34 avec initiales + pastille de statut carrée 11×11 (coin bas-droite), nom, poste, statut texte coloré.
- Statuts : Dispo (ok), En réunion (info), Concentré·e (warn), Pause café (violet), Absent·e (dim).

### 5. Suivi de tâches + info-bulle (bas-gauche)
- Par tâche : titre, % coloré, jauge 5 px.
- **Survol** (ou sélection manette) → info-bulle à droite du panneau (décalage 14 px, alignée en bas de la ligne), 260 px de large, fond `#14171C`, bordure 2 px accent. Contenu : titre, description, « Demandé par X », « Échéance », « Récompense » (accent).
- La ligne survolée passe à fond `rgba(255,255,255,0.08)`.

### 6. Barre rapide
- 6 slots 60×60 : numéro de touche (haut-gauche), glyphe/icône, nom, quantité (bas-droite).
- Slot actif : bordure 2 px accent. Slot vide : « Vide », gris.
- Bouton « Sac [I] » à droite ; fond accent 25 % quand l'inventaire est ouvert.

### 7. Inventaire complet
- Grille 6×3 (18 emplacements), cellules 72 px de haut, compteur « n / 18 emplacements ».
- Aide : glisser un objet vers la barre rapide pour l'assigner à une touche 1–6.

### 8. Téléphone
- Bouton avec icône, « Tél · T », badge rouge du nombre de notifications non lues.
- Ouvert : boîtier sombre, écran `#1B1F25`, heure + date, 3 onglets (Messages / Mails / Agenda ; onglet actif fond accent texte foncé), liste de cartes `#262B33` (expéditeur, heure, texte).

### 9. Prompt d'interaction
- Touche dans un carré accent 26×26 + « Action **Cible** · Rôle ». Affiché quand le joueur vise un PNJ/objet interactif.

## Contrôles

| Touche | Action |
|---|---|
| I | ouvrir/fermer l'inventaire |
| T | ouvrir/fermer le téléphone |
| 1–6 | choisir le slot actif |
| E | interagir (prompt) |
| Échap | fermer inventaire et téléphone |

Quand l'inventaire ou le téléphone est ouvert : libérer le curseur, bloquer la caméra.

## Modèle de données suggéré

```ts
type RoleTask   = { label: string; deadline?: string; done: boolean };
type Member     = { initials: string; name: string; job: string; status: 'dispo'|'reunion'|'concentre'|'pause'|'absent'; color: string };
type TrackedTask= { title: string; progress: number /*0..1*/; color: string; desc: string; from: string; due: string; reward: string };
type Item       = { id: string; name: string; icon: string; stackable: boolean };
type Slot       = { itemId: string; qty?: number } | null;
type PhoneEntry = { from: string; time: string; text: string };

type HudState = {
  role: { name: string; level: number; xp: number; xpMax: number };
  roleTasks: RoleTask[];
  clock: { dayLabel: string; time: string }; energy: number; stress: number;
  team: Member[];
  tracker: TrackedTask[];
  hotbar: Slot[6]; activeSlot: number;
  bag: Slot[]; bagSize: number;
  phone: { unread: number; messages: PhoneEntry[]; mails: PhoneEntry[]; agenda: PhoneEntry[] };
  interaction?: { key: string; verb: string; target: string; subtitle?: string };
  ui: { inventoryOpen: boolean; phoneOpen: boolean; phoneTab: 'msg'|'mail'|'cal' };
};
```

## Notes
- Les glyphes d'objets (CAF, USB…) sont des placeholders : à remplacer par des icônes.
- Le fond quadrillé « Vue 3D du jeu » représente la scène 3D existante : ne pas l'intégrer.
- Toutes les données (noms, tâches, messages) sont des exemples.

---

# Écrans de connexion

Deux propositions (choisir l'une des deux) :

- `Connexion_A_menu.html` : **menu de jeu**. Titre + menu vertical à gauche, panneau contextuel au centre, encart compte en haut à droite, fenêtre modale Connexion/Inscription.
- `Connexion_B_titre.html` : **écran titre**. Titre centré, deux blocs côte à côte « 01 · Jouer » et « 02 · Ton compte » (le bloc compte affiche le profil une fois connecté).

Même direction artistique que l'ATH (tokens ci-dessus). Fond : la scène 3D de l'open space avec une caméra lente ; en version A, un voile sombre dégradé de gauche (92 %) à droite (20 %) garde le menu lisible.

## Flux commun

- **Étudiant** : code de partie (6 caractères, majuscules, affichage espacé) + prénom → « Rejoindre l'entreprise ».
- **Enseignant** : compte obligatoire → « Créer une partie » (génère le code à partager).
- **Solo** : mode test hors ligne, choix du rôle de départ → « Lancer la journée ».
- **Compte (facultatif pour les élèves)** :
  - Connexion : identifiant ou e-mail, mot de passe, lien « Mot de passe oublié ? ».
  - Inscription : prénom, classe, identifiant ou e-mail, mot de passe.
  - Une fois connecté : prénom pré-rempli, progression (niveau, XP, rôle, inventaire, historique) chargée à l'entrée dans la partie.
  - En invité : avertissement « ta progression n'est pas gardée » avec lien vers l'inscription.
- Barre du bas : version, état du serveur (pastille verte/rouge), aides de touches.

## Version A – détails

| Élément | Position (1600×900) |
|---|---|
| Titre + menu | x 72, y 72, largeur 440 ; boutons de menu 56 px de haut, écart 6 |
| Panneau Rejoindre / Solo | x 600, y 236, largeur 440 |
| Panneau Paramètres | x 600, y 120, **taille fixe 660×640**, contenu des onglets en défilement |
| Encart compte | haut-droite, marge 32/28 |
| Barre du bas | pleine largeur, 48 px |
| Modale compte | centrée, largeur 460, voile noir 70 % |

Menu : entrée active = fond accent, texte foncé, petit carré marqueur. Navigation ↑/↓ + Entrée, Échap = retour / fermer la modale.

# Paramètres (dans la version A)

Panneau à taille fixe (660×640) : en-tête et onglets fixes, **zone de contenu qui défile**, pied fixe avec « Annuler » (annule les changements) et « Appliquer » (enregistre). Lien « Réinitialiser par défaut » en haut à droite.

## Onglet Audio
Curseurs 0–100 % avec valeur affichée :

| Réglage | Défaut |
|---|---|
| Volume général | 80 |
| Musique | 45 |
| Effets (objets, portes, clics) | 70 |
| Ambiance open space (claviers, imprimante, café) | 60 |
| Voix des collègues | 90 |

+ interrupteur OUI/NON « Couper le son quand le jeu est en arrière-plan » (défaut OUI). Volume effectif d'un canal = général × canal.

## Onglet Commandes
| Action | Groupe | Touche par défaut (AZERTY) |
|---|---|---|
| Avancer | Déplacement | Z |
| Reculer | Déplacement | S |
| Gauche | Déplacement | Q |
| Droite | Déplacement | D |
| Courir | Déplacement | Maj |
| Interagir / parler | Actions | E |
| Inventaire | ATH | I |
| Téléphone | ATH | T |
| Suivi de tâches | ATH | Tab |
| Pause / menu | Système | Échap |

Réaffectation : clic sur la touche → elle passe en état « écoute » (« … », bordure accent) → la touche suivante pressée est enregistrée. Échap annule. Si la touche est déjà utilisée par une autre action, **les deux actions échangent leurs touches** (jamais de doublon). Les touches 1–6 de la barre rapide restent fixes.

Conseil d'implémentation : stocker les touches par code physique (`KeyboardEvent.code` / scancode) pour que la disposition marche en AZERTY et QWERTY, et n'afficher que le nom localisé.

## Onglet Jeu
| Réglage | Défaut |
|---|---|
| Sensibilité souris (1–100) | 50 |
| Inverser l'axe vertical | NON |
| Sous-titres des dialogues | OUI |
| Afficher les aides de touches | OUI |

## Modèle de données suggéré

```ts
type Settings = {
  volume: { master: number; music: number; sfx: number; ambience: number; voice: number }; // 0..100
  muteInBackground: boolean;
  keys: Record<'fwd'|'back'|'left'|'right'|'run'|'interact'|'inv'|'phone'|'tasks'|'pause', string>;
  mouseSensitivity: number; // 1..100
  invertY: boolean; subtitles: boolean; keyHints: boolean;
};
type Account = { id: string; firstName: string; className: string; level: number; xp: number; role: string; gamesPlayed: number; tasksDone: number };
```

Les paramètres sont locaux à la machine ; la progression est liée au compte (serveur). Les données affichées (Thomas M., stats) sont des exemples.
