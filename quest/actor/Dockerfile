FROM node:22-alpine
WORKDIR /app
COPY brain.js server.js ./
ENV PORT=80 NODE_ENV=production
CMD ["node", "--max-old-space-size=48", "server.js"]
