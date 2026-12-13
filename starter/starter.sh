#!/usr/bin/env bash
# starter.sh: a 3-minute, presenter-paced version of Christian Posta's
# "Repo Workbench" demo (KubeCon NA 2026 / the Agent Substrate book), run on the
# book's kind lab. Every command is printed, then runs when you press Enter.
#
#   cd substrate-book-src && ../starter/starter.sh        # after ./scripts/setup-kind.sh
#   ../starter/starter.sh creds                            # hand off to Christian's own credential demo
#   ../starter/starter.sh reset                            # delete the actors this script made
set -uo pipefail
NS=book-workbench; A=book-workbench
c() { printf '\n\033[1;32m$\033[0m \033[1m%s\033[0m' "$*"; read -r _; eval "$*"; }
say() { printf '\n\033[1;36m# %s\033[0m\n' "$*"; }
# The book's "kubectl exec bridge": ask the web app to advance one actor by one step.
advance() { kubectl exec -n $NS deploy/repo-workbench-webapp -- python3 -c '
import json, sys, urllib.request as u
r = u.Request("http://127.0.0.1/api/actors/" + sys.argv[1] + "/advance", data=json.dumps({"expectedStep": int(sys.argv[2])}).encode(), headers={"Content-Type": "application/json"})
s = json.load(u.urlopen(r, timeout=120)); print(s["actor"]["name"], "· step", s["currentStep"], "done · next:", s["nextStep"])' "$1" "$2"; }
export -f advance; export NS

case "${1:-run}" in
run)
  say "1 · Kubernetes runs the Workers: one warm gVisor worker Pod, nothing else"
  c "kubectl get pods -n $NS -l ate.dev/worker-pool=generic-worker"
  c "kubectl ate get workers -n $NS"

  say "2 · Substrate runs the Actors: two coding agents from one template"
  c "kubectl ate create actor repo-workbench-1 -a $A --template repo-workbench && kubectl ate create actor repo-workbench-2 -a $A --template repo-workbench"
  c "kubectl ate get actors -a $A"
  say "Both SUSPENDED. Still one Pod:"
  c "kubectl get pods -n $NS -l ate.dev/worker-pool=generic-worker --no-headers | wc -l"

  say "3 · Resume the first agent and let it work"
  c "kubectl ate resume actor repo-workbench-1 -a $A"
  c "advance repo-workbench-1 0 && advance repo-workbench-1 1"

  say "4 · Room for one: the second agent can't run right now"
  c "kubectl ate resume actor repo-workbench-2 -a $A   # expect ResourceExhausted"

  say "5 · Suspend the first, the second takes its place on the SAME worker"
  c "kubectl ate suspend actor repo-workbench-1 -a $A --mode sync"
  c "kubectl ate resume actor repo-workbench-2 -a $A && advance repo-workbench-2 0"
  c "kubectl ate get actors -a $A && kubectl ate get workers -n $NS"

  say "6 · Back to the first: it continues exactly where it stopped (memory + files)"
  c "kubectl ate suspend actor repo-workbench-2 -a $A --mode sync"
  c "advance repo-workbench-1 2    # the router resumes it: step 3, not step 1"
  say "Next: ../starter/starter.sh creds  (credential brokering, Christian's live-demo.sh)"
  ;;
creds)
  say "Christian's own presenter-paced credential brokering demo (resets the lab first)"
  c "./scripts/live-demo.sh"
  ;;
reset)
  kubectl ate delete actor repo-workbench-1 -a $A 2>/dev/null; kubectl ate delete actor repo-workbench-2 -a $A 2>/dev/null; echo reset ;;
*) sed -n '2,10p' "$0"; exit 1 ;;
esac
