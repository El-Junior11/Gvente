FROM node:22-slim AS deps
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /srv
COPY --from=deps /srv/node_modules ./node_modules
COPY package.json knexfile.js ./
COPY src ./src
COPY migrations ./migrations
COPY scripts ./scripts
# Utilisateur sans privilèges ; /srv/uploads est un volume persistant
RUN mkdir -p /srv/uploads /srv/private-payments && chown -R node:node /srv/uploads /srv/private-payments
USER node
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:8000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Les migrations sont appliquées automatiquement au démarrage (src/server.js)
CMD ["node", "src/server.js"]
