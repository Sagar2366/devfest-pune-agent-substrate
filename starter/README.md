# Starter demo: Christian Posta's Repo Workbench

This is the first demo, before the game. It shows the core Agent Substrate features with **real coding agents**, exactly as Christian Posta (Solo.io) showed them at KubeCon NA 2026 in [*Pods Are Not Enough for AI Agents, Meet Agent Substrate*](https://youtu.be/gzga1kARmxI).

The demo is **Christian's, not ours.** It lives in [`solo-io/substrate-book-src`](https://github.com/solo-io/substrate-book-src), the companion repo for his book *Agent Substrate: From Pods to Sandboxes* (Apache-2.0). This folder only adds `starter.sh`, a 3-minute presenter-paced cut of it.

The tutorials on [ate.dev](https://ate.dev/docs/tutorials/) are a different set: the **Agent Substrate project's official tutorials** (Counter, Interactive Sandbox, Jupyter, Multi-Template, Request Parking, Pluggable Egress, Claude Code Multiplexing). The ~250-actors-on-8-Pods video on ate.dev is the project's demo too.

## Why use it as the starter

- **It's the clearest story:** one worker Pod, two coding agents, "room for one". Suspend one and the other takes its place. The first one comes back exactly where it stopped. Then credential brokering: the agent only ever sends `placeholder`.
- **No cloud and no venue internet needed.** It runs on a kind cluster on your laptop. After setup it needs no network at all, so it's the safest possible opener.
- **It has a browser UI** ("New run", "Next step", "Suspend") that reads well on a projector, plus CLI commands for credibility.

## Setup (the day before, about 20 min)

You need Docker (running), git, kind, Helm, kubectl, curl, jq, openssl and shasum. On Windows, use WSL2.

```bash
git clone https://github.com/solo-io/substrate-book-src.git
cd substrate-book-src
./scripts/setup-kind.sh                    # wait for "Setup complete"
export PATH="$PWD/.bin:$PATH"
kubectl config use-context kind-book-workbench
kubectl ate --version                      # v1.0.0
./scripts/verify-example.sh                # optional end-to-end check
```

## On stage (about 3 min, plus 2 min for credentials)

Use two terminals.

```bash
# terminal 1: the browser UI for the audience, at http://localhost:8080
./scripts/open-workbench.sh

# terminal 2: the paced CLI walkthrough (press Enter for each command)
../devfest-pune-agent-substrate/starter/starter.sh            # beats 1-6 below
../devfest-pune-agent-substrate/starter/starter.sh creds       # Christian's live-demo.sh: no policy -> 401 -> injected token -> actor JWT
../devfest-pune-agent-substrate/starter/starter.sh reset
```

| Beat | What the audience sees |
|---|---|
| 1 | One warm gVisor worker Pod and an empty worker |
| 2 | Two actors created, both SUSPENDED, still **one** Pod |
| 3 | The first agent resumes and works through steps (inspect repo, reproduce the failure) |
| 4 | The second can't resume: `ResourceExhausted`, room for one |
| 5 | Suspend the first (sync), and the second runs on the **same** worker |
| 6 | Call the first again: the router resumes it at **step 3, not step 1**. Its memory and files survived. |
| creds | No egress policy → DNS refused. Hostname allowed → 401 with `placeholder`. Injected token → 201. Actor JWT → the service knows *which* agent opened the PR. |

If you prefer clicking, every beat is also in the UI: **New run** twice, **Next step**, **Suspend**, **Resume & next step**, **Publish report**.

## Prefer to stay on GKE?

The GKE installer's `--demo` flag installs the project's **Counter** tutorial, which makes a 1-minute starter on the real cluster:

```bash
kubectl ate create actor my-counter-1 -a ate-demo-counter --template counter
kubectl ate proxy actor my-counter-1 -a ate-demo-counter &
curl -X POST localhost:8000        # count: 1
kubectl ate suspend actor my-counter-1 -a ate-demo-counter
curl -X POST localhost:8000        # count: 2, memory survived the suspend
```

For parking, scaling and egress on GKE, use our `fleet/` demo, which follows the same flow on 250 actors.

## Credits
Repo Workbench, its scripts and its UI are © Solo.io / Christian Posta, under Apache-2.0. Please credit them on the slide (the deck does).
