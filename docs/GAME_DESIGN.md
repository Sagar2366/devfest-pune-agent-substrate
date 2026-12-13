# DevFest Quest: how the game works, in plain words

## For the audience (what they see)

1. **Scan** the QR on the big screen. A web page opens on the phone. There's no app and no login.
2. **Join** by typing your name, shuffling your pixel look and picking up to 3 interests. Your little character appears at the **ENTRANCE** on the big screen, with your name above it.
3. **Pick a mission.** You get four big buttons:
   - 🤝 **Find my people:** swap business cards with 3 people who share your interests
   - 📸 **Selfie squad:** take 3 selfies at the photo booth
   - ☕ **Chai run:** get cutting chai and vada pav, then share it in the lounge
   - 🎁 **Swag hunt:** collect 4 stickers from the sponsor booths
4. **Watch.** Your agent does the mission *by itself*. On the big screen your character walks around and meets people. On your phone you see:
   - its status: 💤 *asleep* / ↻ *waking up* / ⚡ *awake*
   - what it says, e.g. "Siddharth, a fellow Kubernetes fan! Card?"
   - what it has collected: cards, selfie polaroids, stickers, chai
5. **Mission complete 🎉.** Pick another one. The best collectors appear in **TOP NETWORKERS** on the big screen.

A full round of one mission takes about 20–60 seconds, so people can play several rounds during the demo.

## What the big screen shows

```
┌──────────────────────────── venue map ───────────────────────────┐┌── stats ───────────────┐
│ MAIN HALL 33   WORKSHOP A 26   WORKSHOP B 0                      ││ DEVFEST PUNE '26   LIVE │
│                SPONSOR BOOTHS 28 (Cloud Android Flutter …)       ││ YOUR AGENTS            │
│ PHOTO BOOTH 24  COMMUNITY LOUNGE (Yolo)   GDG HELP DESK          ││  LIVE SESSIONS   250   │
│ CHAI & VADA PAV 29   SWAG DESK          ENTRANCE                 ││  ⚡ AWAKE 56 💤 ASLEEP 194│
│        [ QR · SCAN TO JOIN ]                                     ││  IN LINE 0             │
└──────────────────────────────────────────────────────────────────┘│  TURNS/S · ON A MISSION │
 legend: green ring = awake · blue = waking · z = asleep · orange    │ AGENT SUBSTRATE        │
 name = on a mission                                                 │  ACTIVATIONS/S · P50   │
                                                                     │  AGENTS PER NODE       │
                                                                     │ TOP NETWORKERS · feed  │
                                                                     └────────────────────────┘
```

The point the audience should notice: **most characters have a "z" over them.** Their agents are suspended, using no CPU, while hundreds of people play on just 8 worker Pods.

## What's really happening (for the tech part of the talk)

| Moment in the game | What Agent Substrate does |
|---|---|
| You press JOIN | `kubectl ate create actor` makes your agent from the template. The first request boots it from the **golden snapshot** (~300 ms). |
| Your agent decides a move ("go meet Siddharth") | That request is a **turn**. It goes through **atenet-router**, which **resumes** the actor onto a free warm worker. |
| Your character is walking | The game server **suspends** your agent: memory and files go to a snapshot, 0 CPU. Walking is just animation. |
| It arrives, or someone swaps cards with *you* | The event lands in your agent's **inbox** and wakes it, like an A2A push notification. |
| Everyone presses a mission at once | Lots of resumes at the same time. If all workers are busy, the router **parks** requests ("IN LINE") instead of failing. |
| Presenter presses **G** | Each agent gets an **EgressPolicy** for Gemini. It now writes its own icebreakers while sending only the word "placeholder"; the egress gateway injects the real key. |

The cards, selfies and plan live **only in the agent's RAM**. They survive every nap because the template uses **MEMORY snapshots**. The "boot id" on the phone never changes, which shows the agent was restored, not restarted.

## Run of show (about 7 minutes)

1. **10 minutes before the talk:** `ctl.sh bots 150` and `ctl.sh life on`, so the "GDG crew" fill the venue and look alive.
2. **Demo starts:** show the big screen (`/screen?admin=TOKEN`, then **F**, then **Q** for the QR). Say: "Phones out. Scan, pick your interests, join."
3. Wait for LIVE SESSIONS to climb (~1 min). Read out the number.
4. "Now send your agent on a mission." Point at AWAKE vs ASLEEP and at the z's.
5. Press **M** (everyone on a mission): ACTIVATIONS/S jumps, IN LINE may blip, wake p50 stays ~300 ms.
6. Press **G** (Gemini on): icebreakers on phones start with 🧠. Explain credential injection in one sentence.
7. Close on the panel: "**N agents on an 8-node GKE cluster**." Optional: `kubectl get pods` in a terminal still shows 8 workers.

## If something breaks

- Phones can't connect (venue Wi-Fi): carry on with the bots only. The map still moves, and you narrate.
- The cluster is down: `./scripts/ctl.sh local` on your laptop shows the same game marked **SIMULATED**.
- Both fail: unhide the backup video slide, or switch to the fleet tech demo.
