// Coloration syntaxique légère (thème « Dark Modern »). Tout le texte est échappé avant d'être
// injecté en HTML : le contenu des fichiers ne peut pas produire de balises.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

type Rule = [cls: string, re: RegExp]

const JS_KEYWORDS =
  'import|from|export|default|const|let|var|function|return|if|else|for|while|of|in|new|async|await|throw|try|catch|typeof|class|extends|this|null|undefined|true|false'

const PHP_KEYWORDS =
  'function|return|if|else|elseif|foreach|for|while|as|new|throw|try|catch|const|use|final|class|extends|public|private|protected|static|array|float|int|string|bool|void|null|true|false|require_once|require|echo|match|fn|self'

const RULES: Record<string, Rule[]> = {
  php: [
    ['com', /\/\/.*|#.*|\/\*[\s\S]*?\*\//y],
    ['kw', /<\?php/y],
    ['str', /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/y],
    ['key', /\$[A-Za-z_]\w*/y],
    ['kw', new RegExp(`\\b(?:${PHP_KEYWORDS})\\b`, 'y')],
    ['num', /\b\d+(?:\.\d+)?\b/y],
    ['fn', /\b[A-Za-z_]\w*(?=\s*\()/y],
    ['id', /\b[A-Za-z_]\w*/y],
  ],
  js: [
    ['com', /\/\/.*|\/\*[\s\S]*?\*\//y],
    ['str', /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/y],
    ['kw', new RegExp(`\\b(?:${JS_KEYWORDS})\\b`, 'y')],
    ['num', /\b\d+(?:\.\d+)?\b/y],
    ['fn', /\b[A-Za-z_$][\w$]*(?=\s*\()/y],
    ['id', /\b[A-Za-z_$][\w$]*/y],
  ],
  json: [
    ['key', /"(?:\\.|[^"\\])*"(?=\s*:)/y],
    ['str', /"(?:\\.|[^"\\])*"/y],
    ['num', /\b\d+(?:\.\d+)?\b|\btrue\b|\bfalse\b|\bnull\b/y],
  ],
  css: [
    ['com', /\/\*[\s\S]*?\*\//y],
    ['key', /[\w-]+(?=\s*:[^;{]*;)/y],
    ['num', /#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%)?/y],
    ['fn', /[.#:]?[\w-]+(?=[^;{}]*\{)/y],
  ],
  md: [
    ['kw', /^#{1,6} .*$/my],
    ['str', /`[^`\n]*`/y],
    ['com', /^```.*$/my],
  ],
  html: [
    ['com', /<!--[\s\S]*?-->/y],
    ['kw', /<\/?[\w-]+|\/?>|<!doctype/iy],
    ['key', /\b[\w-]+(?==)/y],
    ['str', /"[^"]*"/y],
  ],
}

export function languageOf(path: string): keyof typeof RULES {
  const ext = path.split('.').pop() ?? ''
  return ({ php: 'php', js: 'js', ts: 'js', json: 'json', css: 'css', md: 'md', html: 'html', xml: 'html' } as const)[ext as 'js'] ?? 'md'
}

export function highlight(code: string, lang: string): string {
  const rules = RULES[lang] ?? []
  let out = ''
  let plain = ''
  let i = 0
  outer: while (i < code.length) {
    for (const [cls, re] of rules) {
      re.lastIndex = i
      const m = re.exec(code)
      if (m && m[0].length) {
        out += esc(plain)
        plain = ''
        out += cls === 'id' ? esc(m[0]) : `<span class="t-${cls}">${esc(m[0])}</span>`
        i += m[0].length
        continue outer
      }
    }
    plain += code[i]
    i++
  }
  return out + esc(plain)
}
