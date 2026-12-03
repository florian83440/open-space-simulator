import { bank } from './build'

const { choisir, ordonner, completer, trier, trouver, composer } = bank('devops')

export const DEVOPS_TASKS = [
  // --- Tuto ---
  ordonner(
    'Les étapes d’un pipeline',
    'Remets les étapes du pipeline TechShop dans l’ordre où elles s’exécutent.',
    ['Build (installation et compilation)', 'Tests unitaires', 'Qualité et sécurité (lint, audit)', 'Déploiement en recette', 'Mise en production'],
    { tuto: true },
  ),
  choisir(
    'Lire un pipeline',
    'Le pipeline #409 est rouge : le job « tests-unitaires » est en échec et « deploy-recette » est grisé. Pourquoi n’a-t-il pas été déployé ?',
    [
      'Une étape en échec bloque les étapes suivantes',
      'Le serveur de recette est éteint',
      'Le déploiement en recette est toujours manuel',
      'Le pipeline a été annulé par la QA',
    ],
    [0],
    { tuto: true },
  ),

  // --- Banque ---
  trier(
    'CI ou CD ?',
    'Range chaque action : intégration continue (vérifier chaque commit) ou déploiement continu (livrer).',
    ['Intégration continue (CI)', 'Déploiement continu (CD)'],
    [
      ['Lancer les tests à chaque commit', 0],
      ['Compiler l’application', 0],
      ['Analyser le code (lint)', 0],
      ['Publier l’image dans le registre', 1],
      ['Mettre à jour l’environnement de recette', 1],
      ['Basculer la production sur la nouvelle version', 1],
    ],
  ),
  completer(
    'Git au quotidien',
    'Complète les commandes.',
    'Pour récupérer les derniers commits : git {{pull|push|clone}}. Pour créer une branche de correctif : git {{switch -c|merge|tag}} fix/ts-44. Pour marquer la version livrée : git {{tag|stash|reset}} v1.4.0.',
  ),
  choisir(
    'Où ranger un secret ?',
    'Le déploiement a besoin du mot de passe de la base de production. Où le mettre ?',
    [
      'Dans une variable protégée et masquée de la CI (ou un coffre-fort de secrets)',
      'En clair dans le fichier .gitlab-ci.yml',
      'Dans le README pour que tout le monde le trouve',
      'Dans un commentaire du code',
    ],
    [0],
  ),
  trouver(
    'Dockerfile',
    'L’image se construit mais le conteneur ne répond pas sur le port prévu (80). Clique sur la ligne fautive.',
    [
      'FROM node:22-alpine AS build',
      'WORKDIR /app',
      'COPY package*.json ./',
      'RUN npm ci',
      'COPY . .',
      'RUN npm run build',
      'FROM nginx:alpine',
      'COPY --from=build /app/dist /usr/share/nginx/html',
      'EXPOSE 8080',
    ],
    8,
    { d: 2, mono: true },
  ),
  ordonner(
    'Mettre en production',
    'Remets la procédure de mise en production dans l’ordre.',
    [
      'Vérifier que le pipeline de main est vert jusqu’en recette',
      'Obtenir le feu vert de la QA et du PO (go / no-go)',
      'Prévenir l’équipe et le support de la fenêtre de mise en production',
      'Déclencher le job « deploy-production »',
      'Surveiller les indicateurs (erreurs, temps de réponse)',
      'Annoncer la nouvelle version (notes de version)',
    ],
    { d: 2 },
  ),
  choisir(
    'Ça casse en production',
    'Juste après la mise en production, le taux d’erreurs 500 passe de 0,1 % à 12 %. Que faire en premier ?',
    [
      'Revenir à la version précédente (retour arrière), puis analyser',
      'Attendre une heure pour voir si ça se calme',
      'Corriger directement le code sur le serveur de production',
      'Redémarrer tous les serveurs de l’entreprise',
    ],
    [0],
    { d: 2 },
  ),
  composer(
    'Écrire un job de CI',
    'Compose le job de tests du fichier de pipeline : place chaque ligne dans le bon emplacement.',
    ['nom du job', 'étape', 'image', 'commande'],
    [
      ['tests-unitaires:', 0],
      ['stage: test', 1],
      ['image: node:22-alpine', 2],
      ['script: npm test', 3],
      ['stage: production', null],
      ['script: rm -rf /', null],
    ],
    { d: 2, mono: true },
  ),
  trouver(
    'Pipeline YAML',
    'Le déploiement en production part tout seul à chaque commit, sans validation. Clique sur la ligne à corriger.',
    [
      'deploy-production:',
      '  stage: production',
      '  image: bitnami/kubectl',
      '  script:',
      '    - kubectl -n production set image deploy/techshop app=$IMAGE',
      '  environment: production',
      '  when: on_success',
      '  only: [main]',
    ],
    6,
    { d: 3, mono: true },
  ),
  choisir(
    'Stratégies de déploiement',
    'Coche les stratégies qui permettent de mettre en production sans coupure de service.',
    [
      'Bleu / vert (deux environnements, on bascule le trafic)',
      'Canari (une petite partie des utilisateurs d’abord)',
      'Mise à jour progressive (rolling update)',
      'Arrêter le site, copier les fichiers, le relancer',
    ],
    [0, 1, 2],
    { d: 3 },
  ),
  trier(
    'Quel environnement ?',
    'Range chaque usage dans le bon environnement.',
    ['Développement', 'Recette', 'Production'],
    [
      ['Le Dev essaie sa branche en cours', 0],
      ['La QA joue la campagne de tests', 1],
      ['Le client valide la démo avant livraison', 1],
      ['Les vrais clients passent commande', 2],
      ['Données réelles, accès très restreints', 2],
    ],
    { d: 2 },
  ),
  completer(
    'Indicateurs DevOps',
    'Complète.',
    'Le temps moyen pour rétablir le service après un incident s’appelle le {{MTTR|SLA|KPI}}. La part des mises en production qui provoquent un incident est le taux d’{{échec des changements|disponibilité|occupation}}. Plus on livre {{souvent et petit|rarement et gros|le vendredi soir}}, plus ce taux baisse.',
    { d: 3 },
  ),
]
