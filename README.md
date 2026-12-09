# ARGUS — Autonomous AI SRE Agent

**Hackathon Track:** Challenge 1 · Autonomous Systems (*Build an AI Agent That Gets Things Done*)

ARGUS is a self-adapting, multi-agent incident response operator monitoring a real Git-backed Node/Express commerce microservice (`/target/health`, `/target/orders`, `/target/checkout`). When production breaks at 2 AM—via a buggy Git commit, primary database deadlock, or corrupted JWT auth config—ARGUS correlates runtime stack traces with real `git log` / `git show` diffs, gates remediation by safety policy, executes Strategy A, and **self-adapts live to Strategy B** if Strategy A is sabotaged or blocked.

---

## Multi-Agent Autonomous Architecture

```mermaid
flowchart LR
  P[Canary Probe] --> W[Watcher Agent]
  W --> F[Forensic Agent: Logs + Git Diff]
  F --> G{Policy Safety Gate}
  G --> A[Healer Strategy A: Revert / Unlock]
  A -->|Sabotaged or Blocked| B[Self-Adapting Strategy B: Hotfix / Replica Failover]
  A -->|Success| V[Verifier Probes + Post-Mortem]
  B --> V
```

## Engineering Highlights Across Evaluation Criteria

1. **Code Quality:** Modular backend separation ([`server/index.mjs`](server/index.mjs), [`server/targetRoutes.mjs`](server/targetRoutes.mjs), [`server/pipeline.mjs`](server/pipeline.mjs), [`server/canaryWorker.mjs`](server/canaryWorker.mjs), [`server/gitTarget.mjs`](server/gitTarget.mjs), [`server/validators.mjs`](server/validators.mjs)) with strict TypeScript frontend (`tsc --noEmit`).
2. **Security:** Shell-free `execFileSync` Git calls with strict SHA regex validation (`validateGitSha`), strict input validation (`validateCheckoutPayload`, `validateSettingsPayload`), secret log redaction, CORS allowlist, `64kb` body cap, security HTTP headers (`nosniff`, `DENY`, `no-referrer`), and `x-goog-api-key` header transmission (never URL query params).
3. **Efficiency:** File `mtimeMs` caching on target pricing/auth/DB modules and Git commit history so steady-state probes run in-memory without spawning redundant `git` child processes, plus `React.memo` on heavy telemetry views and zero-polling Server-Sent Events (`/api/stream`).
4. **Testing:** Unit, integration, and UI accessibility tests using Vitest + V8 coverage (`npm run test:coverage`).
5. **Accessibility:** Skip-to-main link, semantic landmarks, `role="status"` live regions, WAI-ARIA `tablist`/`tabpanel` with keyboard arrow navigation, Escape-closable `aria-modal` dialog, `prefers-reduced-motion` support, and visible `:focus-visible` outlines.
6. **Problem Alignment:** Directly proves multi-step autonomous tool execution, decision gating, and live mid-flight self-adaptation under chaos/sabotage.

---

## Quick Start

```bash
npm install
npm run dev
```

Open **`http://localhost:5173/`** (or double-click `START_ARGUS.bat` on Windows).

### Verification Commands

```bash
npm run typecheck
npm test
npm run test:coverage
npm run build
```

## Cloud Deployment

- **Google Cloud Run (Full-Stack Node + Real Git Repo):** Uses the included `Dockerfile` (`PORT=8080`), serving `dist/` and all `/api/*` + `/target/*` endpoints from a single container.
- **Vercel / Netlify:** Uses `vercel.json` / `netlify.toml` (`npm run build` -> `dist/`), automatically running ARGUS in interactive edge sandbox mode when hosted statically.


