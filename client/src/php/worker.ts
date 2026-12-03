/// <reference lib="webworker" />
// Worker qui héberge PHP 8.3 (WebAssembly). Le runtime est chargé à la première demande puis
// réutilisé ; chaque exécution repart d'un état PHP neuf. Le code des joueurs tourne ici, isolé
// du jeu : une boucle infinie fige seulement ce Worker, que le thread principal remplace.

import { loadPHPRuntime, PHP } from '@php-wasm/universal'
import { getPHPLoaderModule } from '@php-wasm/web-8-3'

export interface PhpRequest {
  id: number
  files: Record<string, string>
  code: string
}

export interface PhpResponse {
  id: number
  stdout: string
  stderr: string
  exitCode: number
}

let phpPromise: Promise<PHP> | null = null
const getPhp = () => (phpPromise ??= getPHPLoaderModule().then((m) => loadPHPRuntime(m)).then((id) => new PHP(id)))

function mkdirp(php: PHP, dir: string) {
  let path = ''
  for (const part of dir.split('/').filter(Boolean)) {
    path += `/${part}`
    if (!php.isDir(path)) php.mkdir(path)
  }
}

self.onmessage = async (e: MessageEvent<PhpRequest>) => {
  const { id, files, code } = e.data
  try {
    const php = await getPhp()
    if (php.isDir('/app')) php.rmdir('/app', { recursive: true })
    mkdirp(php, '/app')
    for (const [path, content] of Object.entries(files)) {
      const dir = path.split('/').slice(0, -1).join('/')
      if (dir) mkdirp(php, `/app/${dir}`)
      php.writeFile(`/app/${path}`, content)
    }
    const s = await php.runStream({ code })
    const [stdout, stderr, exitCode] = await Promise.all([s.stdoutText, s.stderrText, s.exitCode])
    self.postMessage({ id, stdout, stderr, exitCode } satisfies PhpResponse)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    self.postMessage({ id, stdout: '', stderr: `PHP Fatal error:  ${msg}`, exitCode: 255 } satisfies PhpResponse)
  }
}
