// Compile le serveur en un seul fichier (dist/index.mjs) pour la production : `node dist/index.mjs`.
// Évite tsx à l'exécution (un processus lanceur + un service esbuild + la transpilation en mémoire).
// - les stores du client (alias @) sont inclus ;
// - `vue` → son runtime seul : le serveur n'a pas besoin du compilateur de templates ;
// - PHP WebAssembly reste externe : il charge son binaire .wasm depuis son propre dossier.
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'

const fromClient = createRequire(new URL('../client/package.json', import.meta.url))
const runtimeCore = dirname(fromClient.resolve('@vue/runtime-core/package.json'))

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  tsconfig: 'tsconfig.json',
  external: ['@php-wasm/*'],
  alias: { vue: runtimeCore },
  define: { 'process.env.NODE_ENV': '"production"' },
  // ws est en CommonJS : il lui faut un vrai `require` dans un bundle ESM.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  minifySyntax: true,
  logLevel: 'warning',
  metafile: process.argv.includes('--meta'),
}).then((r) => {
  if (!r.metafile) return
  const size = {}
  for (const [file, { bytes }] of Object.entries(r.metafile.inputs)) {
    const nm = file.split('node_modules/')[1]
    const pkg = nm ? nm.split('/').slice(0, nm.startsWith('@') ? 2 : 1).join('/') : '(sources)'
    size[pkg] = (size[pkg] ?? 0) + bytes
  }
  console.table(Object.entries(size).sort((a, b) => b[1] - a[1]).slice(0, 8))
})
