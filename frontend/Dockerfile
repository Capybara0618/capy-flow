FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG CAPY_DEPLOY
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_ICP_NUMBER
RUN pnpm build:studio

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next-studio ./.next-studio
COPY --from=build /app/public ./public
COPY --from=build /app/audio ./audio
COPY --from=build /app/package.json /app/next.config.ts /app/runtime.mjs /app/server.mjs /app/tsconfig*.json ./
USER node
CMD ["node","server.mjs"]
