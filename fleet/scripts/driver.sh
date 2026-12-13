#!/usr/bin/env bash
# driver.sh: start the fleet driver + dashboard on your laptop.
#   ./scripts/driver.sh          live, against your GKE cluster (kubectl ate proxy transport)
#   ./scripts/driver.sh mock     rehearsal only: the dashboard shows SIMULATED
# Dashboard: http://localhost:8080/   keys: C create · Space run/pause · B burst · S suspend all · F full screen
set -euo pipefail
cd "$(dirname "$0")/.."
export TRANSPORT=${1:-proxy}
ulimit -n 65536 2>/dev/null || true
[[ $TRANSPORT == mock ]] || kubectl ate get actor-template agent -a devfest-fleet >/dev/null
exec node driver/server.js
