# PaceZone

Race-pace calculator and kilometer-by-kilometer pacing planner for recreational runners.

## What it is

PaceZone is a web app that helps recreational runners plan race day. You pick a distance
(5K, 10K, Half Marathon or Marathon), enter your target finish time, and PaceZone works out the
pace you need (min/km and km/h). It also builds a kilometer-by-kilometer pacing strategy you can
follow during the race.

It runs **100% in the browser**: no backend, no account, no data leaves your device.

See [`docs/mvp-scope.md`](docs/mvp-scope.md) for the full problem statement, target user and
user stories.

## Features

### MVP

- ✅ **Target pace calculator (US-01):** preset or custom distance; pace in `min/km` and speed in `km/h` from distance + target time, with input validation.
- ✅ **Split strategy and km breakdown (US-02):** toggle between **Even Split** (the same pace every km) and **Negative Split** (a faster second half, 1–5%). The table shows split pace, split time and cumulative `hh:mm:ss` for every km, including the final partial km (21.0975 / 42.195), and always adds up exactly to the target time.
- ✅ **Saved plans and copyable summary (US-03):** save race plans by name (e.g. "Santander 10K") in the browser's `localStorage`, then compare, load or delete them. **Copy race plan** puts a clean text summary with every split on the clipboard and shows a "Copied!" confirmation.
- Supported distances: 5K, 10K, Half Marathon (21.0975 km) and Marathon (42.195 km).
- Responsive, mobile-first UI.

### Backlog

- **GPX elevation import (US-04):** adjust the pace for each kilometer based on the course's elevation profile.

## How to run it

Requirements: Node.js 22.12+ (developed on Node 26) or Docker.

### Option A — DevContainer (recommended)

1. Install Docker and VS Code with the *Dev Containers* extension.
2. Open the folder and choose **Reopen in Container**.
3. Inside the container:

   ```bash
   npm install
   npm run dev
   ```

### Option B — Docker

```bash
docker compose up --build                      # dev server at http://localhost:5173
docker compose --profile prod up --build web   # production build via nginx at http://localhost:8080
```

### Option C — Local Node.js

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run build      # production build
npm run preview    # preview the production build
```

### Tests

```bash
npm test               # single run
npm run test:watch     # watch mode
npm run test:coverage  # with coverage report
npm run type-check     # vue-tsc type-check
```

### Environment variables

Copy `.env.example` to `.env` if any configuration is needed. Never commit `.env`.

### Deployment

The app is deployed on **Vercel**. `main` deploys to production, and other branches get preview
deployments.

## How it was built with AI

PaceZone is built with **Claude Code** as a pair-programming agent, following a documented,
rule-driven workflow:

- **`CLAUDE.md` / `AGENTS.md`:** give any AI agent the project context, stack, folder structure and mandatory working rules (Git flow, Conventional Commits, no secrets, tests required).
- **Specialized sub-agents** in `.claude/agents/`:
  - `code-reviewer`: reviews diffs for correctness, type safety, project rules and security before merging.
  - `tester`: writes and runs Vitest unit tests that cover normal cases, edge cases and errors.
- **Custom skill** `.claude/skills/test-all`: runs type-checking and the full test suite with coverage, then reports whether the branch is ready to merge.
- **Workflow:** first scope the MVP (`docs/mvp-scope.md`), then plan, get human approval, implement each user story on its own `feature/<name>` branch, test, review, and merge into `develop`.

A human approves every plan and every merge. The AI proposes, implements and verifies.

## Status and next steps

**Status:** the base project is in place. The Vue 3 + Vite + TypeScript + Tailwind skeleton,
the Vitest setup, Docker, the DevContainer and the Vercel config all build and pass tests.
The MVP is feature-complete: US-01 (pace calculator), US-02 (Even/Negative Split with km breakdown) and US-03 (saved plans and copyable summary) are implemented and fully unit-tested.

**Next steps:**

1. ~~Scaffold Vue 3 + Vite + TypeScript + Tailwind CSS + Vitest, Docker and the DevContainer.~~ Done.
2. ~~`feature/pace-calculator`: US-01.~~ Done.
3. ~~`feature/split-strategy`: US-02 (Even and Negative Split + km table).~~ Done.
4. ~~`feature/saved-plans`: US-03 (saved plans + copy race plan).~~ Done.
5. Deploy `main` to Vercel.
6. Backlog: `feature/gpx-elevation`, US-04.
