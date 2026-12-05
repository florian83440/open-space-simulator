// Serveur de partie Open Space Simulator.
// - WebSocket sur /ws (salle d'attente, espace enseignant, monde partagé) ;
// - sert le jeu compilé (client/dist) s'il existe : en ligne, tout passe par un seul port.
// En bêta sur le réseau de la salle, on peut aussi lancer `npm run dev` côté client (Vite relaie /ws).
//
// Variables : PORT (2567 par défaut), OSS_PROF_PASSWORD (mot de passe de l'espace enseignant).

import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { Hub } from './hub'

const PORT = Number(process.env.PORT ?? 2567)
const PASSWORD = process.env.OSS_PROF_PASSWORD ?? ''
if (!PASSWORD) {
  console.error('⚠ Définis le mot de passe de l’espace enseignant : OSS_PROF_PASSWORD=… npm start')
  process.exit(1)
}

const DIST = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../client/dist')
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon',
}

const http = createServer((req, res) => {
  if (!existsSync(DIST)) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('Serveur de partie actif. Jeu non compilé : lance « npm run build » dans client/, ou « npm run dev » pour la bêta.')
    return
  }
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]!)
  let file = normalize(join(DIST, path))
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end()
    return
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html')
  const headers: Record<string, string> = {
    'content-type': MIME[extname(file)] ?? 'application/octet-stream',
    'cache-control': file.includes(`${join(DIST, 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
    vary: 'accept-encoding',
  }
  // Compression gzip (le proxy en ligne ne compresse pas) : faite une fois par fichier, gardée en mémoire.
  if (COMPRESSIBLE.has(extname(file)) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
    let gz = gzipCache.get(file)
    if (!gz) gzipCache.set(file, (gz = gzipSync(readFileSync(file), { level: 9 })))
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip', 'content-length': String(gz.length) })
    res.end(gz)
    return
  }
  res.writeHead(200, headers)
  createReadStream(file).pipe(res)
})
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.wasm', '.svg'])
const gzipCache = new Map<string, Buffer>()

const hub = new Hub(PASSWORD)
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 2 * 1024 * 1024 })
wss.on('connection', (sock) => hub.attach(sock))

http.listen(PORT, () => {
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address)
  console.log(`Serveur de partie sur le port ${PORT}`)
  for (const ip of ips) console.log(`  → http://${ip}:${PORT}${existsSync(DIST) ? '' : ' (WebSocket seulement : jeu non compilé)'}`)
})
