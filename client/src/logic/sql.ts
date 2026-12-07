// Requêtes SQL du DBA (logique pure, portable serveur). La base est une SQLite en mémoire ouverte
// par PDO dans le même PHP 8.3 WebAssembly que le reste du projet : schéma + données + requête,
// puis le résultat en JSON. Le score d'une requête publiée compare son résultat à celui de la
// requête de référence sur plusieurs jeux de données (dont des jeux INTERNES) : on montre un
// score, jamais la bonne requête.

import type { PhpRunner, PhpRunResult } from '@/php/harness'
import { fatalMessage, phpLiteral } from '@/php/harness'

export type SqlValue = string | number | null
export type SqlResult =
  | { ok: true; cols: string[]; rows: SqlValue[][]; /** lignes modifiées (INSERT/UPDATE/DELETE) */ changes: number | null }
  | { ok: false; error: string }

/** Besoin de données d'un lot, confié au DBA. */
export interface SqlNeed {
  /** Ce que l'équipe attend de la requête (texte montré au DBA). */
  besoin: string
  /** Qui se sert du résultat dans l'application, et pourquoi le lot ne part pas en production sans lui (montré). */
  usage?: string
  /** Colonnes attendues, dans l'ordre (montrées : c'est le contrat). */
  colonnes: string[]
  /** L'ordre des lignes fait partie de la demande. */
  ordered: boolean
  /** Requête de référence (INTERNE). */
  reference: string
  /** Requêtes presque justes (INTERNES) : la recette de la base doit les départager. */
  mutants: string[]
}

const MARK = '@@OSS-SQL@@'

/** Retire les commentaires SQL et les espaces de fin. */
export function stripSql(q: string): string {
  return q.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim()
}

/** Une seule instruction de lecture (SELECT ou WITH … SELECT) : seule chose qu'on publie. */
export function isSelectOnly(q: string): boolean {
  const s = stripSql(q).replace(/;\s*$/, '')
  if (!s || /;/.test(s.replace(/'(?:[^']|'')*'/g, "''"))) return false
  return /^(select|with)\b/i.test(s)
}

/** Script PHP : base SQLite en mémoire, schéma, données, puis la requête. */
export function sqlScript(schema: string, data: string, query: string): string {
  const b64 = (s: string) => phpLiteral(btoa(unescape(encodeURIComponent(s))))
  return `<?php
ini_set('display_errors', '0');
try {
    $db = new PDO('sqlite::memory:');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec(base64_decode(${b64(schema)}));
    $db->exec(base64_decode(${b64(data)}));
} catch (Throwable $e) {
    echo '${MARK}', json_encode(['ok' => false, 'error' => 'Base : ' . $e->getMessage()]);
    return;
}
try {
    $st = $db->prepare(base64_decode(${b64(query)}));
    $st->execute();
    $n = $st->columnCount();
    $cols = [];
    for ($i = 0; $i < $n; $i++) { $cols[] = $st->getColumnMeta($i)['name'] ?? ('col' . $i); }
    $rows = $n > 0 ? $st->fetchAll(PDO::FETCH_NUM) : [];
    echo '${MARK}', json_encode(['ok' => true, 'cols' => $cols, 'rows' => array_slice($rows, 0, 500), 'changes' => $n > 0 ? null : $st->rowCount()], JSON_INVALID_UTF8_SUBSTITUTE);
} catch (Throwable $e) {
    $m = preg_replace('/^SQLSTATE\\[\\w+\\]: [^:]+: \\d+ /', '', $e->getMessage());
    echo '${MARK}', json_encode(['ok' => false, 'error' => $m]);
}`
}

export function parseSql(r: PhpRunResult): SqlResult {
  const i = r.stdout.lastIndexOf(MARK)
  if (i < 0 || r.timeout) return { ok: false, error: fatalMessage(r) }
  return JSON.parse(r.stdout.slice(i + MARK.length)) as SqlResult
}

export async function runSql(runner: PhpRunner, schema: string, data: string, query: string): Promise<SqlResult> {
  if (!stripSql(query)) return { ok: false, error: 'Requête vide' }
  return parseSql(await runner.run({}, sqlScript(schema, data, query)))
}

const norm = (v: SqlValue): string => {
  if (v === null) return 'NULL'
  const n = typeof v === 'number' ? v : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN
  return Number.isNaN(n) ? `s:${v}` : `n:${(Math.round(n * 100) / 100).toFixed(2)}`
}

/** Même résultat (valeurs arrondies au centime ; ordre ignoré si la demande ne l'impose pas). Les noms de colonnes sont libres. */
export function sameResult(got: SqlResult, want: SqlResult, ordered: boolean): boolean {
  if (!got.ok || !want.ok || got.cols.length !== want.cols.length || got.rows.length !== want.rows.length) return false
  const key = (rows: SqlValue[][]) => rows.map((r) => r.map(norm).join('|'))
  const a = key(got.rows)
  const b = key(want.rows)
  if (!ordered) {
    a.sort()
    b.sort()
  }
  return a.every((x, i) => x === b[i])
}

/** Part des jeux de données (développement + client) où la requête rend le bon résultat. */
export async function scoreQuery(runner: PhpRunner, schema: string, datasets: readonly string[], need: SqlNeed, query: string) {
  let ok = 0
  for (const data of datasets) {
    const [got, want] = [await runSql(runner, schema, data, query), await runSql(runner, schema, data, need.reference)]
    if (sameResult(got, want, need.ordered)) ok++
  }
  return { ok, total: datasets.length, score: datasets.length ? Math.round((ok / datasets.length) * 100) / 100 : 0 }
}

/** Fichier versionné dans le dépôt quand le DBA publie la requête. */
export const sqlFile = (key: string) => `sql/${key}.sql`

/**
 * Job « requetes-sql » du pipeline : chaque `sql/TS-xx.sql` du dépôt est exécuté sur la base de
 * développement. Il échoue si une requête est en erreur, n'est pas une lecture, ou ne rend pas les
 * colonnes du contrat (l'application les lit dans cet ordre). Il ne juge pas le résultat : ça, c'est
 * le client qui le vérifie en production.
 */
export async function checkQueries(
  runner: PhpRunner,
  schema: string,
  data: string,
  files: Readonly<Record<string, string>>,
  needs: readonly { key: string; sql?: SqlNeed }[],
): Promise<{ ok: boolean; lines: string[] }> {
  const lines: string[] = []
  let ok = true
  const paths = Object.keys(files)
    .filter((f) => /^sql\/[^/]+\.sql$/.test(f))
    .sort()
  if (!paths.length) lines.push('Aucune requête dans sql/ pour l’instant.')
  for (const f of paths) {
    const query = stripSql(files[f]!)
    const need = needs.find((n) => sqlFile(n.key) === f)?.sql
    if (!isSelectOnly(query)) {
      ok = false
      lines.push(`✘ ${f} : une seule requête de lecture attendue (SELECT ou WITH … SELECT)`)
      continue
    }
    const r = await runSql(runner, schema, data, query)
    if (!r.ok) {
      ok = false
      lines.push(`✘ ${f} : ${r.error}`)
    } else if (need && r.cols.length !== need.colonnes.length) {
      ok = false
      lines.push(`✘ ${f} : ${r.cols.length} colonne(s) au lieu de ${need.colonnes.length} (contrat : ${need.colonnes.join(', ')})`)
    } else lines.push(`✔ ${f} : ${r.rows.length} ligne(s) — ${r.cols.join(', ')}`)
  }
  return { ok, lines }
}

export function sqlFileSource(key: string, titre: string, need: SqlNeed, query: string, author: string): string {
  return `-- ${key} — ${titre}. Requête publiée par ${author} (DBA).
-- Besoin : ${need.besoin}${need.usage ? `\n-- Utilisée par : ${need.usage}` : ''}
-- Colonnes : ${need.colonnes.join(', ')}

${stripSql(query).replace(/;?\s*$/, ';')}
`
}
