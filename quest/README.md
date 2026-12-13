# DevFest Quest: the audience game, live on Agent Substrate on GKE

Inspired by the KubeCon NA 2026 keynote demo (Claude Managed Agents on Agent Substrate). Everyone scans the QR code and gets a **virtual self in a pixel-art DevFest Pune venue**. That virtual self is driven by **its own agent, a real Agent Substrate actor in a gVisor sandbox**. You give it interests and send it on missions:

| Mission | What the agent does |
|---|---|
| 🤝 Find my people | Swaps business cards with 3 people who share your interests |
| 📸 Selfie squad | Goes to the photo booth and takes 3 selfies |
| ☕ Chai run | Gets cutting chai and vada pav, then shares it in the lounge |
| 🎁 Swag hunt | Collects stickers from 4 sponsor booths |

While the avatar walks, **its agent is suspended**: 0 CPU, with its state (cards, selfies, plan) in a memory snapshot. When it arrives, or when another agent swaps cards with it (an A2A-style message in its inbox), the router resumes it in a few hundred ms. It decides the next move and goes back to sleep. The big screen shows the venue on the left and KubeCon-style live stats on the right:

- **Your agents:** live sessions, awake, asleep, in line (waiting for a worker), turns/s, on a mission
- **Agent Substrate:** activations/s, wake p50, agents per node ("N agents on a K-node GKE cluster")

Phones get their own pixel UI with the agent's status (asleep / waking / awake on worker …), its log ("Met Sneha. We talked Kubernetes…"), and the business cards, selfie polaroids, stickers and chai it has collected.

```
phones ─HTTPS─► Cloud Load Balancing ─► quest-game (GKE) ──► atenet-router ──► 8 gVisor workers × ~80 agents
big screen ◄─ SSE ─┘                       └─ kubectl ate create / suspend ─► ate-api-server · snapshots ─► Cloud Storage
                                                              (optional) atenet-egress ─► Gemini icebreakers, key injected
```

## Try it now (no cluster)

```bash
./scripts/ctl.sh local                                   # SIMULATED mode, port 8080
open "http://localhost:8080/screen?admin=devfest"         # big screen (F = full screen)
open http://localhost:8080/                               # a phone
curl -XPOST 'localhost:8080/api/admin/bots?n=200&token=devfest'
curl -XPOST 'localhost:8080/api/admin/bot-life?on=1&token=devfest'
```

`../docs/quest-replay.html` is a recorded mock run you can open offline.

## Live on GKE

1. Install Agent Substrate with the GKE installer. Under **Ingress clients**, include `spiffe://cluster.local/ns/devfest-quest/sa/quest-game`. Then resize `substrate-node-pool` to 8 nodes.
2. `PROJECT=… REGION=… GEMINI_API_KEY=… POD_CERT_SIGNER=… ./scripts/gke-up.sh` runs Cloud Build, then the WorkerPool, the template and its golden snapshot, the static IP with `<ip>.sslip.io`, a Google-managed cert, and the game Deployment.
3. **The day before**, wait for the cert, then rehearse with `./scripts/ctl.sh bots 1500` and `./scripts/ctl.sh rush`. Watch "IN LINE" and wake p50.
4. **On stage:** run `ctl.sh bots 150` and `ctl.sh life on` 10 minutes before. Open `/screen?admin=TOKEN` and press **Q** for the QR. Press **M** for "everyone on a mission" and **G** to turn on Gemini.

### Verify on your release (not tested against a live cluster)

- The same items as the fleet demo: the in-cluster `kubectl ate` auth (RBAC in `k8s/game.yaml`, or `KUBECTL_ATE_FLAGS=--token-file`), the pod-certificate signer and router CA for the router transport, the credential-provider grant, and the egress CA for the Gemini step.
- **Throughput.** Every turn ends with a `kubectl ate suspend` (CLI), throttled to 16 at a time. That comfortably handles ~30–60 activations/s, which is the size of this game. Raise `IDLE_MS` to suspend less often. For thousands of agents, call the ate-api-server API directly instead of the CLI.
- **Placement.** Resumes within 30 min prefer the same node (local snapshot cache).

**Fallback:** if the venue network fails, run `./scripts/ctl.sh local` on your laptop, which shows the SIMULATED badge. Or switch to the fleet tech demo (`../fleet-demo`).

**After:** `./scripts/ctl.sh reset`, then delete the Ingress and the static IP.
