# PREPARED ONLY. Build on a Linux runner after target approval, not this Windows workstation.
# BuildKit web_env contains reviewed scoped settings; never pass secrets as build args.
FROM node:24.22.3-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN npm ci
ENV NEXT_TELEMETRY_DISABLED=1 RANTELIO_STANDALONE=1 RANTELIO_DEPLOYMENT=1
RUN --mount=type=secret,id=web_env,required=true set -a; . /run/secrets/web_env; set +a; npm run build:web

FROM node:24.22.3-bookworm-slim AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 RANTELIO_DEPLOYMENT=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","apps/web/server.js"]
