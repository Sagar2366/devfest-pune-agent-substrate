FROM node:22-alpine
WORKDIR /app
COPY server.js ./
ENV PORT=80 NODE_ENV=production
# A small heap keeps the memory snapshot small, so suspend and resume stay fast.
CMD ["node", "--max-old-space-size=64", "server.js"]
