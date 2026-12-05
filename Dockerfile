# Open Space Simulator — image de production (une seule image, un seul port).
# Le serveur de partie (server/) sert le jeu compilé (client/dist) ET la WebSocket /ws.
# Contexte de build = racine du repo (contrat quai). Réglages quai : dockerfilePath = Dockerfile,
# containerPort = 2567, healthcheckPath = /, variable OSS_PROF_PASSWORD (obligatoire).

# 1) Jeu : vérification des types, build Vite, puis précompression gzip (servie telle quelle,
#    le proxy en ligne ne compresse pas : le PHP WebAssembly passe de 18 à 7 Mo).
FROM node:24-bookworm-slim AS client
WORKDIR /app/client
ENV NODE_OPTIONS=--max-old-space-size=3072
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build \
 && find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.wasm' -o -name '*.svg' -o -name '*.json' \) \
      -size +1k -exec gzip -9 -k {} +

# 2) Serveur compilé en un seul fichier (stores du client inclus, voir server/build.mjs),
#    puis seules les dépendances d'exécution sont gardées (ws, PHP WebAssembly pour Node).
FROM node:24-bookworm-slim AS server
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --from=client /app/client/package.json /app/client/tsconfig.json /app/client/
COPY --from=client /app/client/node_modules /app/client/node_modules
COPY --from=client /app/client/src /app/client/src
COPY server/ ./
RUN npm run build && npm prune --omit=dev

# 3) Exécution : node seul, sans tsx ni sources TypeScript.
FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=2567
WORKDIR /app/server
COPY --from=server /app/server/package.json ./
COPY --from=server /app/server/node_modules ./node_modules
COPY --from=server /app/server/dist ./dist
COPY --from=client /app/client/dist /app/client/dist
USER node
EXPOSE 2567
CMD ["node", "dist/index.mjs"]
