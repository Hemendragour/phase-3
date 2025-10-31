# # CHANGE 1: Alpine se Debian
# FROM node:18-slim AS builder

# # CHANGE 2: apk se apt-get
# RUN apt-get update && apt-get install -y --no-install-recommends \
#     python3 \
#     make \
#     g++ \
#     git \
#     && rm -rf /var/lib/apt/lists/*

# WORKDIR /app

# # Copy package files first for better caching
# COPY package*.json ./

# # Install dependencies with optimizations
# RUN npm install --production --ignore-scripts --no-audit --no-fund && \
#     npm cache clean --force

# # Copy source code
# COPY . .

# # CHANGE 3: Production stage bhi Debian
# FROM node:18-slim

# # CHANGE 4: apk se apt-get + user creation
# RUN apt-get update && apt-get install -y --no-install-recommends \
#     dumb-init \
#     curl \
#     ca-certificates \
#     && rm -rf /var/lib/apt/lists/* \
#     && groupadd -r nodejs --gid=1001 \
#     && useradd -r -g nodejs --uid=1001 nodejs

# WORKDIR /app

# # Copy from builder with proper ownership (SAME)
# COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
# COPY --from=builder --chown=nodejs:nodejs /app/src ./src
# COPY --from=builder --chown=nodejs:nodejs /app/.env.phase3.example ./
# COPY --from=builder --chown=nodejs:nodejs /app/certs ./certs

# # Create directories with correct permissions (SAME)
# RUN mkdir -p logs temp uploads && \
#     chown -R nodejs:nodejs logs temp uploads

# # Switch to non-root user (SAME)
# USER nodejs

# # Expose ports (SAME)
# EXPOSE 3000 9100

# # Health check (SAME)
# HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
#     CMD curl -f http://localhost:3000/api/v1/health || exit 1

# # Entry point (SAME)
# ENTRYPOINT ["dumb-init", "--"]
# CMD ["node", "src/app.js"]

# CHANGE 1: Alpine se Debian
FROM node:18-slim AS builder

# CHANGE 2: apk se apt-get
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./

# Install dependencies with optimizations
RUN npm install --production --ignore-scripts --no-audit --no-fund && \
    npm cache clean --force

# Copy source code
COPY . .

# CHANGE 3: Production stage bhi Debian
FROM node:18-slim

# CHANGE 4: apk se apt-get + user creation
RUN apt-get update && apt-get install -y --no-install-recommends \
    dumb-init \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -r nodejs --gid=1001 \
    && useradd -r -g nodejs --uid=1001 nodejs

WORKDIR /app

# ✅ FIX: Copy package.json to production stage
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./

# Copy from builder with proper ownership
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/src ./src
COPY --from=builder --chown=nodejs:nodejs /app/.env.phase3.example ./
COPY --from=builder --chown=nodejs:nodejs /app/certs ./certs

# Create directories with correct permissions
RUN mkdir -p logs temp uploads && \
    chown -R nodejs:nodejs logs temp uploads

# Switch to non-root user
USER nodejs

# Expose ports
EXPOSE 3000 9100

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:3000/api/v1/health || exit 1

# Entry point
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/app.js"]