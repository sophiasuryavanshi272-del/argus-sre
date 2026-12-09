# ARGUS — Autonomous AI SRE Agent (90-Second Judge Demo Script)

**Challenge:** Challenge 1 · Autonomous Systems (*Build an AI Agent That Gets Things Done*)
**One-Line Pitch:** *"When production crashes at 2 AM, engineers waste 45 minutes jumping between error logs, Git commits, and server dashboards. ARGUS is an autonomous multi-agent SRE that monitors live traffic, correlates stack traces to exact Git commits, heals production in seconds—and even self-adapts mid-flight if its first fix fails."*

---

## 1. Quick Launch
- Double-click **`START_ARGUS.bat`** (opens `http://localhost:5173` automatically).
- Works 100% locally with **zero API keys required** (optional Gemini API key button is in the top bar).

---

## 2. The Winning 90-Second In-Person Demo

### Step 1 — Show It's Real (15 sec)
- Point at **Live HTTP Traffic** & **Blast Radius**: *"This is a real running Node microservice and real Git repository (`target-repo/`) serving live `/target/health`, `/target/orders`, and `/target/checkout` requests every second."*

### Step 2 — Let the Judge Break Production (25 sec)
- Tell the judge: *"Click **1. Deploy Bad Git Commit** — or **2. Trigger Primary DB Deadlock**."*
- Real `500` / `503` errors flood the live traffic stream and turn the endpoints RED while `/target/health` stays isolated GREEN.
- Point at the **Multi-Agent Automation Pipeline** lighting up:
  - **Watcher Agent** catches the spike → **Forensic Agent** runs `git log`/`git show` and highlights the exact broken line in **Forensic Root Cause & Git Diffs** → **Healer Agent** reverts and verifies `200 OK` in ~5–8 seconds!

### Step 3 — The Top-10 "Self-Adapting" Moment (35 sec)
- Now click **`⚡ Sabotage Strategy A (Force Self-Adaptation)`** (so it turns glowing orange/red **ARMED**), and click **1. Deploy Bad Git Commit** (or **Trigger DB Deadlock**) again!
- Watch judges lean in:
  - Strategy A tries `git revert` (or lock kill) → **gets blocked (`FAILED`)**.
  - Instead of getting stuck, **Node 5B (`Self-Adapting Strategy B`)** lights up automatically, switches strategy (commits a null-safe hotfix patch / fails over to `pg-replica-eu-west` with circuit breaker), verifies 3 live `200 OK` probes, and brings production back online!

### Step 4 — Enterprise Guardrails & ROI (15 sec)
- Point to the top bar & Post-Mortem tab:
  - **Policy Toggle (`Autonomous` vs `Approval Required`)** answers *"What if AI shouldn't touch prod without approval?"*
  - **Revenue Protected (`$ Saved`)**, **Incident Memory (Fast-Path)**, and **Auto-Generated `.md` Post-Mortem + Slack Alert** complete the real-world workflow.

