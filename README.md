# Idle by Design: Agent Substrate on GKE demos

The live demos from the DevFest Pune 2026 talk **"Idle by Design: Running Millions of AI Agents on GKE with Agent Substrate"**.

Agents spend most of their time waiting on models, tools and people. [Agent Substrate](https://github.com/agent-substrate/substrate) suspends idle agents to a snapshot and resumes them in a few hundred milliseconds onto a small pool of warm worker Pods. These demos make that visible.

| | **DevFest Quest** (`quest/`) | **Fleet** (`fleet/`) |
|---|---|---|
| What it is | An audience game. Everyone scans a QR code and gets an AI agent that walks a pixel-art venue, meets people and collects cards, selfies, stickers and chai. | A presenter-driven tech demo in the style of ate.dev's "see it run": 250 actors on 8 warm worker Pods. You run real `kubectl ate` commands on the left; a dashboard sits on the right. |
| Who drives it | The audience (phones) | You (terminal) |
| Shows | Hundreds of agents asleep vs awake, activations/s, agents per node, request parking, A2A-style wake on message, optional Gemini with an injected key | Create 250 actors with zero new Pods, suspend and resume with the snapshot in Cloud Storage, parking under a burst, scaling the WorkerPool, egress deny → allow → credential injection |
| Needs at the venue | Phones on the internet, plus a public HTTPS URL (Cloud Load Balancing) | Only your laptop's connection to the cluster |
| Wow factor | ⭐⭐⭐ | ⭐⭐ |
| Risk | Higher (Wi-Fi, a public endpoint) | Lower |

**Running order on stage (about 8 min):**
1. **Starter (3 min):** [`starter/`](starter/README.md), Christian Posta's Repo Workbench on a kind cluster on your laptop. Two coding agents share one worker, suspend and resume, and credentials are brokered. It needs no internet, so it's the safest opener.
2. **DevFest Quest (5 min):** the audience plays on GKE. This is the wow moment.
3. **Fleet** is the fallback if the venue Wi-Fi can't carry phones. It only needs your laptop and the cluster.

Quest and Fleet both have an offline **SIMULATED** mode for rehearsal.

---

## Try both on your laptop in 1 minute (no cluster)

You only need **Node.js 18+**: no `npm install`, and no dependencies.

```bash
git clone https://github.com/<you>/devfest-pune-agent-substrate.git
cd devfest-pune-agent-substrate

make quest-local      # http://localhost:8080/screen?admin=devfest (big screen) · http://localhost:8080/ (phone)
make quest-bots       # in a 2nd terminal: 200 simulated players who go on missions by themselves

make fleet-local      # http://localhost:8081/  then press C (create), Space (traffic), B (burst)
```

In SIMULATED mode the game logic is real: the same agent "brain" runs in-process, with snapshot semantics, warm workers and request parking. The badge says **SIMULATED** so you never pass it off as live. To try it on your phone, open `http://<your-laptop-ip>:8080/` on the same Wi-Fi.

There are also no-install previews: open `docs/quest-replay.html` or `docs/fleet-replay.html` in a browser.

---

## Run it for real on GKE

### 1. Install Agent Substrate on GKE (once)
Run this from your laptop, not Cloud Shell. You need `gcloud` with `gke-gcloud-auth-plugin`, `kubectl`, Go, git, make, Docker with buildx, `jq`, `envsubst` and `openssl`.

```bash
gcloud auth login && gcloud auth application-default login
gcloud config set project YOUR_PROJECT
gcloud auth configure-docker us-west1-docker.pkg.dev

curl -sSL https://raw.githubusercontent.com/ai-on-gke/substrate-gke/main/install.sh | bash -s -- --demo
```

At the installer prompts:
- **Setup track:** Quickstart.
- **Images:** Build from source. `--demo` also deploys the Counter demo; the scripts copy its worker image.
- **Cluster:** create a new one (`substrate-test`, in zone `us-west1-c`).
- **Ingress clients:** `spiffe://cluster.local/ns/devfest-quest/sa/quest-game`, which the game needs.

Then:
```bash
export KUBECONFIG=...            # the line the installer prints
kubectl get pods -n ate-system   # all Running
# install the kubectl ate plugin: GKE docs, "Install the kubectl ate plugin"
gcloud container clusters resize substrate-test --node-pool substrate-node-pool --num-nodes 8 --zone us-west1-c
```

### 2a. DevFest Quest on GKE
```bash
kubectl get deploy -n ate-system -o yaml | grep -B2 -A8 podCertificate   # copy signerName
kubectl get configmap -n ate-system | grep -i -E 'ca|trust'              # router CA ConfigMap name

cd quest
PROJECT=YOUR_PROJECT REGION=us-west1 GEMINI_API_KEY=... \
POD_CERT_SIGNER=<signerName> ROUTER_CA_CONFIGMAP=<name> ./scripts/gke-up.sh
```
It prints the phone URL (`https://<ip>.sslip.io`), the big-screen URL and an admin token. The Google-managed certificate takes 15–60 minutes the first time:
```bash
kubectl -n devfest-quest describe managedcertificate quest   # wait for Active
export QUEST_URL=https://<ip>.sslip.io ADMIN_TOKEN=<token>
./scripts/ctl.sh bots 1500 && ./scripts/ctl.sh rush        # rehearse under load, then: ./scripts/ctl.sh reset
```
Details: [`quest/README.md`](quest/README.md) · How it plays, in plain words: [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md)

### 2b. Fleet on GKE
```bash
cd fleet
PROJECT=YOUR_PROJECT REGION=us-west1 GEMINI_API_KEY=... ./scripts/up.sh   # image, WorkerPool, template, smoke test
./scripts/driver.sh            # dashboard on http://localhost:8080
./scripts/demo.sh 1            # ... 7, one beat at a time
```
Details: [`fleet/README.md`](fleet/README.md)

### Gemini (optional, both demos)
Agents call the Gemini API with the literal key `placeholder`; Substrate's egress gateway injects the real key from a Secret. Two one-time steps:
- Grant the atespace (`devfest-quest` or `devfest-fleet`) the `devfest-secrets` namespace in the credential provider ("Enable it" in Substrate's egress credential injection guide).
- Make the agent trust the egress CA for `https` rules (Substrate's MITM trust-bundle guide).

---

## Stage controls (Quest)

| Key / command | What happens |
|---|---|
| `Q` on the big screen | QR on or off |
| `F` | full screen |
| `M` or `ctl.sh rush` | every idle agent goes on a mission: a wave of activations |
| `G` or `ctl.sh brain` | Gemini icebreakers on (one EgressPolicy per agent) |
| `ctl.sh bots 150` + `ctl.sh life on` | fill the venue before the talk |
| `ctl.sh reset` | delete every agent afterwards |

---

## Repository layout

```
starter/    3-minute paced cut of Christian Posta's Repo Workbench (runs on github.com/solo-io/substrate-book-src)
quest/      DevFest Quest: actor/ (the agent, runs in each sandbox) · game/ (server, map, phone + screen UI) · k8s/ · scripts/
fleet/      Fleet demo:    actor/ · driver/ (the "application" + dashboard) · k8s/ · scripts/
slides/     DevFest-Pune-Idle-by-Design-v5.pptx (Morph transitions; play in PowerPoint) · src/ to rebuild it
docs/       GAME_DESIGN.md (plain-words design + run of show) · offline replays
```

## Known limits and things to verify on your release

These demos were built against Agent Substrate v1.0 docs and tested in SIMULATED mode. Check these on your own cluster before relying on them:

- **In-cluster `kubectl ate` auth** for the Quest game server: the RBAC is in `quest/k8s/game.yaml`, or set `KUBECTL_ATE_FLAGS=--token-file=…`.
- **Router transport:** check the pod-certificate signer and router CA. If they block you, redeploy with `TRANSPORT=proxy`.
- **CLI verbs:** `kubectl ate create atespace`, `create/delete egress-policy -f -`, and `kubectl patch workerpool`.
- **Throughput:** suspends go through the `kubectl ate` CLI (throttled), which is plenty for a room of a few thousand. Beyond that, call the ate-api-server API directly.
- **Placement:** resumes within 30 minutes of a suspend prefer the same node (local snapshot cache).

## Cleanup
```bash
(cd quest && ./scripts/ctl.sh reset); kubectl delete ns devfest-quest devfest-fleet devfest-secrets
gcloud compute addresses delete devfest-quest-ip --global
gcloud container clusters delete substrate-test --zone us-west1-c
```

## Credits
- [Agent Substrate](https://github.com/agent-substrate/substrate) (CNCF Sandbox). Yolo the octopus is by Nan Hockin (CC-BY-4.0; see `NOTICE`).
- Starter demo: Repo Workbench by Christian Posta / Solo.io ([substrate-book-src](https://github.com/solo-io/substrate-book-src), Apache-2.0).
- Demo ideas from the ate.dev "see it run" demo, Christian Posta's KubeCon NA 2026 talk, and the KubeCon NA 2026 keynote game.
- QR codes by [qrcodejs](https://github.com/davidshimjs/qrcodejs) (MIT).

Licensed under Apache-2.0.
