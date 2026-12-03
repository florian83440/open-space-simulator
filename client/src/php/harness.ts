// Harnais d'exécution PHP (pur, portable serveur) : il fabrique le script PHP qui charge le code
// d'un dépôt et évalue des cas de test, puis relit le résultat. L'exécution elle-même est confiée
// à un `PhpRunner` (WebAssembly dans un Worker côté navigateur, Node pour les tests, conteneur
// Docker côté serveur en V4).

/** Fichiers d'un dépôt : chemin relatif → contenu. */
export type Files = Record<string, string>

export interface PhpRunResult {
  stdout: string
  stderr: string
  exitCode: number
  /** Le script a dépassé le délai (boucle infinie ?) et a été interrompu. */
  timeout?: boolean
}

export interface PhpRunner {
  /** Écrit `files` sous /app puis exécute `code` (script PHP complet, commençant par `<?php`). */
  run(files: Files, code: string): Promise<PhpRunResult>
}

/** Un cas : une expression PHP évaluée et la valeur attendue. */
export interface PhpCase {
  id: string
  expr: string
  expected: unknown
}

export interface CaseResult {
  id: string
  ok: boolean
  /** Valeur obtenue, affichée façon `var_export` (absente si erreur). */
  got: string | null
  error: string | null
}

export interface SuiteResult {
  /** Erreur au chargement du code (syntaxe, exception au niveau du fichier…), sinon null. */
  load: string | null
  cases: CaseResult[]
  /** Sortie (echo, var_dump) produite par le code pendant les tests. */
  output: string
}

const MARK = '@@OSS@@'

/** Fichiers PHP chargés par l'autoload Composer du projet (`src/*.php`, ordre alphabétique). */
export function sourceFiles(files: Files): string[] {
  return Object.keys(files)
    .filter((f) => f.startsWith('src/') && f.endsWith('.php'))
    .sort()
}

/** Littéral PHP d'une valeur JS (nombres, chaînes, booléens, null, tableaux, objets → tableaux associatifs). */
export function phpLiteral(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('nombre non fini')
    return String(v)
  }
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  if (Array.isArray(v)) return `[${v.map(phpLiteral).join(', ')}]`
  if (typeof v === 'object')
    return `[${Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => `${phpLiteral(k)} => ${phpLiteral(x)}`)
      .join(', ')}]`
  throw new Error(`valeur non convertible en PHP : ${typeof v}`)
}

/** Appel PHP `fn(arg1, arg2…)`. */
export function phpCall(fn: string, args: readonly unknown[]): string {
  return `${fn}(${args.map(phpLiteral).join(', ')})`
}

const PRELUDE = `chdir('/app');
ini_set('display_errors', '0');
error_reporting(E_ALL);
set_error_handler(function (int $no, string $msg, string $file = '', int $line = 0) {
    throw new ErrorException($msg, 0, $no, $file, $line);
});
function __oss_err(Throwable $e): string {
    $f = str_replace('/app/', '', $e->getFile());
    $where = ($f === '' || str_contains($f, 'eval')) ? '' : ' (' . $f . ':' . $e->getLine() . ')';
    return get_class($e) . ' : ' . $e->getMessage() . $where;
}
function __oss_load(array $files): ?string {
    try {
        foreach ($files as $f) { require_once '/app/' . $f; }
        return null;
    } catch (Throwable $e) {
        return __oss_err($e);
    }
}
`

/**
 * Script qui charge les sources puis évalue chaque cas. Les égalités numériques tolèrent les
 * arrondis (4.9 == 4.90000001) et confondent entier et flottant ; le reste est comparé strictement.
 */
export function suiteScript(files: Files, cases: readonly PhpCase[]): string {
  const list = phpLiteral(sourceFiles(files))
  const rows = cases.map((c) => `[${phpLiteral(c.id)}, ${phpLiteral(c.expr)}, ${phpLiteral(c.expected)}]`).join(',\n  ')
  return `<?php
${PRELUDE}
function __oss_eq($a, $b): bool {
    if (is_array($a) && is_array($b)) {
        if (count($a) !== count($b)) return false;
        foreach ($b as $k => $v) {
            if (!array_key_exists($k, $a) || !__oss_eq($a[$k], $v)) return false;
        }
        return true;
    }
    if ((is_int($a) || is_float($a)) && (is_int($b) || is_float($b))) return abs($a - $b) < 0.000001;
    return $a === $b;
}
$__oss = ['load' => null, 'cases' => []];
ob_start();
$__oss['load'] = __oss_load(${list});
if ($__oss['load'] === null) {
    foreach ([
  ${rows}
    ] as [$__id, $__expr, $__exp]) {
        try {
            $__got = eval('return ' . $__expr . ';');
            $__oss['cases'][] = [$__id, __oss_eq($__got, $__exp), var_export($__got, true), null];
        } catch (Throwable $e) {
            $__oss['cases'][] = [$__id, false, null, __oss_err($e)];
        }
    }
}
$__out = ob_get_clean();
echo '${MARK}', json_encode(['load' => $__oss['load'], 'cases' => $__oss['cases'], 'output' => $__out], JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
`
}

/** Erreur PHP lisible tirée de stderr (« PHP Fatal error:  … in /internal/eval.php on line 3 »). */
export function fatalMessage(r: PhpRunResult): string {
  if (r.timeout) return 'Délai dépassé : le code ne se termine pas (boucle infinie ?)'
  const line = r.stderr
    .split('\n')
    .map((l) => l.trim())
    .find((l) => /^PHP (Fatal|Parse) error/.test(l))
  if (line) return line.replace(/^PHP /, '').replace(/\/app\//g, '').replace(/\s+/g, ' ')
  if (r.exitCode !== 0) return `Le script s’est arrêté (code de sortie ${r.exitCode}) : un exit() ou die() dans le code ?`
  return 'Résultat illisible'
}

/** Relit la sortie du harnais ; une erreur fatale devient une erreur de chargement. */
export function parseSuite(r: PhpRunResult, cases: readonly PhpCase[]): SuiteResult {
  const i = r.stdout.lastIndexOf(MARK)
  if (i < 0 || r.timeout) {
    const msg = fatalMessage(r)
    return { load: msg, cases: cases.map((c) => ({ id: c.id, ok: false, got: null, error: msg })), output: '' }
  }
  const data = JSON.parse(r.stdout.slice(i + MARK.length)) as {
    load: string | null
    cases: [string, boolean, string | null, string | null][]
    output: string
  }
  if (data.load) return { load: data.load, cases: cases.map((c) => ({ id: c.id, ok: false, got: null, error: data.load })), output: data.output }
  return { load: null, cases: data.cases.map(([id, ok, got, error]) => ({ id, ok, got, error })), output: data.output }
}

export async function runSuite(runner: PhpRunner, files: Files, cases: readonly PhpCase[]): Promise<SuiteResult> {
  if (!cases.length) return { load: null, cases: [], output: '' }
  return parseSuite(await runner.run(files, suiteScript(files, cases)), cases)
}

/** Vérifie la syntaxe d'un fichier sans l'exécuter (`php -l`). */
export async function lint(runner: PhpRunner, files: Files, path: string): Promise<string | null> {
  const code = `<?php
try {
    token_get_all(file_get_contents('/app/' . ${phpLiteral(path)}), TOKEN_PARSE);
    echo '${MARK}ok';
} catch (ParseError $e) {
    echo '${MARK}', 'Parse error : ' . $e->getMessage() . ' à la ligne ' . $e->getLine();
}`
  const r = await runner.run(files, code)
  const i = r.stdout.lastIndexOf(MARK)
  if (i < 0) return fatalMessage(r)
  const out = r.stdout.slice(i + MARK.length)
  return out === 'ok' ? null : out
}

/** Exécute du code libre après l'autoload (`php -r`, `php fichier.php`) ; renvoie la sortie texte. */
export async function runSnippet(runner: PhpRunner, files: Files, snippet: string): Promise<{ output: string; error: string | null }> {
  const code = `<?php
${PRELUDE}
$__l = __oss_load(${phpLiteral(sourceFiles(files))});
if ($__l !== null) { echo '${MARK}', $__l; return; }
ob_start();
try {
    eval(${phpLiteral(snippet)});
    $__o = ob_get_clean();
    echo $__o, '${MARK}';
} catch (Throwable $e) {
    $__o = ob_get_clean();
    echo $__o, '${MARK}', __oss_err($e);
}`
  const r = await runner.run(files, code)
  const i = r.stdout.lastIndexOf(MARK)
  if (i < 0) return { output: '', error: fatalMessage(r) }
  const err = r.stdout.slice(i + MARK.length)
  return { output: r.stdout.slice(0, i), error: err || null }
}
