# ---------- Build Stage ----------
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci --ignore-scripts

COPY . .

RUN npx prisma generate \
    && npm run build \
    && cp -r /app/node_modules/.prisma /tmp/.prisma \
    && npm prune --omit=dev \
    && rm -rf /app/node_modules/.prisma \
    && mv /tmp/.prisma /app/node_modules/.prisma


# ---------- Runtime Stage ----------
FROM node:22-alpine

RUN apk upgrade --no-cache

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/templates ./templates
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY package*.json ./

ENV NODE_ENV=production

RUN rm -rf /usr/local/lib/node_modules/npm \
    /usr/local/bin/npm \
    /usr/local/bin/npx
    
EXPOSE 5000

CMD ["node", "dist/src/main.js"]