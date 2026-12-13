#!/usr/bin/env bash
# gke-up.sh: DevFest Quest on Google Cloud, end to end. Idempotent.
#   PROJECT=my-proj REGION=us-west1 GEMINI_API_KEY=... POD_CERT_SIGNER=... ./scripts/gke-up.sh
# Prereq: Agent Substrate installed with the GKE installer; its "Ingress clients" include
#   spiffe://cluster.local/ns/devfest-quest/sa/quest-game
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PROJECT:?set PROJECT}"
REGION=${REGION:-us-west1}; A=devfest-quest
export TAG=${TAG:-v$(date +%m%d%H%M)} REPO=${REGION}-docker.pkg.dev/${PROJECT}/devfest
export TRANSPORT=${TRANSPORT:-router} GEMINI_MODEL=${GEMINI_MODEL:-gemini-2.5-flash} ROUTER_URL=${ROUTER_URL:-https://atenet-router.ate-system.svc}
export POD_CERT_SIGNER=${POD_CERT_SIGNER:-REPLACE_ME} ROUTER_CA_CONFIGMAP=${ROUTER_CA_CONFIGMAP:-ate-ca} KUBECTL_ATE_FLAGS=${KUBECTL_ATE_FLAGS:-}
ATE_VERSION=${ATE_VERSION:-$(kubectl ate --version 2>/dev/null | grep -o -E 'v[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true)}; ATE_VERSION=${ATE_VERSION:-latest}
ADMIN_TOKEN=${ADMIN_TOKEN:-$(openssl rand -hex 6)}
step() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }

step "1/6 Artifact Registry + Cloud Build (agent + game images)"
gcloud services enable artifactregistry.googleapis.com cloudbuild.googleapis.com compute.googleapis.com --project "$PROJECT"
gcloud artifacts repositories describe devfest --location "$REGION" --project "$PROJECT" >/dev/null 2>&1 || gcloud artifacts repositories create devfest --repository-format docker --location "$REGION" --project "$PROJECT"
gcloud builds submit --project "$PROJECT" --region "$REGION" --config cloudbuild.yaml --substitutions "_REPO=$REPO,_TAG=$TAG,_ATE_VERSION=$ATE_VERSION" .
DIGEST=$(gcloud artifacts docker images describe "$REPO/quest-agent:$TAG" --format 'value(image_summary.digest)')

step "2/6 WorkerPool (8 warm gVisor workers)"
WORKER_IMAGE=${WORKER_IMAGE:-$(kubectl get workerpools -A -o jsonpath='{.items[0].spec.workerImage}' 2>/dev/null || true)}
: "${WORKER_IMAGE:?set WORKER_IMAGE (copy from an installer-created WorkerPool)}"
sed "s|REPLACE_WITH_ATEWORKER_GVISOR_IMAGE|$WORKER_IMAGE|" k8s/workerpool.yaml | kubectl apply -f -
kubectl -n $A wait pod -l ate.dev/worker-pool=quest --for=condition=Ready --timeout=10m

step "3/6 atespace + ActorTemplate + golden snapshot"
kubectl ate create atespace $A 2>&1 | grep -v -i 'already exists' || true
sed "s|REPLACE_WITH_AGENT_IMAGE|$REPO/quest-agent@$DIGEST|" k8s/quest-template.yaml | kubectl ate create actor-template -f - || echo "   template exists (immutable)"
for i in $(seq 1 90); do kubectl ate get actor-template quest-agent -a $A | grep -q -E '[0-9a-f]{8}-[0-9a-f]{4}' && break; sleep 2; done

step "4/6 static IP + sslip.io domain + secrets"
gcloud compute addresses describe devfest-quest-ip --global --project "$PROJECT" >/dev/null 2>&1 || gcloud compute addresses create devfest-quest-ip --global --project "$PROJECT"
IP=$(gcloud compute addresses describe devfest-quest-ip --global --project "$PROJECT" --format 'value(address)'); export DOMAIN="${IP//./-}.sslip.io"
kubectl create namespace devfest-secrets --dry-run=client -o yaml | kubectl apply -f -
[[ -n "${GEMINI_API_KEY:-}" ]] && kubectl -n devfest-secrets create secret generic gemini-api-key --from-literal=key="$GEMINI_API_KEY" --dry-run=client -o yaml | kubectl apply -f -
kubectl -n $A create secret generic quest-admin --from-literal=token="$ADMIN_TOKEN" --dry-run=client -o yaml | kubectl apply -f -

step "5/6 game server + Cloud Load Balancing (Google-managed cert)"
envsubst < k8s/game.yaml | kubectl apply -f -
kubectl -n $A rollout status deploy/quest-game --timeout=5m

step "6/6 smoke test from inside the game Pod"
kubectl -n $A exec deploy/quest-game -- sh -c 'kubectl ate $KUBECTL_ATE_FLAGS get actor-template quest-agent -a devfest-quest' && echo "   control plane OK"
cat <<EOF

  Phones:      https://$DOMAIN/          (cert: 15-60 min the first time)
  Big screen:  https://$DOMAIN/screen?admin=$ADMIN_TOKEN
  Warm-up:     ./scripts/ctl.sh bots 150 && ./scripts/ctl.sh life on
EOF
