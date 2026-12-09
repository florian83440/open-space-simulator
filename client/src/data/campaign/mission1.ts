import { LOTS } from '@/data/project/lots'
import { specFlaws, type MissionDef, type Opt } from '@/logic/campaign'
import { BRIEFING_TASKS, best, H, invites, part, seatInMeeting } from './common'

// Mission 1 — « Le premier client » (BA + PO, phase client). Réponses internes : jamais affichées.

const lot = LOTS.find((l) => l.id === 'etudiant')!

/** Réunion d'atelier planifiée par le PO (la meilleure si plusieurs). */
const atelierScore = (e: { day: number; start: number; duration: number; room: string; attendees: readonly string[] }) =>
  part(e.day === 1 && e.start >= H(9) && e.start + e.duration <= H(12), invites(e as never, ['ba']), e.room !== 'Visio')

const FLAWS: { id: string; text: string }[] = [
  { id: 'manquante', text: 'Il manque une règle donnée par le client.' },
  { id: 'vague', text: 'Une règle est vague ou mal formulée : on ne pourrait pas la tester.' },
  { id: 'exemple', text: 'Un exemple chiffré est faux.' },
  { id: 'hors', text: 'Une phrase qui n’est pas une règle a été écrite comme règle (contexte ou hors périmètre).' },
  { id: 'rien', text: 'Rien à signaler : la spec est prête.' },
]

export const MISSION1: MissionDef = {
  id: 'm1', n: 1, title: 'Le premier client', phase: 'Phase client',
  summary: 'Le BA et le PO transforment une demande floue du client en spec testable, puis en story prête dans le sprint.',
  roles: ['ba', 'po'],
  lotStart: 'besoin',
  briefing: {
    accueil: [
      'Bonjour et bienvenue chez TechCorp ! Je suis Claire Martin, directrice des projets. Aujourd’hui, vous découvrez la phase client : le travail du Business Analyst et du Product Owner.',
      'Notre client TechShop vient de nous écrire : il veut une remise pour les étudiants. Sa demande est floue, comme souvent. Votre mission : en faire une spec claire et une story prête dans le sprint.',
    ],
    projet: [
      'Regarde le tableau : chaque lot part d’un besoin du client. Le BA écrit la spec, le PO en fait une story. Ensuite seulement, le Dev code et la QA teste.',
      'Le BA, Léa, écoute le client et écrit des règles testables, chiffrées. Le PO, Hugo, découpe, priorise, et ne promet pas tout au client.',
      'Avant d’écrire, on pose des questions : vous aurez un atelier avec Marc Lefèvre, le client. Et BA et PO se relisent l’un l’autre.',
      'Seul, tu joueras les deux rôles : le guide te dira quand passer de l’un à l’autre. Le guide dit où aller et comment faire, jamais la réponse.',
    ],
  },
  acts: [
    { n: 0, title: 'Briefing', at: () => ({ day: 0, minute: H(9) }) },
    { n: 1, title: 'Le besoin arrive', at: () => ({ day: 0, minute: H(9, 15) }) },
    {
      n: 2, title: 'L’atelier client',
      at: (c) => {
        const e = [...c.events].filter((x) => x.attendees.includes('ba')).sort((a, b) => atelierScore(b) - atelierScore(a))[0]
        return e ? { day: e.day, minute: e.start - 5 } : { day: 1, minute: H(9, 25) }
      },
    },
    { n: 3, title: 'La spec', at: () => ({ day: 1, minute: H(14) }) },
    { n: 4, title: 'La story', at: () => ({ day: 2, minute: H(9) }) },
    { n: 5, title: 'Retour au client', at: () => ({ day: 2, minute: H(14) }), effect: 'm1:relance' },
  ],
  groups: [
    { id: 'client', label: 'Relation client', points: 10 },
    { id: 'atelier', label: 'Atelier', points: 20 },
    { id: 'spec', label: 'Spec', points: 35 },
    { id: 'relecture', label: 'Relecture croisée', points: 10 },
    { id: 'story', label: 'Story et backlog', points: 25 },
  ],
  tasks: [
    ...BRIEFING_TASKS,
    {
      id: '1.1', act: 1, role: 'ba', title: 'Lire le mail du client', app: 'outlook',
      how: ['Ouvre Outlook (icône du bureau) : le mail de Marc Lefèvre est dans la boîte de réception.', 'Lis-le en entier : qu’est-ce qui est clair ? qu’est-ce qui est flou ?'],
      check: (c) => c.mailRead('ba', `[${lot.key}]`),
    },
    {
      id: '1.2', act: 1, role: 'ba', title: 'Accuser réception au client', app: 'outlook', where: 'pc', group: 'client',
      how: ['Dans Outlook, sous le mail de Marc, choisis la réponse à lui envoyer.', 'Une seule réponse possible : que peut-on promettre à ce stade ?'],
      ui: {
        type: 'choice', mail: `[${lot.key}]`, prompt: 'Que réponds-tu à Marc Lefèvre ?',
        options: [
          { text: 'Bonjour M. Lefèvre, merci pour votre demande. Nous vous proposons un atelier pour préciser les règles (justificatif, plafond) avant de chiffrer. Hugo vous envoie une invitation.', score: 1 },
          { text: 'Bien reçu, c’est noté, on s’en occupe.', score: 0.4 },
          { text: 'Parfait, ce sera en ligne pour le 1er septembre, enseignants compris.', score: 0 },
        ],
      },
    },
    {
      id: '1.3', act: 1, role: 'po', title: 'Lire le même mail', app: 'outlook',
      how: ['Tu es maintenant le PO : ouvre Outlook et lis le mail de Marc Lefèvre.'],
      check: (c) => c.mailRead('po', `[${lot.key}]`),
    },
    {
      id: '1.4', act: 1, role: 'po', title: 'Planifier l’atelier de cadrage', app: 'outlook', group: 'atelier',
      how: [
        'Outlook › Calendrier › « Nouvelle réunion », type « Atelier de cadrage ».',
        'Le client a besoin d’une réponse vite : propose un créneau mardi matin.',
        'Invite le BA ; Marc sera en visio sur l’écran d’une salle de réunion : réserve une vraie salle (libre).',
      ],
      check: (c) => c.events.some((e) => e.attendees.includes('ba')),
      quality: (c) => best(c.events.filter((e) => e.attendees.includes('ba')), atelierScore),
    },
    seatInMeeting('2.1', 2, 'Rejoindre la salle de réunion et t’asseoir'),
    {
      id: '2.2', act: 2, role: 'ba', title: 'Poser tes questions au client (BA)', where: 'meeting', group: 'atelier',
      how: ['Marc est en visio. Tu as 3 questions : celles qui t’aideront à écrire des règles précises et testables.', 'Note bien ses réponses : elles iront au compte rendu.'],
      ui: {
        type: 'questions', speaker: 'Marc Lefèvre', pick: 3, prompt: 'Choisis tes 3 questions, une par une.',
        options: [
          { text: 'Comment vérifie-t-on qu’un client est étudiant ?', score: 1, reply: 'Il enregistre sa carte étudiante dans son compte, avec une date de fin de validité. La remise ne vaut que si la carte est valide le jour de la commande.' },
          { text: 'Qu’entendez-vous par « remises énormes » ? Il y a un maximum ?', score: 1, reply: 'Oui : jamais plus de 30 € de remise HT par commande.' },
          { text: 'Un étudiant peut-il utiliser aussi le code PROMO10 ?', score: 1, reply: 'Non, pas les deux. On lui donne la meilleure des deux.' },
          { text: 'De quelle couleur voulez-vous la bannière ?', score: -0.5, reply: 'Voyez avec notre agence.' },
          { text: 'Vous voulez aussi la remise enseignants ?', score: 0.3, reply: 'Plus tard, oui. Ce n’est pas urgent.' },
          { text: 'Le site sera-t-il plus rapide après ?', score: -0.5, reply: '… Je ne vois pas le rapport.' },
        ],
      },
    },
    {
      id: '2.3', act: 2, role: 'po', title: 'Poser tes questions au client (PO)', where: 'meeting', group: 'atelier',
      how: ['À toi, le PO : 2 questions pour savoir quoi faire en premier et pourquoi.'],
      ui: {
        type: 'questions', speaker: 'Marc Lefèvre', pick: 2, prompt: 'Choisis tes 2 questions, une par une.',
        options: [
          { text: 'Qu’est-ce qui compte le plus pour vous : la date ou toutes les options ?', score: 1, reply: 'La date. La remise de base pour la rentrée, le reste peut attendre.' },
          { text: 'Comment saurez-vous que l’offre marche ?', score: 1, reply: 'Si le nombre de commandes étudiantes augmente en septembre.' },
          { text: 'Le 1er septembre, c’est la mise en ligne ou le début de la campagne ?', score: 0.5, reply: 'La campagne démarre le 1er : il faut que ce soit en ligne avant.' },
          { text: 'On peut ajouter un chat en direct sur le site ?', score: -0.5, reply: 'Ce n’est pas le sujet.' },
          { text: 'Combien coûte la remise pour vous ?', score: 0, reply: 'C’est notre décision commerciale.' },
        ],
      },
    },
    {
      id: '2.4', act: 2, role: 'ba', title: 'Publier le compte rendu de l’atelier', effect: 'm1:cr',
      how: ['Le compte rendu s’est rempli avec les réponses de Marc : publie-le dans Confluence pour toute l’équipe.'],
      ui: { type: 'confirm', prompt: 'Le compte rendu reprend les questions posées et les réponses de Marc. Il sera publié dans Confluence › Comptes rendus.', button: 'Publier le compte rendu' },
    },
    {
      id: '3.1', act: 3, role: 'ba', title: 'Écrire et publier la spec', app: 'work', group: 'spec',
      how: [
        'Mon poste › Mon travail : le mail du client y est recopié. Garde le compte rendu de l’atelier ouvert (Confluence).',
        'Classe chaque phrase : règle, contexte ou hors périmètre.',
        'Pour chaque règle, choisis la formulation testable : c’est l’atelier qui te dit laquelle est juste.',
        'Chiffre les exemples (montant TTC attendu, à la main), puis publie la spec.',
      ],
      check: (c) => !!c.spec(lot.id),
      quality: (c) => c.spec(lot.id)?.score ?? 0,
    },
    {
      id: '3.5', act: 3, role: 'po', title: 'Relire la spec du BA', app: 'confluence', where: 'pc', group: 'relecture',
      how: ['Confluence › Spécifications › « SPEC — Remise étudiante ». Relis-la avec le compte rendu de l’atelier.', 'Signale au BA le point qui pose problème, ou dis que rien ne manque.'],
      ui: {
        type: 'choice', speaker: 'Hugo (PO) → Léa (BA)', prompt: 'Ton retour au BA sur la spec :',
        options: (c): Opt[] => {
          const spec = c.spec(lot.id)
          const flaws = spec ? specFlaws(lot, spec) : []
          return FLAWS.map((f) => ({ text: f.text, score: f.id === 'rien' ? (flaws.length ? 0 : 1) : flaws.includes(f.id as never) ? 1 : 0 }))
        },
      },
    },
    {
      id: '4.0', act: 4, role: 'po', title: 'Demander l’avis de Karim (Dev) sur la complexité',
      how: ['Karim, le Dev de l’équipe, passe à ton poste.'],
      ui: {
        type: 'talk', speaker: 'Karim Benali (Dev)',
        lines: [
          'Salut Hugo, j’ai lu la spec de la remise étudiante.',
          'La remise de 15 %, c’est simple. Mais la carte valide, le plafond et le non-cumul avec PROMO10, c’est trois cas de plus à coder et à tester.',
          'À toi de voir pour l’estimation, mais ce n’est pas une petite story.',
        ],
      },
    },
    {
      id: '4.1', act: 4, role: 'po', title: 'Écrire la story et l’envoyer au sprint', app: 'work', group: 'story',
      how: [
        'Mon poste › Mon travail : compose la story (rôle, action, bénéfice).',
        'Coche les critères d’acceptation : les règles de la spec, pas les demandes hors périmètre.',
        'Estime avec ce que t’a dit Karim, puis envoie la story au sprint.',
      ],
      check: (c) => !!c.story(lot.id),
      quality: (c) => c.story(lot.id)?.score ?? 0,
    },
    {
      id: '4.2', act: 4, role: 'po', title: 'Prioriser le backlog', app: 'jira', where: 'pc', group: 'story',
      how: ['Range les tickets du backlog du plus important au moins important.', 'Souviens-toi de ce qui compte le plus pour le client.'],
      ui: {
        type: 'order', prompt: 'Backlog de Courrier Sud : glisse les tickets (ou utilise ↑ ↓) du plus prioritaire au moins prioritaire.',
        items: [
          { id: 'TS-64', label: 'TS-64 · Points de fidélité' },
          { id: 'TS-74', label: 'TS-74 · Remise enseignants' },
          { id: 'TS-62', label: 'TS-62 · Contrôle du code postal' },
          { id: 'TS-73', label: 'TS-73 · Bannière de rentrée' },
          { id: 'TS-70', label: 'TS-70 · Remise étudiante' },
          { id: 'TS-72', label: 'TS-72 · Export des commandes pour la comptabilité' },
        ],
        score: (o) => 0.7 * (o.indexOf('TS-70') < 2 ? 1 : o.indexOf('TS-70') < 3 ? 0.5 : 0) + 0.3 * (o.indexOf('TS-74') >= 4 ? 1 : 0),
      },
    },
    {
      id: '5.1', act: 5, role: 'po', title: 'Confirmer au client ce qui sera fait', app: 'outlook', where: 'pc', group: 'client',
      how: ['Marc vient de te relancer : ouvre son mail dans Outlook et choisis ta réponse.', 'Reformule le périmètre : ce qui est prévu, et ce qui ne l’est pas.'],
      ui: {
        type: 'choice', mail: 'Remise étudiante : où en est-on', prompt: 'Que confirmes-tu à Marc Lefèvre ?',
        options: [
          { text: 'La remise étudiante (15 %, carte valide, plafond 30 €, non cumulable avec PROMO10) est planifiée dans le sprint en cours pour une mise en ligne avant le 1er septembre. La remise enseignants est notée pour plus tard.', score: 1 },
          { text: 'C’est dans le sprint, on vous tient au courant.', score: 0.4 },
          { text: 'Tout sera prêt pour le 1er septembre, enseignants compris.', score: 0 },
        ],
      },
    },
    { id: '5.2', act: 5, role: 'all', title: 'Bilan avec Claire', how: ['Claire fait le point sur la mission.'], ui: { type: 'bilan' } },
  ],
  bilan: (g) => [
    g.client! >= 0.8 ? 'Le client s’est senti écouté, sans promesse qu’on ne pourra pas tenir.' : 'Le client a eu l’impression qu’on lui promettait des choses, ou qu’on ne lui répondait pas vraiment.',
    g.atelier! >= 0.8 ? 'L’atelier a été efficace : les bonnes questions, au bon moment, dans une vraie salle.' : 'L’atelier aurait pu rapporter plus : certaines questions n’aidaient pas à écrire la spec, ou l’organisation a laissé à désirer.',
    g.spec! >= 0.85 ? 'La spec est claire et testable : l’équipe va pouvoir construire dessus.' : 'La spec a des faiblesses : ce que le BA écrit, c’est ce que l’équipe construit. Elles réapparaîtront plus tard.',
    g.relecture! >= 1 ? 'La spec a été relue avant le sprint : bravo, c’est comme ça qu’on rattrape une erreur à temps.' : 'La relecture croisée n’a pas vu ce qui clochait dans la spec.',
    g.story! >= 0.8 ? 'La story est bien construite et priorisée selon ce qui compte pour le client.' : 'La story ou la priorité du backlog ne reflète pas tout à fait ce que le client a demandé.',
  ],
}
