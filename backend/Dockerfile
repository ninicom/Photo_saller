# ----------------------------------------------------
# Multi-stage Dockerfile for Node.js API
# ----------------------------------------------------

# Stage 1: Build & Dependencies (deps)
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
# Run npm install since package-lock.json might not exist yet
RUN npm install

# Stage 2: Generate Prisma & Source Code (builder)
FROM node:20-alpine AS builder
WORKDIR /app
# Install openssl for Prisma code generation
RUN apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Run Prisma Generate
RUN npx prisma generate

# Stage 3: Production Runner (runner)
FROM node:20-alpine AS runner
WORKDIR /app

# Set Node environment
ENV NODE_ENV=production

# Install Openssl (required by Prisma on Alpine)
RUN apk add --no-cache openssl

# Copy necessary files from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src ./src

# Expose port (will be mapped in compose)
EXPOSE 3000

# Non-root user for security (optional but recommended)
# RUN addgroup -g 1001 -S nodejs && adduser -S nodeapp -u 1001
# USER nodeapp

CMD ["npm", "start"]
