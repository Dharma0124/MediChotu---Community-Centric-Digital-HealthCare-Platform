# Stage 1: Build frontend with Node.js
FROM node:20-alpine AS builder
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build for production (Vite uses VITE_* environment variables at build time)
RUN npm run build

# Stage 2: Serve with a lightweight Node server or nginx
FROM node:20-alpine
WORKDIR /app

# Install serve to run the production build
RUN npm install -g serve

# Copy built assets from builder
COPY --from=builder /app/dist ./dist

# Expose port (Render provides PORT env var)
EXPOSE 5173

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-5173}/ || exit 1

# Use PORT environment variable from Render, default to 5173
CMD ["sh", "-c", "serve -s dist -l ${PORT:-5173}"]