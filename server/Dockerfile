# ─── Backend ─────────────────────────────────────────────────────────
FROM node:20-alpine AS backend-build
WORKDIR /app
COPY server/package.json server/package-lock.json* ./
RUN npm ci
COPY server/ ./
RUN npx prisma generate
RUN npx nest build

FROM node:20-alpine AS backend
WORKDIR /app
COPY --from=backend-build /app/dist ./dist
COPY --from=backend-build /app/prisma ./prisma
COPY --from=backend-build /app/node_modules ./node_modules
COPY --from=backend-build /app/package.json ./
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main.js"]
