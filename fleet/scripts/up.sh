#!/usr/bin/env bash
# up.sh: put the fleet demo on a GKE cluster that already runs Agent Substrate.
#
# Prereqs: Agent Substrate on GKE installed with the official installer
#   curl -sSL https://raw.githubusercontent.com/ai-on-gke/substrate-gke/main/install.sh | bash
# then kubectl pointed at it (the installer prints `export KUBECONFIG=...`),
# kubectl-ate, gcloud, jq. Run from your laptop, not Cloud Shell.
#
#   PROJECT=my-proj REGION=us-west1 GEMINI_API_KEY=... ./scripts/up.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PROJECT:?set PROJECT}"
REGION=${REGION:-us-west1}
A=devfest-fleet
step() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }

step "1/6 Artifact Registry + Cloud Build: the agent image"
gcloud artifacts repositories describe devfest --location "$REGION" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud artifacts repositories create devfest --repository-format docker --location "$REGION" --project "$PROJECT"
TAG=v$(date +%m%d%H%M)
IMAGE="$REGION-docker.pkg.dev/$PROJECT/devfest/agent:$TAG"
gcloud builds submit --project "$PROJECT" --region "$REGION" --config cloudbuild.yaml --substitutions "_IMAGE=$IMAGE" .
DIGEST=$(gcloud artifacts docker images describe "$IMAGE" --format 'value(image_summary.digest)')
IMAGE_BY_DIGEST="$REGION-docker.pkg.dev/$PROJECT/devfest/agent@$DIGEST"   # templates pin images by digest
echo "   $IMAGE_BY_DIGEST"

step "2/6 WorkerPool: 8 warm gVisor workers"
WORKER_IMAGE=${WORKER_IMAGE:-$(kubectl get workerpools -A -o jsonpath='{.items[0].spec.workerImage}' 2>/dev/null || true)}
: "${WORKER_IMAGE:?no WorkerPool to copy workerImage from: install with --demo once, or set WORKER_IMAGE}"
sed "s|REPLACE_WITH_ATEWORKER_GVISOR_IMAGE|$WORKER_IMAGE|" k8s/workerpool.yaml | kubectl apply -f -
kubectl -n $A wait pod -l ate.dev/worker-pool=fleet --for=condition=Ready --timeout=10m
kubectl ate get workers -n $A

step "3/6 atespace + ActorTemplate + golden snapshot"
kubectl ate create atespace $A 2>&1 | grep -v -i 'already exists' || true
sed "s|REPLACE_WITH_AGENT_IMAGE|$IMAGE_BY_DIGEST|" k8s/agent-template.yaml | kubectl ate create actor-template -f - \
  || echo "   template exists (immutable): kubectl ate delete actor-template agent -a $A to replace it"
for i in $(seq 1 90); do kubectl ate get actor-template agent -a $A | grep -q -E '[0-9a-f]{8}-[0-9a-f]{4}' && break; sleep 2; done
kubectl ate get actor-template agent -a $A

step "4/6 Gemini key for the egress beat (the sandbox never sees it)"
kubectl create namespace devfest-secrets --dry-run=client -o yaml | kubectl apply -f -
if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  kubectl -n devfest-secrets create secret generic gemini-api-key --from-literal=key="$GEMINI_API_KEY" --dry-run=client -o yaml | kubectl apply -f -
fi
echo "   credential-provider grant (needs devfest-fleet -> devfest-secrets):"
kubectl get configmap k8s-credential-provider-namespace-policy -n ate-system -o jsonpath='{.data.namespace-policy\.yaml}' 2>/dev/null \
  || echo "   VERIFY: see docs/guides/egress-credential-injection, 'Enable it'"
echo

step "5/6 smoke test: state survives a suspend"
kubectl ate create actor smoke -a $A --template agent >/dev/null 2>&1 || true
kubectl ate proxy actor smoke 18080:80 -a $A >/dev/null 2>&1 & P=$!; trap 'kill $P 2>/dev/null || true' EXIT; sleep 3
curl -s -XPOST localhost:18080/; curl -s -XPOST localhost:18080/
kubectl ate suspend actor smoke -a $A --mode sync; sleep 3
curl -s -XPOST localhost:18080/
echo "   expect count 1, 2, then 3 with naps: 1 and the same boot id"
kubectl ate delete actor smoke -a $A >/dev/null

step "6/6 snapshot bucket (for the demo)"
BUCKET=$(gcloud storage buckets list --project "$PROJECT" --format 'value(name)' | grep -m1 '^ate-snapshots-' || true)
echo "   export BUCKET=$BUCKET"
echo; echo "Ready. Next: ./scripts/driver.sh   then   ./scripts/demo.sh 1"
