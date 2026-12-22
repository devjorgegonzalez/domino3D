FROM node:20-alpine

WORKDIR /app

# Instalar solo dependencias de producción (Express, Socket.IO y Three.js servido localmente)
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --omit=optional && npm cache clean --force

# Copiar código del servidor, frontend 3D y texturas PBR
COPY server ./server
COPY public ./public
COPY assets ./assets

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "server/index.js"]
