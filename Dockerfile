# Open Space Simulator — image de production (une seule image, un seul port).
# Le serveur de partie (server/) sert le jeu compilé (client/dist) ET la WebSocket /ws.
# Contexte de build = racine du repo (contrat quai). Réglages quai : dockerfilePath = Dockerfile,
# containerPort = 2567, healthcheckPath = /, variable OSS_PROF_PASSWORD (obligatoire).

# 1) Jeu : vérification des types + build Vite
FROM node:24-bookworm-slim AS client
WORKDIR /app/client
ENV NODE_OPTIONS=--max-old-space-size=3072
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

# 2) Dépendances du serveur (tsx sert aussi à l'exécution)
FROM node:24-bookworm-slim AS server
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --no-audit --no-fund

# 3) Exécution : le serveur importe les stores du client (alias @ → client/src) et fait tourner
#    PHP 8.3 WebAssembly côté Node (@php-wasm/node-8-3) : il lui faut client/src et client/node_modules.
FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=2567
WORKDIR /app
COPY --from=client --chown=node:node /app/client/package.json /app/client/tsconfig.json ./client/
COPY --from=client --chown=node:node /app/client/node_modules ./client/node_modules
COPY --from=client --chown=node:node /app/client/src ./client/src
COPY --from=client --chown=node:node /app/client/dist ./client/dist
COPY --from=server --chown=node:node /app/server/node_modules ./server/node_modules
COPY --chown=node:node server/ ./server/
USER node
WORKDIR /app/server
EXPOSE 2567
CMD ["./node_modules/.bin/tsx", "--tsconfig", "tsconfig.json", "src/index.ts"]
