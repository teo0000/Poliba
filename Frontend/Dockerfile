# ============================================================
# Dockerfile — Frontend React/Vite
#
# BUILD MULTI-STAGE:
#   stage 1 "builder": Node.js compila TypeScript → bundle statico
#   stage 2 "runner":  Nginx serve il bundle (immagine molto più piccola)
# ============================================================

# ── Stage 1: Build ──────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copia manifesti e installa dipendenze (layer cacheable)
COPY package.json package-lock.json* ./
RUN npm ci

# Copia il sorgente e compila
COPY . .
RUN npm run build

# ── Stage 2: Serve ──────────────────────────────────────────
FROM nginx:alpine AS runner

# Copia il bundle prodotto dallo stage 1
COPY --from=builder /app/dist /usr/share/nginx/html

# Configurazione Nginx: gestisce il routing SPA (React Router)
# e fa da reverse proxy verso il backend
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
