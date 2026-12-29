FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl sqlite3 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY . .

RUN npx prisma generate && DATABASE_URL="file:/tmp/studio-build.db" AUTH_SECRET="build-only-secret-not-for-runtime-123456789" API_KEY_ENCRYPTION_KEY="MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA=" ADMIN_EMAIL="build@example.invalid" ADMIN_PASSWORD="build-only-password-123" npm run build

RUN mkdir -p /app/data && chown -R node:node /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
EXPOSE 3000

USER node
CMD ["npm", "start"]
