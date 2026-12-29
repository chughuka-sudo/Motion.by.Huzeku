FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV DATABASE_URL=file:/data/studio.db

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl sqlite3 gosu && rm -rf /var/lib/apt/lists/*

WORKDIR /app/studio
COPY studio/package.json ./
RUN npm install --no-audit --no-fund
COPY studio/ ./

RUN npx prisma generate && DATABASE_URL="file:/tmp/studio-build.db" AUTH_SECRET="build-only-secret-not-for-runtime-123456789" API_KEY_ENCRYPTION_KEY="MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA=" ADMIN_EMAIL="build@example.invalid" ADMIN_PASSWORD="build-only-password-123" npm run build

COPY deploy/amvera/entrypoint.sh /usr/local/bin/studio-entrypoint
RUN chmod 0755 /usr/local/bin/studio-entrypoint && mkdir -p /data && chown -R node:node /app

EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/studio-entrypoint"]
CMD ["npm", "start"]
