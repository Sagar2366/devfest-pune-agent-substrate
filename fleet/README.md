# Fleet demo: 250 actors on 8 warm Pods, live on GKE

You drive the demo from your laptop; the audience watches. It follows the ate.dev "see it run" demo and Christian Posta's KubeCon flow.

- **Left half of the screen:** a terminal running `scripts/demo.sh`. Each real `kubectl ate` / `gcloud` command is printed first and runs when you press Enter.
- **Right half:** the dashboard at `http://localhost:8080`, styled like ate.dev. It shows 250 actor squares, the atenet-router pill and 8 worker-Pod cards, plus live wake latency, activations per second, requests waiting at the router, 503s, and Pods used vs Pod-per-agent.

```
laptop ── kubectl ate (create / suspend / egress-policy) ──► ate-api-server ─┐
   │                                                                          │  GKE Standard 1.37+
   └─ fleet driver ── kubectl ate proxy ──► atenet-router ──► 8 gVisor workers (WorkerPool "fleet")
                                                               │ snapshots ──► Cloud Storage
                                                               └ egress ─────► atenet-egress ─► Gemini API (key injected)
```

## Files

| Path | What it is |
|---|---|
| `actor/server.js` | The agent image (same for all 250; names like `claude-40` are labels). `POST /` counter, `POST /turn` one agent turn, `POST /egress` Gemini with a placeholder key, `GET /secrets` |
| `driver/` | Fleet driver + dashboard. It acts as "the application": it sends turns through the router (which resumes the actor) and suspends each actor when its turn ends. Substrate on GKE never suspends on its own |
| `k8s/workerpool.yaml` | 8 gVisor workers, 1 CPU each: one active actor per worker, like ate.dev |
| `k8s/agent-template.yaml` | 1000 mCPU / 512 MiB, `SNAPSHOT_FIDELITY_MEMORY`, image pinned by digest |
| `k8s/egress-allow.yaml`, `k8s/egress-inject.yaml` | The two policies for the zero-trust beat |
| `cloudbuild.yaml` | Builds the image into Artifact Registry |
| `scripts/up.sh` | Cloud Build → WorkerPool → atespace → template + golden snapshot → Gemini Secret → smoke test |
| `scripts/driver.sh` | Starts the driver (`mock` for rehearsal: the dashboard shows SIMULATED) |
| `scripts/demo.sh` | The 7 beats |

## Setup (day before)

1. Install Substrate with the official GKE installer from your laptop. Choose Quickstart, and pick **Build from source** plus `--demo` once, so a WorkerPool exists to copy the worker image from. Then `export KUBECONFIG=…` as it prints.
2. Run `PROJECT=my-proj REGION=us-west1 GEMINI_API_KEY=… ./scripts/up.sh`. The smoke test must print count 1, 2, 3, with `naps: 1` and the same boot id on 3.
3. Grant the credential provider `{"atespace":"devfest-fleet","allowedNamespaces":["devfest-secrets"]}` (egress-credential-injection guide, "Enable it"). Then make the agent trust the egress CA for `https` rules (MITM trust-bundle guide): put it at `/etc/ate/egress-ca.pem` in the image.
4. Rehearse twice: `./scripts/driver.sh` in one terminal, then `./scripts/demo.sh all` in another.

## The beats (about 7 min)

| # | What | Wow |
|---|---|---|
| 1 | `kubectl get pods`, `kubectl ate get workers` | 8 warm Pods, 0 actors |
| 2 | Create 250 actors | 250 squares appear, Pod count still 8 |
| 3 | `counter-1`: count 1, 2, 3 → `suspend --mode sync` → snapshot URI and objects in **Cloud Storage** → curl again | count 4, `naps: 1`, same boot id |
| 4 | Traffic, then a burst of 40 | squares light up and fade like ate.dev; the router parks the burst; 503s stay at 0 |
| 5 | `kubectl patch workerpool … replicas: 12` | 4 new worker cards appear; capacity is a Kubernetes job |
| 6 | `claude-40` calls Gemini three times | NXDOMAIN → "API key not valid" (the placeholder reached Google) → a real reply; `/secrets` still finds nothing |
| 7 | Pause traffic, open Cloud Monitoring | the installer's Substrate dashboards |

If the network fails, play the ate.dev Claude Code multiplexing video (the hidden backup slide), or run `./scripts/driver.sh mock` and say it is simulated.

## Verify on your release

- The exact CLI verbs: `kubectl ate create atespace`, `create/delete egress-policy -f`, and `kubectl patch workerpool` (or `kubectl scale workerpool` if it has a scale subresource).
- The `-o json` paths the scripts read: `.status.state`, `.status.workerAssignment.workerPod`, `.status.snapshots[].durableSnapshot`.
- Within 30 minutes of a suspend, a resume prefers the same node (local snapshot cache). The worker Pod can still change, but don't promise a different node.
- The driver uses one `kubectl ate proxy` per recently used actor (`MAX_PROXIES=64`). With 8 active at a time that is plenty.

**After:** `./scripts/demo.sh reset`.
