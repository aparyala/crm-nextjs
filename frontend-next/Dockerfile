# Production image for the Next.js frontend (standalone output).
# Build from frontend-next/:  docker build -t crm-frontend-next .
# Runtime env: FRAPPE_INTERNAL_URL, FRAPPE_SITE_NAME (see .env.example). No secrets
# are baked into the image.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Inlined into the browser bundle at build time: /crm-next now, /crm at cutover.
ARG NEXT_PUBLIC_BASE_PATH=/crm-next
ARG NEXT_PUBLIC_VUE_APP_BASE=/crm
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH \
    NEXT_PUBLIC_VUE_APP_BASE=$NEXT_PUBLIC_VUE_APP_BASE \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
RUN yarn build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
