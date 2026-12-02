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
