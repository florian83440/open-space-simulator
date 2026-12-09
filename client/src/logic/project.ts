// Projet du lobby (logique pure, portable serveur) : un projet = des lots qui traversent la chaîne
// Client → BA (spec) → PO (story prête) → Dev (code PHP) → QA (recette) → DevOps (production).
// Chaque rôle est le seul à faire avancer son étape. Les retours sont des SCORES : on ne montre
// jamais la bonne réponse. Les points de l'équipe viennent de l'avancement réel du projet.

import type { RoleId } from '@/data/roles'
import type { TeamId } from '@/data/teams'
import { phpCall, phpLiteral, type Files, type PhpCase } from '@/php/harness'
import { stableShuffle } from './random'
import type { SqlNeed } from './sql'

// ── Définition d'un lot (données) ──────────────────────────────────────────────────────────

export type SentenceKind = 'regle' | 'contexte' | 'hors'
export type ParamType = 'float' | 'int' | 'string' | 'bool' | 'lignes'
export type Quality = 'ok' | 'vague' | 'faux'

export interface Sentence {
  text: string
  kind: SentenceKind
  /** Règle de gestion exprimée par la phrase (si kind = 'regle'). */
  rule?: string
}

export interface RuleDef {
  id: string
  /** Formulations proposées au BA : une précise et testable, une vague, une fausse. */
  choices: { text: string; q: Quality }[]
  /** Exemple chiffré que le BA doit calculer (critère d'acceptation de la spec). */
  exemple: { args: unknown[]; label: string; attendu: unknown }
}

export interface Param {
  name: string
  type: ParamType
  label: string
}

export interface LotDef {
  id: string
  /** Clé du ticket Jira. */
  key: string
  titre: string
  epic: string
  /** Valeur pour le client : points par minute quand le lot tourne en production. */
  valeur: number
  /** Complexité réelle (estimation attendue du PO, en points). */
  complexite: number
  /** Équipe qui réalise le lot (le pôle transverse sert les deux). */
  team: TeamId
  /** Lots dont le code est réutilisé (éventuellement d'une autre équipe). */
  depends: string[]
  /** Déjà spécifié et prêt au début de la partie (travail des collègues avant ton arrivée). */
  preDone?: boolean
  /**
   * Étape atteinte au début de la partie, faite par les collègues avant l'arrivée des joueurs : chaque rôle a
   * ainsi du travail dès la première minute ('spec' : spec publiée ; 'pret' : story au sprint et squelette).
   */
  startAt?: 'spec' | 'pret'
  /**
   * Évolution demandée par le client sur un lot déjà livré (id du lot d'origine) : même fonction, même
   * fichier, nouvelles règles. Elle n'arrive qu'une fois ce lot en production ; le Dev modifie le code existant.
   */
  evolves?: string
  /** Lot du mode Campagne (docs/campagne.md) : absent du jeu libre, seul lot en jeu pendant une mission. */
  campaign?: boolean
  /** false : pas de squelette commité à l'entrée dans le sprint, le Dev crée lui-même le fichier. */
  scaffold?: boolean
  mail: { subject: string; sentences: Sentence[] }
  rules: RuleDef[]
  /** Pièces de la user story ; la première de chaque liste est la bonne. */
  story: { roles: string[]; actions: string[]; benefices: string[] }
  code: { file: string; fn: string; returns: 'float' | 'int' | 'bool' | 'string'; params: Param[]; doc: string }
  reference: string
  mutants: string[]
  acceptance: { args: unknown[]; expected: unknown }[]
  /** Requête de données confiée au DBA de l'équipe (lue par le lot en production). */
  sql?: SqlNeed
}

// ── État d'un lot (partagé par l'équipe ; tenu par le serveur en V4) ───────────────────────

/**
 * attente  : pas encore demandé par le client
 * besoin   : mail client reçu, le BA doit écrire la spec
 * spec     : spec publiée, le PO doit préparer la story (la QA peut écrire ses tests)
 * pret     : story dans le sprint, le Dev code, la QA teste
 * valide   : recette validée par la QA sur une version du code
 * livre    : en production et conforme au besoin du client
 * incident : en production mais non conforme (le client se plaint)
 */
export type Stage = 'attente' | 'besoin' | 'spec' | 'pret' | 'valide' | 'livre' | 'incident'

export const STAGES: readonly { id: Stage; label: string; role: RoleId | null }[] = [
  { id: 'attente', label: 'À venir', role: null },
  { id: 'besoin', label: 'Besoin client', role: 'ba' },
  { id: 'spec', label: 'Spec publiée', role: 'po' },
  { id: 'pret', label: 'En développement', role: 'dev' },
  { id: 'valide', label: 'Recette validée', role: 'devops' },
  { id: 'livre', label: 'En production', role: null },
  { id: 'incident', label: 'Anomalie en prod', role: 'dev' },
]

export const stageInfo = (s: Stage) => STAGES.find((x) => x.id === s)!

/** Spec telle que publiée par le BA (ce que lisent le PO, le Dev et la QA). */
export interface SpecDraft {
  /** Classement de chaque phrase du mail (même ordre que `mail.sentences`). */
  classes: (SentenceKind | null)[]
  /** Pour chaque phrase classée « règle » : formulation retenue (`ruleId:index`, ou 'brut'). */
  formulations: Record<number, string>
  /** Valeur calculée par le BA pour chaque exemple (même ordre que `rules`). */
  exemples: string[]
}

export interface PublishedSpec {
  contexte: string[]
  regles: { text: string; /** règle réelle couverte (interne) */ rule: string | null }[]
  hors: string[]
  exemples: { label: string; valeur: string }[]
  score: number
}

export interface StoryDraft {
  role: string | null
  action: string | null
  benefice: string | null
  /** Indices des critères cochés (dans `criteriaOptions`). */
  criteres: number[]
  estimation: number | null
}

export interface PublishedStory {
  text: string
  criteres: string[]
  estimation: number
  score: number
}

/** Cas de recette saisi par la QA : valeurs brutes par paramètre + résultat attendu. */
export interface QaCase {
  id: string
  args: string[]
  expected: string
}

// ── Contrat technique et fichiers ─────────────────────────────────────────────────────────

const PHP_TYPE: Record<ParamType, string> = { float: 'float', int: 'int', string: 'string', bool: 'bool', lignes: 'array' }

export function signature(lot: LotDef): string {
  const params = lot.code.params.map((p) => `${PHP_TYPE[p.type]} $${p.name}`).join(', ')
  return `function ${lot.code.fn}(${params}): ${lot.code.returns}`
}

/** Squelette créé quand la story arrive dans le sprint. */
export function stubSource(lot: LotDef): string {
  const doc = lot.code.params
    .map((p) => ` * @param ${PHP_TYPE[p.type]} $${p.name} ${p.label}${p.type === 'lignes' ? " — liste de ['prix' => prix HT, 'qte' => quantité]" : ''}`)
    .join('\n')
  return `<?php
// ${lot.key} — ${lot.titre}. Règles : voir la spec dans Confluence.

/**
 * ${lot.code.doc}
 *
${doc}
 */
${signature(lot)}
{
    throw new LogicException('À implémenter (${lot.key})');
}
`
}

/** Base du nom de fichier (`src/Livraison.php` → `Livraison`). */
export const fileBase = (lot: LotDef) => lot.code.file.replace(/^src\//, '').replace(/\.php$/, '')
export const testFile = (lot: LotDef) => `tests/${fileBase(lot)}Test.php`

/**
 * Code complet de référence : un fichier par lot, dans la version d'origine des lots. Pour noter le lot
 * `current`, son fichier prend sa propre référence (celle de l'évolution, s'il en est une).
 */
export function referenceFiles(lots: readonly LotDef[], current?: LotDef): Files {
  const files: Files = Object.fromEntries(lots.filter((l) => !l.evolves).map((l) => [l.code.file, `<?php\n${l.reference}\n`]))
  if (current) files[current.code.file] = `<?php\n${current.reference}\n`
  return files
}

/** Référence où le lot `lot` est remplacé par un mutant. */
export function mutantFiles(lots: readonly LotDef[], lot: LotDef, mutant: string): Files {
  return { ...referenceFiles(lots, lot), [lot.code.file]: `<?php\n${mutant}\n` }
}

/** Le code source définit-il la fonction `fn` ? */
export function definesFn(src: string, fn: string): boolean {
  return new RegExp(`\\bfunction\\s+${fn}\\s*\\(`, 'i').test(src)
}

/**
 * Fichier où se trouve la fonction du lot : celui du contrat s'il la définit, sinon le premier fichier de
 * src/ qui la définit (le Dev a pu ranger son code ailleurs). null si elle n'existe nulle part.
 */
export function lotFile(lot: LotDef, files: Files): string | null {
  const own = files[lot.code.file]
  if (own !== undefined && definesFn(own, lot.code.fn)) return lot.code.file
  return Object.keys(files).sort().find((f) => f.startsWith('src/') && f.endsWith('.php') && definesFn(files[f]!, lot.code.fn)) ?? null
}

/** Source du fichier qui définit la fonction du lot, ou chaîne vide. */
export function lotSource(lot: LotDef, files: Files): string {
  const f = lotFile(lot, files)
  return f ? files[f]! : ''
}

export function acceptanceCases(lot: LotDef): PhpCase[] {
  return lot.acceptance.map((a, i) => ({ id: `${lot.key}-A${i + 1}`, expr: phpCall(lot.code.fn, a.args), expected: a.expected }))
}

/**
 * Le Dev a-t-il écrit le code du lot ? La fonction existe et ce n'est plus le squelette ; pour une évolution,
 * le fichier a en plus changé depuis l'entrée de l'évolution dans le sprint (`baseline`).
 */
export function implemented(lot: LotDef, files: Files, baseline?: string): boolean {
  const src = lotSource(lot, files)
  if (!src || src === stubSource(lot)) return false
  return !lot.evolves || baseline === undefined || src !== baseline
}

// ── Saisie des valeurs (QA, exemples du BA) ─────────────────────────────────────────────────

export type Parsed = { ok: true; value: unknown } | { ok: false; error: string }

const num = (s: string) => Number(s.trim().replace(',', '.'))

/** Interprète une saisie selon le type attendu. Lignes : « 10x2; 4.5x1 » (prix HT × quantité). */
export function parseValue(type: ParamType, raw: string): Parsed {
  const s = raw.trim()
  switch (type) {
    case 'float':
    case 'int': {
      if (s === '' || Number.isNaN(num(s))) return { ok: false, error: 'nombre attendu' }
      const v = num(s)
      if (type === 'int' && !Number.isInteger(v)) return { ok: false, error: 'nombre entier attendu' }
      return { ok: true, value: v }
    }
    case 'bool':
      if (/^(true|vrai|oui)$/i.test(s)) return { ok: true, value: true }
      if (/^(false|faux|non)$/i.test(s)) return { ok: true, value: false }
      return { ok: false, error: 'oui / non attendu' }
    case 'string':
      return { ok: true, value: raw }
    case 'lignes': {
      if (s === '') return { ok: true, value: [] }
      const lignes = []
      for (const part of s.split(/[;\n]/).map((p) => p.trim()).filter(Boolean)) {
        const m = /^(-?[\d.,]+)\s*[x×*]\s*(-?\d+)$/i.exec(part)
        if (!m) return { ok: false, error: `ligne « ${part} » : format prix x quantité attendu` }
        lignes.push({ prix: num(m[1]!), qte: Number(m[2]) })
      }
      return { ok: true, value: lignes }
    }
  }
}

/** Affichage d'une valeur saisie (pour la spec, les fichiers de test, les anomalies). */
export function formatValue(type: ParamType, v: unknown): string {
  if (type === 'lignes') return (v as { prix: number; qte: number }[]).map((l) => `${l.prix}x${l.qte}`).join('; ') || '(panier vide)'
  if (type === 'bool') return v ? 'oui' : 'non'
  if (type === 'string') return `« ${String(v)} »`
  return String(v)
}

export const returnType = (lot: LotDef): ParamType => lot.code.returns

/** Égalité tolérante (arrondis) utilisée pour les exemples du BA. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.005
  return a === b
}

/** Cas de la QA traduit en cas PHP ; null si une saisie est invalide. */
export function qaCaseToPhp(lot: LotDef, c: QaCase): PhpCase | null {
  const args: unknown[] = []
  for (const [i, p] of lot.code.params.entries()) {
    const r = parseValue(p.type, c.args[i] ?? '')
    if (!r.ok) return null
    args.push(r.value)
  }
  const exp = parseValue(lot.code.returns, c.expected)
  if (!exp.ok) return null
  return { id: c.id, expr: phpCall(lot.code.fn, args), expected: exp.value }
}

/** Fichier de tests PHPUnit généré depuis le tableau de la QA (versionné dans le dépôt). */
export function testFileSource(lot: LotDef, cases: readonly QaCase[], author: string): string {
  const methods = cases
    .map((c, i) => {
      const php = qaCaseToPhp(lot, c)
      if (!php) return null
      return `    public function test_cas_${i + 1}(): void
    {
        $this->assertEquals(${phpLiteral(php.expected)}, ${php.expr});
    }`
    })
    .filter(Boolean)
    .join('\n\n')
  return `<?php
// Recette ${lot.key} — ${lot.titre}. Rédigée par ${author} (QA) dans l'appli Tests.
// Fichier généré : modifier les cas dans l'appli Tests, pas ici.

use PHPUnit\\Framework\\TestCase;

final class ${fileBase(lot)}Test extends TestCase
{
${methods}
}
`
}

// ── BA : rédaction de la spec ───────────────────────────────────────────────────────────────

export const SENTENCE_KINDS: { id: SentenceKind; label: string }[] = [
  { id: 'regle', label: 'Règle de gestion' },
  { id: 'contexte', label: 'Contexte' },
  { id: 'hors', label: 'Hors périmètre' },
]

/** Toutes les formulations du lot, mélangées de façon stable (le BA doit les rapprocher des phrases). */
export function formulationOptions(lot: LotDef): { value: string; text: string }[] {
  const all = lot.rules.flatMap((r) => r.choices.map((c, i) => ({ value: `${r.id}:${i}`, text: c.text })))
  return stableShuffle(all, `${lot.id}:formulations`)
}

export const RAW_FORMULATION = 'brut'

export function emptySpec(lot: LotDef): SpecDraft {
  return { classes: lot.mail.sentences.map(() => null), formulations: {}, exemples: lot.rules.map(() => '') }
}

export function specComplete(lot: LotDef, d: SpecDraft): boolean {
  const ret = lot.code.returns
  return (
    d.classes.every((c) => c !== null) &&
    d.classes.every((c, i) => c !== 'regle' || !!d.formulations[i]) &&
    d.exemples.every((e) => parseValue(ret, e).ok && e.trim() !== '')
  )
}

const Q_SCORE: Record<Quality, number> = { ok: 1, vague: 0.4, faux: 0 }

function formulationText(lot: LotDef, sentence: Sentence, value: string): { text: string; rule: string | null; q: number } {
  if (value === RAW_FORMULATION) return { text: sentence.text, rule: sentence.rule ?? null, q: sentence.rule ? 0.5 : 0 }
  const [ruleId, idx] = value.split(':')
  const choice = lot.rules.find((r) => r.id === ruleId)?.choices[Number(idx)]
  if (!choice) return { text: sentence.text, rule: null, q: 0 }
  // Une formulation d'une autre règle ne couvre pas la règle de la phrase.
  return { text: choice.text, rule: ruleId!, q: ruleId === sentence.rule ? Q_SCORE[choice.q] : 0 }
}

/** Spec publiée + score (classement 30 %, formulations 40 %, exemples chiffrés 30 %). */
export function buildSpec(lot: LotDef, d: SpecDraft): PublishedSpec {
  const s = lot.mail.sentences
  const classif = s.filter((x, i) => d.classes[i] === x.kind).length / s.length
  const regles: PublishedSpec['regles'] = []
  const ruleScore: Record<string, number> = {}
  s.forEach((x, i) => {
    if (d.classes[i] !== 'regle') return
    const f = formulationText(lot, x, d.formulations[i] ?? RAW_FORMULATION)
    regles.push({ text: f.text, rule: x.rule ? f.rule : null })
    if (x.rule) ruleScore[x.rule] = Math.max(ruleScore[x.rule] ?? 0, f.q)
  })
  const formul = lot.rules.reduce((a, r) => a + (ruleScore[r.id] ?? 0), 0) / lot.rules.length
  const ret = lot.code.returns
  const exemples = lot.rules.map((r, i) => {
    const p = parseValue(ret, d.exemples[i] ?? '')
    return { label: r.exemple.label, valeur: p.ok ? formatValue(ret, p.value) : '?', ok: p.ok && sameValue(p.value, r.exemple.attendu) }
  })
  const ex = exemples.filter((e) => e.ok).length / exemples.length
  return {
    contexte: s.filter((_, i) => d.classes[i] === 'contexte').map((x) => x.text),
    hors: s.filter((_, i) => d.classes[i] === 'hors').map((x) => x.text),
    regles,
    exemples: exemples.map(({ label, valeur }) => ({ label, valeur })),
    score: round2(0.3 * classif + 0.4 * formul + 0.3 * ex),
  }
}

/** Spec parfaite (lots déjà faits avant l'arrivée des joueurs). */
export function perfectSpecDraft(lot: LotDef): SpecDraft {
  const formulations: Record<number, string> = {}
  lot.mail.sentences.forEach((x, i) => {
    if (x.rule) formulations[i] = `${x.rule}:${lot.rules.find((r) => r.id === x.rule)!.choices.findIndex((c) => c.q === 'ok')}`
  })
  return {
    classes: lot.mail.sentences.map((x) => x.kind),
    formulations,
    exemples: lot.rules.map((r) => (typeof r.exemple.attendu === 'boolean' ? (r.exemple.attendu ? 'oui' : 'non') : String(r.exemple.attendu))),
  }
}

const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Page Confluence de la spec. */
export function specHtml(lot: LotDef, spec: PublishedSpec, author: string): string {
  const li = (xs: string[]) => (xs.length ? `<ul>${xs.map((x) => `<li>${escHtml(x)}</li>`).join('')}</ul>` : '<p>—</p>')
  return `<p><em>Lot ${lot.key} · épopée ${escHtml(lot.epic)} · rédigée par ${escHtml(author)} (BA)</em></p>
<h2>Contexte</h2>${li(spec.contexte)}
<h2>Règles de gestion</h2>${spec.regles.length ? `<ol>${spec.regles.map((r) => `<li>${escHtml(r.text)}</li>`).join('')}</ol>` : '<p>—</p>'}
<h2>Critères d'acceptation (exemples)</h2><ul>${spec.exemples
    .map((e) => `<li>Étant donné ${escHtml(e.label.charAt(0).toLowerCase() + e.label.slice(1))}, alors le résultat attendu est <strong>${escHtml(e.valeur)}</strong>.</li>`)
    .join('')}</ul>
<h2>Hors périmètre</h2>${li(spec.hors)}`
}

// ── PO : story prête ────────────────────────────────────────────────────────────────────────

export const ESTIMATIONS = [1, 2, 3, 5, 8] as const

/** Pièces mélangées de la story. */
export function storyPieces(lot: LotDef) {
  return {
    roles: stableShuffle(lot.story.roles, `${lot.id}:roles`),
    actions: stableShuffle(lot.story.actions, `${lot.id}:actions`),
    benefices: stableShuffle(lot.story.benefices, `${lot.id}:benefices`),
  }
}

/** Critères proposés au PO : les règles de la spec + les demandes hors périmètre du mail. */
export function criteriaOptions(lot: LotDef, spec: PublishedSpec): { text: string; good: boolean }[] {
  const fromSpec = spec.regles.map((r) => ({ text: r.text, good: r.rule !== null }))
  const hors = lot.mail.sentences.filter((s) => s.kind === 'hors').map((s) => ({ text: s.text, good: false }))
  return stableShuffle([...fromSpec, ...hors], `${lot.id}:criteres`)
}

export function emptyStory(): StoryDraft {
  return { role: null, action: null, benefice: null, criteres: [], estimation: null }
}

export const storyComplete = (d: StoryDraft) => !!d.role && !!d.action && !!d.benefice && d.criteres.length > 0 && d.estimation !== null

/** Story publiée + score (story 40 %, critères 40 %, estimation 20 %). */
export function buildStory(lot: LotDef, spec: PublishedSpec, d: StoryDraft): PublishedStory {
  const story = [d.role === lot.story.roles[0], d.action === lot.story.actions[0], d.benefice === lot.story.benefices[0]].filter(Boolean).length / 3
  const opts = criteriaOptions(lot, spec)
  const crit = opts.filter((o, i) => o.good === d.criteres.includes(i)).length / opts.length
  const steps = ESTIMATIONS.indexOf(lot.complexite as (typeof ESTIMATIONS)[number])
  const dist = Math.abs(ESTIMATIONS.indexOf(d.estimation as (typeof ESTIMATIONS)[number]) - steps)
  const est = dist === 0 ? 1 : dist === 1 ? 0.5 : 0
  return {
    text: `En tant que ${d.role}, je veux ${d.action} afin de ${d.benefice}.`,
    criteres: d.criteres.map((i) => opts[i]?.text ?? '').filter(Boolean),
    estimation: d.estimation ?? 0,
    score: round2(0.4 * story + 0.4 * crit + 0.2 * est),
  }
}

/** Story que ferait un PO sans erreur (relais d'un collègue, lots déjà engagés). */
export function perfectStoryDraft(lot: LotDef, spec: PublishedSpec): StoryDraft {
  const opts = criteriaOptions(lot, spec)
  return {
    role: lot.story.roles[0]!,
    action: lot.story.actions[0]!,
    benefice: lot.story.benefices[0]!,
    criteres: opts.map((o, i) => (o.good ? i : -1)).filter((i) => i >= 0),
    estimation: lot.complexite,
  }
}

/** Saisie brute (telle que la QA la tape) d'une valeur typée. */
export function rawValue(type: ParamType, v: unknown): string {
  if (type === 'lignes') return (v as { prix: number; qte: number }[]).map((l) => `${l.prix}x${l.qte}`).join('; ')
  if (type === 'bool') return v ? 'oui' : 'non'
  return String(v)
}

/** Cas de recette tirés des exemples chiffrés du lot (ceux de la spec) : la recette d'un collègue QA. */
export function exampleCases(lot: LotDef): QaCase[] {
  return lot.rules.map((r, i) => ({
    id: `${lot.key}-ex${i + 1}`,
    args: lot.code.params.map((prm, j) => rawValue(prm.type, r.exemple.args[j])),
    expected: rawValue(lot.code.returns, r.exemple.attendu),
  }))
}

/** Description du ticket Jira de la story. */
export function storyDescription(lot: LotDef, story: PublishedStory): string {
  return `${story.text}

Critères d'acceptation :
${story.criteres.map((c) => `- ${c}`).join('\n')}

Spec : Confluence › Spécifications › SPEC — ${lot.titre}

Contrat technique :
- ${lot.evolves ? 'modifier la fonction existante, dans' : lot.scaffold === false ? 'créer le fichier' : 'fichier'} ${lot.code.file}
- ${signature(lot)}
- recette QA : ${testFile(lot)}`
}

// ── Points de l'équipe ──────────────────────────────────────────────────────────────────────

export const POINTS = {
  /** Spec publiée (× score). */
  spec: 20,
  /** Story prête (× score). */
  story: 10,
  /** Anomalie déclarée par la QA (une par lot ouvert à la fois). */
  bug: 3,
  /** Recette validée (× score de la recette). */
  recette: 20,
  /** Premier passage en production conforme. */
  livraison: 40,
  /** Bonus si le code livré est exactement celui que la QA a validé. */
  livraisonRecettee: 20,
  /** Correction d'une anomalie de production. */
  correctif: 15,
  /** Requête SQL publiée par le DBA (× score). */
  sql: 15,
  /** Anomalie en production. */
  incident: -20,
} as const

/** Score d'une recette : défauts détectables trouvés × cas conformes au besoin. */
export function recetteScore(killed: number, mutants: number, conformes: number, total: number): number {
  if (!total || !mutants) return 0
  return round2((killed / mutants) * (conformes / total))
}

/** Points gagnés par minute réelle grâce aux lots qui tournent en production. */
export function incomePerMinute(lots: readonly LotDef[], stages: Record<string, Stage>): number {
  return lots.filter((l) => stages[l.id] === 'livre').reduce((a, l) => a + l.valeur, 0)
}

/** Avancement du projet (0..1) : chaque étape franchie compte, la production compte double. */
export function progressOf(lots: readonly LotDef[], stages: Record<string, Stage>): number {
  const W: Record<Stage, number> = { attente: 0, besoin: 0, spec: 1, pret: 2, valide: 3, incident: 3, livre: 5 }
  return lots.reduce((a, l) => a + W[stages[l.id] ?? 'attente'], 0) / (lots.length * 5)
}

function round2(x: number) {
  return Math.round(x * 100) / 100
}
