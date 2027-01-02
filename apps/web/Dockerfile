# Build stage follows the Fixit Node 22 + pnpm 10.15.0 image pattern.
# Runtime follows /Volumes/Work/Lebara/lebara_website_frontend/Dockerfile (nginx).
# nginx also proxies /api to the API service, matching apps/web/vite.config.ts.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared-kernel/package.json packages/shared-kernel/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/shared-kernel packages/shared-kernel
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @dawood/web build

FROM nginx:1.27-alpine
COPY apps/web/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
ENV API_UPSTREAM=http://staging-dawood-api
EXPOSE 80
