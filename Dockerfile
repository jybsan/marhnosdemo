# ── Stage 1: Build frontend ──────────────────────────────────
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── Stage 2: Production ─────────────────────────────────────
FROM node:20-alpine

WORKDIR /app

# Copy backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY backend/ ./

# Copy frontend build output into backend
COPY --from=frontend-build /app/frontend/dist ./dist

# Generate Prisma client
RUN npx prisma generate

# Run migrations + seed, then start
ENV NODE_ENV=production
ENV HOST=0.0.0.0

EXPOSE ${PORT:-3001}

CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node prisma/seed.js && node src/server.js"]
