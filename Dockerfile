FROM node:20-slim

WORKDIR /app

# Install production and build dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Copy application source (secrets are injected at runtime via Cloud Run env vars / Secret Manager)
COPY . .

# Build frontend (dist/) and backend (dist/server.cjs) without sourcemaps
RUN npm run build

# Remove dev dependencies and raw source files from the final container image
RUN npm prune --omit=dev && rm -rf src server/ *.ts *.mts

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["npm", "run", "start"]
