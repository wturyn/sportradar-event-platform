FROM node:26.14.0-alpine AS base
RUN npm install --global corepack@0.36.0 && corepack enable
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter "@sep/downstream-api..." run build

FROM base AS runtime
ENV NODE_ENV=production
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/schemas/package.json packages/schemas/
COPY packages/db/package.json packages/db/
COPY packages/read-model/package.json packages/read-model/
COPY packages/http/package.json packages/http/
COPY apps/downstream-api/package.json apps/downstream-api/
RUN pnpm install --frozen-lockfile --prod --filter "@sep/downstream-api..."
COPY --from=build /repo/packages/schemas/dist packages/schemas/dist
COPY --from=build /repo/packages/db/dist packages/db/dist
COPY --from=build /repo/packages/read-model/dist packages/read-model/dist
COPY --from=build /repo/packages/http/dist packages/http/dist
COPY --from=build /repo/apps/downstream-api/dist apps/downstream-api/dist
USER node
EXPOSE 3001
CMD ["node", "apps/downstream-api/dist/main.js"]
