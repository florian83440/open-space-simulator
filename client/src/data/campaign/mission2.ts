import type { Ctx, Item, MissionDef, Opt } from '@/logic/campaign'
import { BRIEFING_TASKS, best, H, invites, part, seatInMeeting } from './common'

// Mission 2 — « Le sprint démarre » (SM + PO, organisation). Réponses internes : jamais affichées.

/** Estimation de TS-70 donnée par le PO en mission 1 (5 sinon). */
export const ts70Points = (c: Ctx) => (c.answer('m1.estimation') as number | undefined) ?? 5

/** Backlog de Courrier Sud au début du sprint 12 (ordre du PO, TS-71 arrivé dans la nuit en bas). */
export const backlog = (c: Ctx): (Item & { ready: boolean })[] => [
  { id: 'TS-70', label: 'TS-70 · Remise étudiante', points: ts70Points(c), ready: true },
  { id: 'TS-62', label: 'TS-62 · Contrôle du code postal', points: 5, ready: true },
  { id: 'TS-64', label: 'TS-64 · Points de fidélité', points: 5, ready: true },
  { id: 'TS-72', label: 'TS-72 · Export des commandes pour la comptabilité', points: 3, ready: true },
  { id: 'TS-73', label: 'TS-73 · Bannière de rentrée (demande de l’agence)', points: 2, ready: false },
  { id: 'TS-74', label: 'TS-74 · Remise enseignants', points: 0, ready: false },
  { id: 'TS-71', label: 'TS-71 · Anomalie de production : commande bloquée avec un article à 0 €', points: 3, ready: true },
]
/** Capacité de référence : 21 points de vélocité × 13 / 15 jours-personne ≈ 18. */
export const CAPACITY = 18

/** Backlog dans l'ordre choisi par le PO (tâche 1.5). */
const ordered = (c: Ctx) => {
  const items = backlog(c)
  const order = (c.answer('1.5') as string[] | undefined) ?? items.map((i) => i.id)
  return order.map((id) => items.find((i) => i.id === id)!)
}
const pointsOf = (c: Ctx, ids: string[]) => backlog(c).filter((i) => ids.includes(i.id)).reduce((a, i) => a + (i.points ?? 0), 0)

/** Le sprint sera-t-il en retard ? (surchargé, ou le compte de Karim débloqué tard) */
export const behind = (c: Ctx) => pointsOf(c, (c.answer('2.4') as string[] | undefined) ?? []) > CAPACITY + 1 || (c.answer('4.1') as number[] | undefined)?.[0] !== 0

const plannedDaily = (c: Ctx) => c.events.find((e) => e.type === 'daily')

export const GLPI_GROUPS: Opt[] = [
  { text: 'Support (N1/N2)', score: 1 },
  { text: 'Systèmes & réseau (N3)', score: 0 },
  { text: 'Sécurité', score: 0 },
]

export const MISSION2: MissionDef = {
  id: 'm2', n: 2, title: 'Le sprint démarre', phase: 'Organisation',
  summary: 'Le Scrum Master et le PO lancent le sprint 12 avec TS-70, tiennent le daily, lèvent les obstacles et animent la rétro.',
  roles: ['sm', 'po'],
  briefing: {
    accueil: [
      'Bonjour ! Grâce au BA et au PO, la remise étudiante (TS-70) est prête. Cette semaine, le sprint 12 démarre : c’est la mission du Scrum Master et du Product Owner.',
      'Inès, la Scrum Master, ne code pas et ne décide pas du contenu : elle fait en sorte que l’équipe avance. Hugo, le PO, décide de ce qui entre dans le produit.',
    ],
    projet: [
      'Le PO décide du contenu, le SM du cadre : les cérémonies, le temps, les obstacles, la protection du sprint.',
      'On s’engage sur ce que l’équipe peut faire : sa capacité, pas tout le backlog. Regarde la vélocité des derniers sprints et les absences de la semaine.',
      'La semaine va vite : le jeu avance l’horloge d’un moment du sprint à l’autre. Seul, tu joueras les deux rôles ; le guide te dira quand changer.',
    ],
  },
  acts: [
    { n: 0, title: 'Briefing', at: () => ({ day: 0, minute: H(9) }) },
    { n: 1, title: 'Préparer le sprint', at: () => ({ day: 0, minute: H(9, 5) }), effect: 'm2:mail' },
    {
      n: 2, title: 'Sprint planning',
      at: (c) => {
        const e = c.events.find((x) => x.type === 'planning' && x.day === 0)
        return { day: 0, minute: e ? Math.min(e.start, H(10, 30)) - 5 : H(10, 25) }
      },
    },
    { n: 3, title: 'Le daily', at: (c) => ({ day: 1, minute: plannedDaily(c)?.start ?? H(9, 30) }) },
    { n: 4, title: 'Lever les obstacles', at: (c) => ({ day: 1, minute: (plannedDaily(c)?.start ?? H(9, 30)) + 20 }) },
    { n: 5, title: 'Le client court-circuite', at: () => ({ day: 2, minute: H(9, 30) }), effect: 'm2:client' },
    { n: 6, title: 'Suivre le sprint', at: () => ({ day: 4, minute: H(14) }) },
    { n: 7, title: 'Rétrospective', at: () => ({ day: 4, minute: H(16) }) },
  ],
  groups: [
    { id: 'prep', label: 'Préparation', points: 20 },
    { id: 'planning', label: 'Sprint planning', points: 30 },
    { id: 'daily', label: 'Daily', points: 15 },
    { id: 'obstacles', label: 'Obstacles', points: 20 },
    { id: 'suivi', label: 'Suivi et rétro', points: 15 },
  ],
  tasks: [
    ...BRIEFING_TASKS,
    {
      id: '1.1', act: 1, role: 'sm', title: 'Lire le mail de Claire', app: 'outlook',
      how: ['Ouvre Outlook : Claire t’a écrit à propos du sprint 12.'],
      check: (c) => c.mailRead('sm', 'Sprint 12'),
    },
    {
      id: '1.2', act: 1, role: 'sm', title: 'Planifier le daily', app: 'outlook', group: 'prep',
      how: [
        'Outlook › Calendrier › « Nouvelle réunion », type « Daily stand-up ».',
        'Un daily, c’est tous les jours, à heure fixe le matin, court, avec toute l’équipe qui produit et ceux qui l’alimentent.',
      ],
      check: (c) => !!plannedDaily(c),
      quality: (c) => best(c.events.filter((e) => e.type === 'daily'), (e) => part(e.repeat === 'daily', e.start < H(12), e.duration <= 15, invites(e, ['ba', 'po', 'dev', 'dba', 'qa']))),
    },
    {
      id: '1.3', act: 1, role: 'sm', title: 'Planifier le sprint planning', app: 'outlook', group: 'prep',
      how: [
        'Outlook › Calendrier : réunion de type « Sprint planning », aujourd’hui à 10 h 30 comme l’a demandé Claire.',
        'Réserve une vraie salle ; invite ceux qui décident du contenu et ceux qui vont le réaliser.',
      ],
      check: (c) => c.events.some((e) => e.type === 'planning'),
      quality: (c) => best(c.events.filter((e) => e.type === 'planning'), (e) => part(e.day === 0 && e.start === H(10, 30), e.room !== 'Visio', invites(e, ['po', 'dev', 'dba', 'qa']))),
    },
    {
      id: '1.4', act: 1, role: 'po', title: 'Vérifier que le backlog est prêt', app: 'jira', where: 'pc', group: 'prep',
      how: ['Tu es le PO : pour chaque ticket, est-il « prêt » ? (une spec, des critères d’acceptation, une estimation)', 'Ouvre le ticket dans Jira si tu as un doute.'],
      ui: {
        type: 'classify', prompt: 'Définition de prêt : marque chaque ticket.', classes: ['Prêt', 'Pas prêt'],
        items: [
          { id: 'TS-71', label: 'TS-71 · Anomalie : commande bloquée avec un article à 0 € (cas reproduit, 3 pts)', answer: 0 },
          { id: 'TS-70', label: 'TS-70 · Remise étudiante (spec publiée, story et critères)', answer: 0 },
          { id: 'TS-62', label: 'TS-62 · Contrôle du code postal (spec publiée, 5 pts)', answer: 0 },
          { id: 'TS-64', label: 'TS-64 · Points de fidélité (spec publiée, 5 pts)', answer: 0 },
          { id: 'TS-72', label: 'TS-72 · Export comptable (critères validés, 3 pts)', answer: 0 },
          { id: 'TS-73', label: 'TS-73 · Bannière de rentrée (demande de l’agence, aucun critère d’acceptation)', answer: 1 },
          { id: 'TS-74', label: 'TS-74 · Remise enseignants (ni spec, ni estimation)', answer: 1 },
        ],
      },
    },
    {
      id: '1.5', act: 1, role: 'po', title: 'Placer l’anomalie TS-71 dans le backlog', app: 'jira', where: 'pc', group: 'prep',
      how: ['L’anomalie TS-71 est arrivée cette nuit, en bas du backlog. Mets-la à sa place.', 'Qu’est-ce qui coûte le plus au client en ce moment ?'],
      ui: {
        type: 'order', prompt: 'Backlog de Courrier Sud, du plus prioritaire au moins prioritaire :',
        items: (c) => backlog(c),
        score: (o) => (o[0] === 'TS-71' ? 1 : o[1] === 'TS-71' ? 0.5 : 0),
      },
    },
    seatInMeeting('2.1', 2, 'Rejoindre la salle du sprint planning'),
    {
      id: '2.2', act: 2, role: 'sm', title: 'Calculer la capacité de l’équipe', where: 'meeting', group: 'planning',
      how: ['Pars de la vélocité des derniers sprints, puis tiens compte des absences de la semaine.', 'Combien de points l’équipe peut-elle raisonnablement faire ?'],
      ui: {
        type: 'number', unit: 'points', prompt: 'Capacité de l’équipe pour le sprint 12 :',
        info: [
          'Vélocité des 3 derniers sprints : 21, 18 et 24 points.',
          'L’équipe qui réalise : Karim (Dev), Hélène (DBA), Julie (QA), soit 3 personnes × 5 jours = 15 jours-personne.',
          'Agenda : Karim en congé mercredi, Julie en formation jeudi.',
        ],
        score: (n) => (Math.abs(n - CAPACITY) <= 1 ? 1 : Math.abs(n - CAPACITY) <= 3 ? 0.5 : 0),
      },
    },
    {
      id: '2.3', act: 2, role: 'po', title: 'Proposer l’objectif du sprint', where: 'meeting', group: 'planning',
      how: ['Un objectif de sprint dit pourquoi le sprint compte pour le client, en une phrase.'],
      ui: {
        type: 'choice', speaker: 'Hugo (PO)', prompt: 'L’objectif du sprint 12 :',
        options: [
          { text: 'Les étudiants peuvent profiter de leur remise pour la rentrée, et plus aucune commande n’est bloquée.', score: 1 },
          { text: 'Faire TS-71, TS-70, TS-62 et TS-64.', score: 0.4 },
          { text: 'Terminer tout le backlog avant le 1er septembre.', score: 0 },
        ],
      },
    },
    {
      id: '2.4', act: 2, role: 'po', title: 'Sélectionner les tickets du sprint', where: 'meeting', group: 'planning',
      how: ['Prends les tickets dans l’ordre du backlog, jusqu’à la capacité annoncée par le SM.', 'Un ticket qui n’est pas prêt n’entre pas dans le sprint.'],
      ui: {
        type: 'select',
        prompt: (c) => `Capacité annoncée par le SM : ${(c.answer('2.2') as number | undefined) ?? '?'} points. Coche les tickets du sprint.`,
        items: (c) => ordered(c),
        score: (ids, c) => {
          const list = ordered(c)
          const total = pointsOf(c, ids)
          const ready = list.filter((i) => i.ready).map((i) => i.id)
          const prefix = ready.slice(0, ids.length)
          return (
            0.4 * part(ids.includes('TS-71'), ids.includes('TS-70')) +
            0.3 * (total <= CAPACITY + 1 ? 1 : 0) +
            0.15 * (list.every((i) => i.ready || !ids.includes(i.id)) ? 1 : 0) +
            0.15 * (ids.every((id) => prefix.includes(id)) ? 1 : 0)
          )
        },
        react: (t) =>
          t > 22 ? `Karim : « Ça fait ${t} points, on n’a jamais fait ça. »` : t > CAPACITY + 1 ? `Julie : « ${t} points, avec ma formation jeudi ? On va être très justes… »` : null,
      },
    },
    {
      id: '2.5', act: 2, role: 'sm', title: 'Démarrer le sprint', effect: 'm2:sprint',
      how: ['Le contenu est choisi : démarre le sprint dans Jira. Le kanban et l’écran mural suivront.'],
      ui: { type: 'confirm', prompt: (c) => `Sprint 12 : ${pointsOf(c, (c.answer('2.4') as string[]) ?? [])} points, ${((c.answer('2.4') as string[]) ?? []).join(', ')}.`, button: 'Démarrer le sprint 12' },
    },
    {
      id: '3.1', act: 3, role: 'sm', title: 'Animer le daily', group: 'daily',
      how: ['Tu es connecté au daily. Donne la parole à chacun (clic sur son nom) : tout le monde parle une fois.', 'Le daily dure 15 minutes : tiens le temps.', 'À la fin, garde au compte rendu ce qui sert à l’équipe.'],
      ui: {
        type: 'daily',
        members: [
          { role: 'dev', line: 'Hier : j’ai corrigé TS-71 en local. Aujourd’hui : je commence TS-70. Blocage : mon compte est verrouillé sur la base de dev depuis ce matin.' },
          { role: 'dba', line: 'Hier : requête de TS-71. Aujourd’hui : requête des cartes étudiantes. Blocage : aucun.' },
          { role: 'qa', line: 'Hier : recette de TS-71. Aujourd’hui : recette de TS-70. Blocage : si la carte expire le jour même de la commande, la remise s’applique ou pas ?' },
          { role: 'ba', line: 'Hier : spec de TS-62 relue. Aujourd’hui : prochain mail du client. Blocage : aucun.' },
          { role: 'po', line: 'Hier : backlog et planning. Aujourd’hui : je prépare la revue. Blocage : aucun.' },
        ],
        interrupt: {
          after: 'qa', speaker: 'Julie et Karim',
          text: 'Karim : « Pour moi c’est évident, la carte est valide jusqu’au bout de la journée. » Julie : « Pas sûr, il faudrait regarder la spec… » La discussion s’engage.',
          options: [
            { text: 'On règle ça maintenant, tous ensemble.', score: 0 },
            { text: 'Vous en parlez juste après le daily, avec Hugo (PO).', score: 1 },
          ],
        },
        report: [
          { text: 'Le compte de Karim est verrouillé sur la base de dev : il est bloqué.', good: true },
          { text: 'Question de Julie sur la date d’expiration de la carte : à traiter avec le PO.', good: true },
          { text: 'TS-71 corrigé, en recette.', good: true },
          { text: 'Hélène : requête des cartes étudiantes avec une jointure sur la table carte.', good: false },
          { text: 'Léa : aucun blocage.', good: false },
        ],
      },
    },
    {
      id: '4.1', act: 4, role: 'sm', title: 'Obstacle : ouvrir un ticket pour le compte de Karim', app: 'glpi', where: 'pc', group: 'obstacles', effect: 'm2:glpi',
      how: ['Karim est bloqué : c’est à toi de lever l’obstacle, pas de réparer toi-même.', 'Ouvre un ticket au bon groupe, avec une description utile.'],
      ui: {
        type: 'form', prompt: 'Nouveau ticket GLPI pour Karim Benali :',
        fields: [
          { label: 'Groupe', options: GLPI_GROUPS },
          {
            label: 'Description',
            options: [
              { text: 'Compte de Karim Benali verrouillé sur la base de dev depuis ce matin : il ne peut plus travailler sur TS-70.', score: 1 },
              { text: 'Karim a un problème.', score: 0.3 },
              { text: 'Merci de donner à toute l’équipe les droits administrateur pour éviter ça.', score: 0 },
            ],
          },
        ],
      },
    },
    {
      id: '4.2', act: 4, role: 'sm', title: 'Prévenir Karim',
      how: ['Le support a traité le ticket : préviens Karim.'],
      ui: {
        type: 'talk', speaker: 'Karim Benali (Dev)',
        lines: ['Yanis vient de débloquer mon compte, merci Inès !', 'Je reprends TS-70 tout de suite.'],
      },
    },
    {
      id: '4.3', act: 4, role: 'po', title: 'Obstacle : répondre à la question de Julie', group: 'obstacles', effect: 'm2:julie',
      how: ['Julie (QA) vient te voir avec sa question du daily.', 'Qui décide d’une règle de gestion ? Le PO n’invente pas les règles du client.'],
      ui: {
        type: 'choice', speaker: 'Julie Roux (QA)', prompt: '« Si la carte expire le jour même de la commande, la remise s’applique ou pas ? »',
        options: [
          { text: 'Je ne sais pas : je demande au client et je fais mettre la spec à jour.', score: 1 },
          { text: 'Oui, incluse, ça me paraît logique.', score: 0 },
          { text: 'Fais comme tu veux, Julie.', score: 0 },
        ],
      },
    },
    {
      id: '4.5', act: 5, role: 'sm', title: 'Le client écrit directement au Dev', app: 'outlook', where: 'pc', group: 'obstacles',
      how: ['Marc a écrit à Karim, avec toi en copie. Ouvre son mail dans Outlook et réponds.', 'Ton rôle : protéger le sprint, et orienter la demande vers la bonne personne.'],
      ui: {
        type: 'choice', mail: 'Remise enseignants vite fait', prompt: 'Ta réponse (à Karim et à Marc) :',
        options: [
          { text: 'Karim, reste sur le sprint. Monsieur Lefèvre, je transmets votre demande à Hugo, notre PO, qui décide de ce qui entre dans le produit.', score: 1 },
          { text: 'OK Karim, fais-le, c’est rapide.', score: 0 },
          { text: 'Monsieur, merci de ne plus écrire à l’équipe.', score: 0 },
        ],
      },
    },
    {
      id: '4.6', act: 5, role: 'po', title: 'Répondre au client sur la remise enseignants', app: 'outlook', where: 'pc', group: 'obstacles',
      how: ['Inès t’a transféré la demande de Marc : ouvre le mail dans Outlook et réponds au client.'],
      ui: {
        type: 'choice', mail: 'TR : Remise enseignants', prompt: 'Ta réponse à Marc Lefèvre :',
        options: [
          { text: 'Votre demande est dans le backlog ; nous la chiffrerons et la planifierons au prochain sprint planning, sans retarder la remise étudiante.', score: 1 },
          { text: 'C’est noté.', score: 0.4 },
          { text: 'On l’ajoute au sprint en cours.', score: 0 },
        ],
      },
    },
    {
      id: '5.1', act: 6, role: 'sm', title: 'Répondre à Claire sur l’avancement', group: 'suivi',
      how: ['Claire passe à l’îlot. Lis l’avancement (burndown, kanban) avant de répondre.', 'Mieux vaut un retard annoncé tôt qu’une mauvaise surprise.'],
      ui: {
        type: 'choice', speaker: 'Claire Martin',
        prompt: (c) =>
          `« Vous allez tenir l’objectif ? » — Burndown : il reste ${behind(c) ? 13 : 5} points à faire, et il reste 1 jour de sprint. Kanban : ${behind(c) ? 'TS-64 n’a pas commencé' : 'tous les tickets avancent'}.`,
        options: (c): Opt[] => [
          { text: 'Oui : il reste peu de points pour la dernière journée, on tient l’objectif.', score: behind(c) ? 0 : 1 },
          { text: 'Non : TS-64 ne sera pas fini. Je préviens Hugo (PO) maintenant pour revoir le périmètre.', score: behind(c) ? 1 : 0.3 },
          { text: 'Oui, pas d’inquiétude, tout va bien.', score: behind(c) ? 0 : 0.6 },
        ],
      },
    },
    seatInMeeting('5.2', 7, 'Rejoindre la salle de la rétrospective'),
    {
      id: '5.3', act: 7, role: 'sm', title: 'Regrouper les post-its de la rétro', where: 'meeting', group: 'suivi',
      how: ['L’équipe a collé ses post-its. Range chacun dans un thème pour voir ce qui revient.'],
      ui: {
        type: 'classify', prompt: 'Range chaque post-it dans un thème :',
        classes: ['Obstacles', 'Communication avec le client', 'Qualité des specs', 'Ce qui marche'],
        items: [
          { id: 'p1', label: '« Je suis resté bloqué une demi-journée. »', answer: 0 },
          { id: 'p2', label: '« Le client m’a écrit directement. »', answer: 1 },
          { id: 'p3', label: '« La question sur la date d’expiration aurait dû être vue avant. »', answer: 2 },
          { id: 'p4', label: '« Le daily était court. »', answer: 3 },
          { id: 'p5', label: '« Bonne ambiance. »', answer: 3 },
        ],
      },
    },
    {
      id: '5.4', act: 7, role: 'sm', title: 'Choisir une action d’amélioration', group: 'suivi', effect: 'm2:retro',
      how: ['Une bonne action est concrète, quelqu’un s’en charge, et on sait quand.'],
      ui: {
        type: 'choice', speaker: 'Inès (SM)', prompt: 'L’action retenue pour le sprint 13 (publiée dans Confluence) :',
        options: [
          { text: 'Avant chaque sprint planning, Julie et Léa relisent ensemble les specs des tickets prêts (Léa organise, dès lundi).', score: 1 },
          { text: 'Mieux communiquer.', score: 0.3 },
          { text: 'Interdire au client d’écrire à l’équipe.', score: 0 },
        ],
      },
    },
    { id: '5.5', act: 7, role: 'all', title: 'Bilan avec Claire', how: ['Claire fait le point sur la mission.'], ui: { type: 'bilan' } },
  ],
  bilan: (g) => [
    g.prep! >= 0.8 ? 'Le sprint était bien préparé : rituels dans l’agenda, backlog prêt, anomalie bien placée.' : 'La préparation a laissé des trous : un rituel mal calé, ou un backlog pas vraiment prêt.',
    g.planning! >= 0.8 ? 'Le planning s’est engagé sur ce que l’équipe peut faire, avec un vrai objectif.' : 'Le sprint planning ne colle pas tout à fait à la capacité de l’équipe ou à ce qui compte pour le client.',
    g.daily! >= 0.8 ? 'Le daily est resté court et utile.' : 'Le daily a débordé, ou son compte rendu a gardé du détail et perdu l’essentiel.',
    g.obstacles! >= 0.8 ? 'Les obstacles ont été levés par les bonnes personnes, et le sprint a été protégé.' : 'Certains obstacles n’ont pas été traités par la bonne personne, ou le sprint n’a pas été protégé.',
    g.suivi! >= 0.8 ? 'L’avancement a été annoncé honnêtement, et la rétro débouche sur une action concrète.' : 'Le suivi ou la rétro auraient pu être plus utiles à l’équipe.',
  ],
}
