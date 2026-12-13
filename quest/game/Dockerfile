# DevFest Quest game server image: Node + kubectl + kubectl-ate, runs as a GKE Deployment.
# Build context is the swarm-demo/ folder (Cloud Build: see cloudbuild.yaml).

# kubectl-ate from the Substrate module, pinned to the release your cluster runs.
FROM golang:1 AS ate
ARG ATE_VERSION=latest
RUN GOBIN=/out go install go.ate.dev/substrate/cmd/kubectl-ate@${ATE_VERSION}

FROM node:22-bookworm-slim
ARG KUBECTL_VERSION=v1.37.0
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
 && curl -fsSLo /usr/local/bin/kubectl "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/amd64/kubectl" \
 && chmod +x /usr/local/bin/kubectl && apt-get purge -y curl && rm -rf /var/lib/apt/lists/*
COPY --from=ate /out/kubectl-ate /usr/local/bin/kubectl-ate
WORKDIR /app
COPY actor/brain.js actor/brain.js
COPY game game
RUN rm -f game/public/replay-preview.html
USER node
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["node", "game/server.js"]
