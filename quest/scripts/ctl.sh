#!/usr/bin/env bash
# ctl.sh: stage controls for DevFest Quest (uses the public URL, works from your laptop).
#   export QUEST_URL=https://<ip>.sslip.io ADMIN_TOKEN=...
#   ./scripts/ctl.sh bots 150      # the "GDG crew" joins so the map is alive before the talk
#   ./scripts/ctl.sh life on|off   # crew keep going on missions by themselves
#   ./scripts/ctl.sh rush          # everyone idle goes on a mission (big wave of activations)
#   ./scripts/ctl.sh brain         # one EgressPolicy per agent: Gemini icebreakers, key injected
#   ./scripts/ctl.sh qr on|off · banner "text" · sleep (suspend all) · reset
#   ./scripts/ctl.sh local         # run the game on your laptop in SIMULATED mode
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" == local ]]; then TRANSPORT=mock exec node game/server.js; fi
: "${QUEST_URL:?export QUEST_URL=https://<ip>.sslip.io}"; : "${ADMIN_TOKEN:?export ADMIN_TOKEN=...}"
post() { curl -s -XPOST "$QUEST_URL/api/admin/$1?token=$ADMIN_TOKEN&${2:-}"; echo; }
case "${1:-}" in
  bots)   post bots "n=${2:-150}" ;;
  life)   post bot-life "on=$([[ ${2:-on} == off ]] && echo 0 || echo 1)" ;;
  rush)   post rush ;;
  brain)  post brain ;;
  qr)     post qr "show=$([[ ${2:-on} == off ]] && echo 0 || echo 1)" ;;
  banner) post banner "text=$(jq -rn --arg t "${2:-}" '$t|@uri')" ;;
  sleep)  post suspend-all ;;
  pods)   watch -n1 "kubectl get pods -n devfest-quest -l ate.dev/worker-pool=quest; kubectl ate get workers -n devfest-quest" ;;
  reset)  post reset ;;
  *) sed -n '2,10p' "$0"; exit 1 ;;
esac
