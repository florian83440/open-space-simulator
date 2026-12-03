// PhpRunner pour les tests Vitest (Node) : même PHP 8.3 WebAssembly, build Node.
// Jamais importé par le jeu.

import { loadPHPRuntime, PHP } from '@php-wasm/universal'
import { getPHPLoaderModule } from '@php-wasm/node-8-3'
import type { PhpRunner } from './harness'

let php: Promise<PHP> | null = null

export const nodePhp: PhpRunner = {
  async run(files, code) {
    const p = await (php ??= getPHPLoaderModule().then((m) => loadPHPRuntime(m)).then((id) => new PHP(id)))
    if (p.isDir('/app')) p.rmdir('/app', { recursive: true })
    p.mkdir('/app')
    for (const [path, content] of Object.entries(files)) {
      const dir = path.split('/').slice(0, -1).join('/')
      if (dir) p.mkdir(`/app/${dir}`)
      p.writeFile(`/app/${path}`, content)
    }
    const s = await p.runStream({ code })
    const [stdout, stderr, exitCode] = await Promise.all([s.stdoutText, s.stderrText, s.exitCode])
    return { stdout, stderr, exitCode }
  },
}
