FROM node:24-alpine AS builder
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY packages/config/package.json packages/config/
COPY packages/lib/package.json packages/lib/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_API_URL=
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN pnpm --filter @ecommerce/web build && pnpm --filter @ecommerce/admin build

FROM node:24-alpine
ENV NODE_ENV=production HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./web/
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./web/apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./web/apps/web/public
COPY --from=builder --chown=node:node /app/apps/admin/.next/standalone ./admin/
COPY --from=builder --chown=node:node /app/apps/admin/.next/static ./admin/apps/admin/.next/static
COPY --from=builder --chown=node:node /app/apps/admin/public ./admin/apps/admin/public
COPY --from=builder --chown=node:node /app/apps/web/public/products ./admin/apps/admin/public/products
COPY --chown=node:node start.sh /app/start.sh
USER node
EXPOSE 3000 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ && wget -q -O /dev/null http://127.0.0.1:3001/ || exit 1
CMD ["sh", "/app/start.sh"]
