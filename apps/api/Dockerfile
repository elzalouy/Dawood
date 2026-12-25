# Copied from /Volumes/Work/Business/fixit/apps/api/Dockerfile
# Adapted to the Dawood pnpm workspace (shared-kernel + contracts + Prisma).
# Runtime copies the built tree. `pnpm deploy --prod` is not used: this repo
# does not set inject-workspace-packages, and app package files are not changed.
FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared-kernel/package.json packages/shared-kernel/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY prisma prisma
COPY packages/shared-kernel packages/shared-kernel
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @dawood/shared-kernel build
RUN pnpm --filter @dawood/contracts build
RUN DATABASE_URL=postgresql://dawood:dawood@localhost:5432/dawood pnpm db:generate
RUN pnpm --filter @dawood/api build

FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl
RUN addgroup -S dawood && adduser -S dawood -G dawood
WORKDIR /app
COPY --from=build /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/packages/shared-kernel/package.json ./packages/shared-kernel/package.json
COPY --from=build /app/packages/shared-kernel/dist ./packages/shared-kernel/dist
COPY --from=build /app/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=build /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /app/prisma ./prisma
RUN chown -R dawood:dawood /app
USER dawood
WORKDIR /app/apps/api
ENV NODE_ENV=production
ENV API_PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/v1/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
