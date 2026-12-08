# Production image for the storefront. Guide: beaverXshop-backend/docs/HOSTING.md
# The build reads the live catalog and settings, so the API must already be running at NEXT_PUBLIC_API_URL.
FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

# NEXT_PUBLIC_* values are baked into the build: changing one needs a rebuild, not just a restart.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_DATA_SOURCE=api
ARG NEXT_PUBLIC_BRAND_NAME
ARG NEXT_PUBLIC_LOGO_URL
ARG NEXT_PUBLIC_MEDIA_HOST
ARG NEXT_PUBLIC_RAZORPAY_KEY_ID

COPY . .
RUN test -n "$NEXT_PUBLIC_SITE_URL" && test -n "$NEXT_PUBLIC_API_URL" \
  || { echo "Set NEXT_PUBLIC_SITE_URL and NEXT_PUBLIC_API_URL as build-time variables."; exit 1; }
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=6201
# next.config.mjs reads this again at start-up (allowed image host).
ARG NEXT_PUBLIC_MEDIA_HOST
ENV NEXT_PUBLIC_MEDIA_HOST=$NEXT_PUBLIC_MEDIA_HOST

COPY --from=build /app/package.json /app/next.config.mjs ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY --from=build --chown=node:node /app/.next ./.next

USER node
EXPOSE 6201

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/robots.txt').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0"]
