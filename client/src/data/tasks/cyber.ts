import { bank } from './build'

const { trouver, choisir, ordonner, trier, completer } = bank('cyber')

export const CYBER_TASKS = [
  // --- Tuto ---
  trouver(
    'Une ligne anormale',
    'Journal de connexion de ce matin : clique sur la ligne anormale.',
    [
      '08:58:02  ok      l.bernard   10.0.2.14',
      '09:00:15  ok      h.petit     10.0.2.22',
      '09:01:40  echec   root        185.220.101.34',
      '09:02:11  ok      k.benali    10.0.3.41',
      '09:03:05  ok      j.roux      10.0.3.18',
    ],
    2,
    { tuto: true, mono: true },
  ),
  choisir(
    'Phishing flagrant',
    'Lequel de ces mails est une tentative d’hameçonnage ?',
    [
      '« securite@techc0rp-support.local » : « Votre mot de passe expire, cliquez ici sous 1 h »',
      '« ines.moreau@techcorp.local » : « Rappel : réunion d’équipe à 14 h en salle 1 »',
      '« claire.martin@techcorp.local » : « Bienvenue dans l’équipe TechShop »',
      '« julie.roux@techcorp.local » : « Anomalie TS-44 sur le total TTC »',
    ],
    [0],
    { tuto: true },
  ),

  // --- Banque ---
  completer(
    'Ports et services',
    'Complète.',
    'SSH écoute par défaut sur le port {{22|80|443}}, HTTPS sur le port {{443|21|25}}, et une base MariaDB sur le port {{3306|8080|53}}.',
  ),
  trier(
    'Légitime ou hameçonnage ?',
    'Classe chaque message reçu.',
    ['Légitime', 'Hameçonnage'],
    [
      ['Le support te demande ton mot de passe par mail pour « vérifier ton compte »', 1],
      ['Le SM t’invite à la rétrospective de vendredi', 0],
      ['« Colis bloqué : payez 1,99 € via ce lien » sur ta boîte pro', 1],
      ['La QA t’envoie le lien Jira de l’anomalie TS-44', 0],
      ['« Le PDG » te demande un virement urgent et confidentiel', 1],
    ],
  ),
  ordonner(
    'Trier les alertes',
    'Classe ces alertes de la plus grave à la moins grave.',
    [
      'Volume anormal de données sortantes depuis SRV-FILE-01',
      'Tentative d’injection SQL sur /api/products',
      'Scan de ports détecté sur le pare-feu',
      'Erreur 404 répétée sur le site web',
    ],
    { ends: ['Plus grave', 'Moins grave'] },
  ),
  trouver(
    'Connexion malveillante',
    'Un compte a été compromis cette nuit. Clique sur la ligne qui le montre.',
    [
      '02:10:44  ok     svc_backup  10.0.1.30   SRV-FILE-01',
      '02:14:02  echec  admin       45.155.205.99  SRV-WEB-01',
      '02:14:09  echec  admin       45.155.205.99  SRV-WEB-01',
      '02:14:31  ok     t.girard    45.155.205.99  SRV-WEB-01',
      '07:58:12  ok     t.girard    10.0.2.31   SRV-AD-01',
    ],
    3,
    { d: 2, mono: true },
  ),
  choisir(
    'Bloquer l’attaque',
    '300 échecs SSH en 10 minutes depuis 185.220.101.34 sur SRV-WEB-01. Quelle action immédiate ?',
    [
      'Bloquer l’adresse 185.220.101.34 sur le pare-feu',
      'Éteindre tous les serveurs de l’entreprise',
      'Bloquer tout le réseau 10.0.0.0/8',
      'Ne rien faire, les mots de passe sont solides',
    ],
    [0],
    { d: 2 },
  ),
  choisir(
    'Durcir le serveur web',
    'Coche les mesures qui renforcent la sécurité de SRV-WEB-01.',
    [
      'Interdire la connexion SSH directe en root',
      'Authentification SSH par clé plutôt que par mot de passe',
      'Appliquer les mises à jour de sécurité',
      'Ouvrir tous les ports pour simplifier',
      'Partager le mot de passe admin dans le canal d’équipe',
    ],
    [0, 1, 2],
    { d: 2 },
  ),
  ordonner(
    'Réponse à incident',
    'Remets les étapes de traitement d’un incident de sécurité dans l’ordre.',
    ['Détecter et qualifier l’alerte', 'Contenir (isoler, bloquer)', 'Éradiquer la cause', 'Restaurer le service', 'Rédiger le retour d’expérience'],
    { d: 3 },
  ),
  trouver(
    'Injection SQL',
    'Journal du serveur web : clique sur la requête malveillante.',
    [
      'GET /api/products?category=casques 200',
      'GET /api/products?page=2 200',
      "GET /api/products?id=1' OR '1'='1 500",
      'POST /api/cart 201',
      'GET /index.html 200',
    ],
    2,
    { d: 3, mono: true },
  ),
]
