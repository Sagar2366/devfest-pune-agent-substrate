#!/usr/bin/env bash
# demo.sh: the live demo, one beat at a time. Each command is printed, then run
# when you press Enter, so the audience reads it before it happens.
#   ./scripts/demo.sh 1   ... 6       (or ./scripts/demo.sh all)
# Keep the dashboard (http://localhost:8080) on the other half of the screen.
set -uo pipefail
cd "$(dirname "$0")/.."
A=devfest-fleet; D=http://localhost:8080
BUCKET=${BUCKET:-$(gcloud storage buckets list --format 'value(name)' 2>/dev/null | grep -m1 '^ate-snapshots-')}
c() { printf '\n\033[1;32m$\033[0m \033[1m%s\033[0m' "$*"; read -r _; eval "$*"; }
say() { printf '\n\033[1;36m# %s\033[0m\n' "$*"; }
cleanup() { jobs -p | xargs -r kill 2>/dev/null; }
trap cleanup EXIT

beat1() { say "1 · The Kubernetes side: 8 warm worker Pods, nothing else"
  c "kubectl get pods -n $A -l ate.dev/worker-pool=fleet"
  c "kubectl ate get workers -n $A"; }

beat2() { say "2 · 250 actors. Watch the Pod count."
  c "curl -s -XPOST $D/api/create?n=250 && sleep 8"
  c "kubectl ate get actors -a $A | head -6"
  c "kubectl ate get actors -a $A -o json | jq -r '.. | .state? // empty' | sort | uniq -c"
  c "kubectl get pods -n $A -l ate.dev/worker-pool=fleet --no-headers | wc -l"; }

beat3() { say "3 · One actor up close: state survives suspend, snapshot lands in Cloud Storage"
  kubectl ate proxy actor counter-1 8000:80 -a $A >/dev/null 2>&1 & sleep 3
  c "curl -s -XPOST localhost:8000/ && curl -s -XPOST localhost:8000/ && curl -s -XPOST localhost:8000/"
  c "kubectl ate get actor counter-1 -a $A -o json | jq '{state: .status.state, workerPod: .status.workerAssignment.workerPod}'"
  c "kubectl ate suspend actor counter-1 -a $A --mode sync"
  c "kubectl ate get actor counter-1 -a $A -o json | jq '.status.snapshots | max_by(.generation) | {fidelity, state: .durableSnapshot.state, uri: .durableSnapshot.object.snapshotUri}'"
  [[ -n "$BUCKET" ]] && c "gcloud storage ls -r gs://$BUCKET/atespaces/$A/actors/ | head -8"
  c "curl -s -XPOST localhost:8000/    # the router resumes it on request"
  c "kubectl ate get actor counter-1 -a $A -o json | jq '{state: .status.state, workerPod: .status.workerAssignment.workerPod}'"; }

beat4() { say "4 · Traffic: agent turns arrive, actors wake, work, suspend. Then a burst: request parking."
  c "curl -s -XPOST '$D/api/run?rate=2.5'"
  say "watch the dashboard for ~40 s, then:"
  c "curl -s -XPOST '$D/api/burst?n=40'    # 40 at once, 8 workers: the router parks the rest"; }

beat5() { say "5 · More capacity is a Kubernetes job: scale the WorkerPool"
  c "kubectl patch workerpool fleet -n $A --type merge -p '{\"spec\":{\"replicas\":12}}'"
  c "kubectl get pods -n $A -l ate.dev/worker-pool=fleet -w & sleep 25; kill %%"; }

beat6() { say "6 · Zero trust: one actor, three tries at the Gemini API"
  kubectl ate proxy actor claude-40 8001:80 -a $A >/dev/null 2>&1 & sleep 3
  c "curl -s -XPOST localhost:8001/egress    # no EgressPolicy: DNS says NXDOMAIN"
  c "kubectl ate create egress-policy claude-40 -a $A -f k8s/egress-allow.yaml"
  c "sleep 5; curl -s -XPOST localhost:8001/egress    # allowed, but the actor only has 'placeholder'"
  c "kubectl ate delete egress-policy claude-40 -a $A && kubectl ate create egress-policy claude-40 -a $A -f k8s/egress-inject.yaml"
  c "sleep 5; curl -s -XPOST localhost:8001/egress -d '{\"prompt\":\"Say hello to DevFest Pune in 10 words\"}'"
  c "curl -s localhost:8001/secrets    # and inside the sandbox: still nothing to steal"; }

beat7() { say "7 · Finale: what Google Cloud sees"
  c "curl -s -XPOST $D/api/pause"
  echo "  Cloud Monitoring → Dashboards → the Agent Substrate dashboards the installer created (routing latency, snapshot size)"; }

case "${1:-}" in
  1|2|3|4|5|6|7) "beat$1" ;;
  all) for b in 1 2 3 4 5 6 7; do "beat$b"; done ;;
  reset) curl -s -XPOST $D/api/reset; kubectl patch workerpool fleet -n $A --type merge -p '{"spec":{"replicas":8}}'
         kubectl ate delete egress-policy claude-40 -a $A 2>/dev/null; echo reset ;;
  *) sed -n '2,6p' "$0"; exit 1 ;;
esac
