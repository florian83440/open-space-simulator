// Interventions physiques de l'Admin en salle serveurs (baie réseau) : brassage et configuration du
// switch d'étage, VPN et règles du pare-feu. Une entrée = un bon d'intervention + ses contrôles.
// Les tickets disent QUOI obtenir, jamais les commandes à taper.

import type { Intervention } from '@/logic/network/interventions'
import { port } from '@/logic/network/switch'

export const ADMIN_INTERVENTIONS: Intervention[] = [
  // ------------------------------------------------------------------- Switch : postes, VLAN
  {
    id: 'adm-sw-1', role: 'admin', device: 'switch', difficulte: 1, tuto: true,
    titre: 'Brancher le poste d’une nouvelle arrivante',
    requester: 'Claire Martin', urgency: 'Moyenne',
    ticket: `Emma arrive ce matin à l’îlot 4. Son PC est branché sur la prise murale B4-01 mais n’a pas de réseau.
- Brasser la prise B4-01 sur le port Gi0/13 du switch d’étage.
- Gi0/13 : port d’accès dans le VLAN 20 (BUREAUTIQUE), activé.
- Enregistrer la configuration du switch.`,
    setup: (s) => void (s.devices['B4-01'] = 'PC-B4-01'),
    checks: [
      { k: 'patch', outlet: 'B4-01', port: 13 },
      { k: 'port', port: 13, mode: 'access', vlan: 20, status: 'connected' },
      { k: 'saved' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'adm-sw-2', role: 'admin', device: 'switch', difficulte: 1,
    titre: 'Trois postes pour les nouveaux arrivants',
    requester: 'Claire Martin', urgency: 'Haute',
    ticket: `Trois développeurs arrivent lundi à l’îlot 4 (prises B4-02, B4-03 et B4-04).
- Les raccorder sur les ports Gi0/14, Gi0/15 et Gi0/16 (dans cet ordre).
- Réseau bureautique (VLAN 20), ports actifs.
- Description de chaque port : le nom de la prise (ex. « POSTE B4-02 »).
- Configuration enregistrée.`,
    setup: (s) => {
      for (const o of ['B4-02', 'B4-03', 'B4-04']) s.devices[o] = `PC-${o}`
    },
    checks: [
      { k: 'patch', outlet: 'B4-02', port: 14 },
      { k: 'patch', outlet: 'B4-03', port: 15 },
      { k: 'patch', outlet: 'B4-04', port: 16 },
      { k: 'port', port: 14, vlan: 20, status: 'connected', desc: 'B4-02' },
      { k: 'port', port: 15, vlan: 20, status: 'connected', desc: 'B4-03' },
      { k: 'port', port: 16, vlan: 20, status: 'connected', desc: 'B4-04' },
      { k: 'saved' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'adm-sw-3', role: 'admin', device: 'switch', difficulte: 2,
    titre: 'Un VLAN pour les imprimantes',
    requester: "Sarah N'Diaye", urgency: 'Moyenne',
    ticket: `Suite à l’audit sécurité, les imprimantes doivent sortir du réseau des postes.
- Créer le VLAN 40 nommé IMPRIMANTES.
- Y passer l’imprimante IMP-01 (déjà raccordée).
- Raccorder la nouvelle imprimante (prise IMP-02) sur Gi0/18, dans ce même VLAN, port actif.
- Configuration enregistrée.`,
    setup: (s) => void (s.devices['IMP-02'] = 'Imprimante IMP-02'),
    checks: [
      { k: 'vlan', id: 40, name: 'IMPRIMANTES' },
      { k: 'port', port: 17, vlan: 40, status: 'connected' },
      { k: 'patch', outlet: 'IMP-02', port: 18 },
      { k: 'port', port: 18, vlan: 40, status: 'connected' },
      { k: 'saved' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'adm-sw-4', role: 'admin', device: 'switch', difficulte: 2,
    titre: 'Isoler un poste infecté',
    requester: "Sarah N'Diaye", urgency: 'Très haute',
    ticket: `URGENT — le poste PC-B2-03 (prise B2-03) est infecté et contacte un serveur pirate.
- Couper son port sur le switch, sans toucher aux autres postes (on garde le câble pour l’analyse).
- Description du port : QUARANTAINE.
- Configuration enregistrée.`,
    // Le brassage a été refait : B2-03 n'arrive plus sur « son » port.
    setup: (s) => {
      s.patch[7] = 9
      s.patch[9] = 7
      s.running.ports[6] = port({ vlan: 20, description: 'POSTE B3-01' })
      s.running.ports[8] = port({ vlan: 20, description: 'POSTE B2-03' })
    },
    checks: [
      { k: 'port', port: 9, status: 'disabled', desc: 'QUARANTAINE' },
      { k: 'patch', outlet: 'B2-03', port: 9 },
      { k: 'saved' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'adm-sw-5', role: 'admin', device: 'switch', difficulte: 3,
    titre: 'Borne Wi-Fi en salle de réunion 2',
    requester: 'Hugo Petit', urgency: 'Moyenne',
    ticket: `Une borne Wi-Fi a été fixée au plafond de la salle de réunion 2 (prise SR2-01). Elle diffuse deux réseaux : le Wi-Fi des salariés (VLAN 20) et un Wi-Fi invités pour les clients (VLAN 30, à créer, nommé INVITES).
- Raccorder la borne sur Gi0/20.
- Le port doit transporter les deux VLAN, et seulement ceux-là.
- Port actif, configuration enregistrée.`,
    setup: (s) => void (s.devices['SR2-01'] = 'Borne Wi-Fi SR2'),
    checks: [
      { k: 'vlan', id: 30, name: 'INVITES' },
      { k: 'patch', outlet: 'SR2-01', port: 20 },
      { k: 'port', port: 20, mode: 'trunk', allowed: [20, 30], status: 'connected' },
      { k: 'saved' },
      { k: 'untouched' },
    ],
  },

  // ------------------------------------------------------------------- Pare-feu : VPN
  {
    id: 'adm-fw-1', role: 'admin', device: 'firewall', difficulte: 1, tuto: true,
    titre: 'Débloquer le télétravail',
    requester: 'Claire Martin', urgency: 'Haute',
    ticket: `Grève des transports demain : l’équipe doit pouvoir télétravailler.
- Activer le VPN nomades avec un protocole sûr.
- Réseau attribué aux nomades : 10.8.0.0/24.
- Connexion avec le compte de l’annuaire, réservée au groupe GG-Teletravail, double authentification obligatoire.
- Les nomades doivent ouvrir le bureau à distance (RDP) de leur poste et les applications internes en HTTPS sur les serveurs. Rien d’autre.
- Appliquer la configuration.`,
    checks: [
      { k: 'vpn-on' },
      { k: 'vpn-secure' },
      { k: 'pool' },
      { k: 'group', group: 'GG-Teletravail' },
      { k: 'mfa' },
      { k: 'flow', from: 'vpn', to: '192.168.20.15', service: 'RDP', allow: true },
      { k: 'flow', from: 'vpn', to: '192.168.10.20', service: 'HTTPS', allow: true },
      { k: 'flow', from: 'vpn', to: '192.168.10.30', service: 'MYSQL', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.20.15', service: 'SMB', allow: false },
      { k: 'applied' },
    ],
  },
  {
    id: 'adm-fw-2', role: 'admin', device: 'firewall', difficulte: 2,
    titre: 'Accès VPN de la QA à la recette',
    requester: 'Inès Moreau', urgency: 'Moyenne',
    ticket: `Julie (QA, groupe GG-Teletravail) fait la recette de TechShop depuis chez elle mais n’atteint pas le serveur de recette (SRV-RECETTE).
- Les nomades doivent joindre SRV-RECETTE en HTTPS.
- Aucun autre accès nouveau vers les serveurs (surtout pas la base de production ni SSH).
- Appliquer la configuration.`,
    setup: (f) => {
      f.vpn = { enabled: true, type: 'ipsec-ikev2', pool: '10.8.0.0/24', auth: 'annuaire', group: 'GG-Teletravail', mfa: true }
      f.rules.splice(3, 0, { id: 10, name: 'Nomades vers postes (RDP)', src: 'VPN-NOMADES', dst: 'LAN-BUREAUTIQUE', services: ['RDP'], action: 'autoriser', enabled: true })
    },
    checks: [
      { k: 'flow', from: 'vpn', to: '192.168.10.20', service: 'HTTPS', allow: true },
      { k: 'flow', from: 'vpn', to: '192.168.10.20', service: 'SSH', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.10.30', service: 'MYSQL', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.10.30', service: 'HTTPS', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.20.15', service: 'RDP', allow: true },
      { k: 'applied' },
    ],
  },
  {
    id: 'adm-fw-3', role: 'admin', device: 'firewall', difficulte: 2,
    titre: 'Les nomades n’accèdent à rien',
    requester: 'Support informatique', urgency: 'Haute',
    ticket: `Depuis la modification d’hier soir, les collègues en télétravail se connectent au VPN mais n’atteignent plus leur poste en bureau à distance.
La Cyber signale aussi que n’importe quel salarié peut se connecter au VPN, sans double authentification.
- Rétablir l’accès RDP des nomades à leur poste.
- VPN réservé au groupe GG-Teletravail, double authentification obligatoire.
- Appliquer la configuration.`,
    setup: (f) => {
      f.vpn = { enabled: true, type: 'ipsec-ikev2', pool: '192.168.20.0/24', auth: 'annuaire', group: 'Utilisateurs du domaine', mfa: false }
      f.rules.splice(3, 0, { id: 10, name: 'Nomades vers postes (RDP)', src: 'VPN-NOMADES', dst: 'LAN-BUREAUTIQUE', services: ['RDP'], action: 'autoriser', enabled: true })
    },
    checks: [
      { k: 'pool' },
      { k: 'group', group: 'GG-Teletravail' },
      { k: 'mfa' },
      { k: 'flow', from: 'vpn', to: '192.168.20.15', service: 'RDP', allow: true },
      { k: 'flow', from: 'vpn', to: '192.168.10.30', service: 'MYSQL', allow: false },
      { k: 'applied' },
    ],
  },
  {
    id: 'adm-fw-4', role: 'admin', device: 'firewall', difficulte: 3,
    titre: 'Audit : un VPN qui ouvre tout',
    requester: "Sarah N'Diaye", urgency: 'Haute',
    ticket: `Audit du pare-feu : une règle « temporaire » donne aux nomades l’accès à TOUT le réseau.
Appliquer le moindre privilège. Les nomades ont seulement besoin :
- du bureau à distance (RDP) vers les postes ;
- des applications internes en HTTPS sur les serveurs, sauf la base de production qui ne doit rien recevoir des nomades.
Et Internet ne doit toujours rien atteindre d’autre que le site TechShop. Appliquer la configuration.`,
    setup: (f) => {
      f.vpn = { enabled: true, type: 'ssl', pool: '10.8.0.0/24', auth: 'annuaire', group: 'GG-Teletravail', mfa: true }
      f.rules.unshift({ id: 10, name: 'Nomades (temporaire)', src: 'VPN-NOMADES', dst: 'TOUS', services: ['TOUS'], action: 'autoriser', enabled: true })
    },
    checks: [
      { k: 'flow', from: 'vpn', to: '192.168.20.15', service: 'RDP', allow: true },
      { k: 'flow', from: 'vpn', to: '192.168.10.20', service: 'HTTPS', allow: true },
      { k: 'flow', from: 'vpn', to: '192.168.10.30', service: 'HTTPS', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.10.30', service: 'MYSQL', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.10.20', service: 'SSH', allow: false },
      { k: 'flow', from: 'vpn', to: '192.168.20.15', service: 'SMB', allow: false },
      { k: 'flow', from: 'internet', to: '192.168.20.15', service: 'RDP', allow: false },
      { k: 'flow', from: 'internet', to: '172.16.0.10', service: 'HTTPS', allow: true },
      { k: 'applied' },
    ],
  },
]
