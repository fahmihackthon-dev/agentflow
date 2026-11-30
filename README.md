# AgentFlow — Multi-Agent Task Orchestrator

> **One goal, three agents, one report.** Type a complex task and AgentFlow
> decomposes it, runs three specialist agents in parallel — **Researcher,
> Coder, Reviewer** — and merges their work into a single report you can
> export.

Built solo for the **Zyrelyx Global AI Hackathon 2026** (Devpost, AI agents /
multi-agent theme, deadline 7 Dec 2026 12:00 WIB, $15,000 single winner).

## Live demo

- App: `https://fahmihackthon-dev.github.io/agentflow/` *(after Pages is enabled — see PUSH.md)*
- Repo: `https://github.com/fahmihackthon-dev/agentflow`

## How it works

```
User task ──▶ Orchestrator (decompose) ──▶ Researcher ─┐
                                          Coder ───────┼▶ Merger ──▶ Merged report (.txt)
                                          Reviewer ────┘
```

1. **Orchestrator** — keyword-driven decomposition splits the task into
   6–7 subtasks (10 in Deep mode) and assigns each to the best agent.
   Three curated preset pipelines (market research, landing page, code
   review) plus a generic fallback for any other task.
2. **Agents run in parallel** — each agent works through its own queue
   with a live activity log and progress bar. Researcher gathers facts,
   Coder builds the deliverable, Reviewer checks quality and risks.
3. **Merger** — combines the three agents' outputs into one structured
   report with an orchestrator verdict and a recommended next step.

## Features

- 3 presets: 📊 Market research · 🌐 Build a landing page · 🔍 Code review
- Free-form tasks: any complex task gets a generic 6-subtask plan
- Deep mode: +3 extra subtasks (cross-check, polish, final quality gate)
- Live per-agent activity logs with timestamps and progress bars
- Merged report panel with **Export .txt** and **Copy to clipboard**
- Dark / light theme, responsive layout, fully offline

## Tech stack

Vanilla HTML + CSS + JavaScript. No build step, no backend, no API key,
no paid service. The three agents are a **deterministic in-browser
orchestration engine**, so the demo runs fully offline and is free forever.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Demo script (60 seconds)

1. Click **📊 Market research** preset → **Run Agents**.
2. Watch the plan appear, then the three agents' logs tick in parallel.
3. When all three show **done**, read the merged report and click
   **Export report (.txt)**.

## Rubric mapping (Zyrelyx)

| Criterion | How AgentFlow addresses it |
|---|---|
| AI agents / multi-agent | Three specialist agents with distinct roles, orchestrated in parallel |
| Innovation | Deterministic, offline multi-agent orchestration — no API key needed |
| Technical quality | Clean decomposition engine, async parallel execution, merged output |
| Impact | Turns a vague complex task into an actionable, reviewed plan in ~30 s |
| Presentation | Live logs, progress bars, exportable report |

## Files

- `index.html` — UI (mission input, plan, 3 agent cards, merged report)
- `styles.css` — dark/light theme, responsive grid
- `app.js` — orchestrator engine: `decompose()`, `runAgent()`, `mergeReport()`
- `PUSH.md` — how to create the repo, push, and enable GitHub Pages
