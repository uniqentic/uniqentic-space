# ─── Frontend ────────────────────────────────────────────────────────
FROM node:20-alpine AS frontend-build
WORKDIR /app
# NEXT_PUBLIC_* vars are inlined into the client bundle at build time, so
# they must be passed as build ARGs (docker compose `build.args`), not
# runtime `environment:` — a runtime-only value would never reach the bundle.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WS_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS frontend
WORKDIR /app
COPY --from=frontend-build /app/.next/standalone ./
COPY --from=frontend-build /app/.next/static ./.next/static
COPY --from=frontend-build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
