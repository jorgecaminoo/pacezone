# PaceZone

Race-pace calculator and kilometer-by-kilometer pacing planner for recreational runners.

**Live app:** https://pacezone.vercel.app · **Release:** `v0.1.0`

## What it is

**The problem.** Recreational runners usually set a finish-time goal for a race ("sub-50 in the
10K", "a 3:30 marathon") but don't know what pace that means, how fast each kilometer should be,
or how to spread the effort. The classic result is going out too fast, fading in the second half
and missing the goal. Most calculators are cluttered, need an account, or give one average pace
with no plan for each kilometer.

**Target user.** Recreational road runners preparing for a 5K, 10K, Half Marathon or Marathon who
have a time goal but no coach, and who want a quick, private, mobile-friendly tool for race day.

**Minimum moment of value.** Pick a distance, type a target time, and **instantly** see the pace
you need (min/km and km/h) plus a kilometer-by-kilometer split table you can follow on race day.

PaceZone runs **100% in the browser**: no backend, no account, and your data never leaves your
device. See [`docs/mvp-scope.md`](docs/mvp-scope.md) for the full scope and acceptance criteria.

## Features

### MVP (v0.1.0): completed

- ✅ **US-01 · Target pace calculator.**
  - Choose 5K, 10K, Half Marathon (21.0975 km), Marathon (42.195 km) or a custom distance, then enter hours, minutes and seconds.
  - Pace (`m:ss /km`) and speed (`km/h`) update as you type.
  - Clear validation messages for zero, negative, out-of-range or non-numeric input.
- ✅ **US-02 · Split strategy and km breakdown.**
  - Choose **Even Split** (same pace every km) or **Negative Split** (second half 1–5% faster).
  - A responsive table shows split pace, split time and cumulative `hh:mm:ss` for every km, including the fractional final km (21.0975 / 42.195).
  - The splits always add up **exactly** to the target time.
- ✅ **US-03 · Saved plans and copyable summary.**
  - Save race plans by name (e.g. "Santander 10K") in the browser's `localStorage`.
  - Compare them by their key stats, load one back into the calculator, or delete it.
  - **Copy race plan** puts a clean text summary (distance, target time, average pace, strategy and every split) on the clipboard and shows a **"Copied!"** confirmation.
- Responsive, mobile-first UI with accessible forms (labels, `aria-invalid`, live regions, keyboard focus handling).

### Backlog

- **US-04 · GPX route upload with elevation-adjusted splits.** Upload the course's GPX file. PaceZone works out the elevation gain and loss for each kilometer and adjusts each split's target pace for the hills, keeping the same finish time.

## How to run it

### Live production app

👉 **https://pacezone.vercel.app**: deployed on Vercel from the `main` branch. Nothing to install.

### Local setup (Node.js)

Requirements: **Node.js 22.12+** (developed on Node 26) and npm.

```bash
git clone https://github.com/jorgecaminoo/pacezone.git
cd pacezone
npm install
npm run dev        # dev server at http://localhost:5173
npm test           # run the full Vitest suite once
```

Other useful scripts:

```bash
npm run build          # type-check (vue-tsc) + production build to dist/
npm run preview        # serve the production build locally
npm run test:watch     # Vitest in watch mode
npm run test:coverage  # tests with a v8 coverage report
npm run type-check     # vue-tsc only
```

> **Windows / PowerShell:** if `npm` fails with *"running scripts is disabled on this system"*,
> allow locally created scripts for your user once, then open a new terminal:
>
> ```powershell
> Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
> ```

### DevContainer (recommended for a reproducible environment)

1. Install **Docker Desktop** and **VS Code** with the *Dev Containers* extension.
2. Open the project folder and choose **Dev Containers: Reopen in Container**.
3. The container (Debian + Node 26) runs `npm ci` for you. Then:

   ```bash
   npm run dev   # port 5173 is forwarded and opens in your browser
   npm test
   ```

### Docker / Docker Compose

```bash
docker compose up --build                      # dev server with hot reload → http://localhost:5173
docker compose --profile prod up --build web   # tested production build served by nginx → http://localhost:8080
```

The multi-stage [`Dockerfile`](Dockerfile) has three stages:
- `dev`: Vite dev server.
- `build`: runs `npm test`, then `npm run build`.
- `prod`: serves `dist/` with nginx and an SPA fallback.

### Environment variables

None are required. To customize, copy `.env.example` to `.env`; `.env` is git-ignored and must never be committed. Anything prefixed `VITE_` is bundled into the client and is public, so never put secrets there.

## How it was built with AI

PaceZone was built with **Claude Code** as an AI pair programmer, inside a written set of rules. The AI proposes, implements and verifies. **A human approves every plan and every merge.**

### The rule files and tooling

- **[`CLAUDE.md`](CLAUDE.md) / [`AGENTS.md`](AGENTS.md):** the same project brief for Claude Code and for any other agent (Codex, Cursor, Copilot…). They cover:
  - the stack and folder structure
  - coding conventions (pure domain logic in `src/domain/`, times stored in seconds, no `any`)
  - four mandatory rules: the Git flow (`main` → `develop` → `feature/<name>`), Conventional Commits, no hardcoded secrets with DevContainer/Docker, and Vitest tests (normal, edge and error cases) passing before every merge.
- **Specialized agents** in [`.claude/agents/`](.claude/agents/):
  - [`code-reviewer`](.claude/agents/code-reviewer.md): a **read-only** reviewer. It checks the pace math, rounding, types, accessibility, the project rules and security, then reports findings by severity with a merge verdict.
  - [`tester`](.claude/agents/tester.md): writes and runs Vitest tests for a feature. It may only edit `tests/` and must report real bugs instead of hiding them.
- **Custom skill [`/test-all`](.claude/skills/test-all/SKILL.md):** the quality gate. It runs the type-check, lint (if configured), the full Vitest suite with coverage and a check that `.env` isn't tracked, then answers **READY TO MERGE** or **NOT READY**.

### The iterative loop (one loop per user story)

1. **Scope:** write the problem, target user and stories in `docs/mvp-scope.md` before any code.
2. **Prompt with acceptance criteria:** ask for one story and require a plan first.
3. **Plan and approve:** Claude creates `feature/<name>` from `develop`, lists every file it will touch and the behaviour decisions, then **waits for human approval**.
4. **Implement:** domain logic first, then composables, then components, with Vitest tests covering normal, edge and error cases.
5. **Verify:** `npm test`, `npm run build`, and clicking through the real app in a browser (desktop and mobile widths).
6. **Review:** the `code-reviewer` agent reviews the diff, and every real finding is fixed and covered by a new test.
7. **Ship:** two Conventional Commits per story (`feat(...)` + `test(...)`), push the feature branch, and merge into `develop` with `--no-ff` **only on human approval**. Releases go `develop` → `main`.

The test suite grew with each story: **6 → 154 → 370 → 524 tests**.

### A real feature prompt we used (US-01)

```text
I want to build US-01:
As a runner, I want to select a race distance (5K, 10K, Half Marathon, Marathon) and enter my
target finish time, so that I can immediately calculate my required average pace (min/km) and
speed (km/h).

Acceptance criteria:
- Modern, clean sports dashboard UI using Tailwind CSS.
- Preset distance selector buttons using the existing domain constants (5K, 10K, Half Marathon
  21.0975 km, Marathon 42.195 km) plus an option to enter a custom distance in km.
- Target finish time inputs (hours, minutes, seconds) with clear validation messages if time or
  distance is zero or negative.
- Real-time calculation displaying the required average pace (formatted as mm:ss /km) and average
  speed (km/h).

Create a `feature/pace-calculator` branch from `develop`. Before writing any code, explain your
plan and which files you will touch, and wait for my approval.
```

### Real technical hurdles we solved

- **TypeScript 7 broke the type-check, so we pinned TypeScript 6.0.3.**
  - **What happened:** the first scaffold installed the latest TypeScript (7.0.2). Tests passed, but `npm run build` crashed in `vue-tsc` with `ERR_PACKAGE_PATH_NOT_EXPORTED: Package subpath './lib/tsc' is not defined`.
  - **Why:** `vue-tsc` 3.3 (through `@volar/typescript`) requires `typescript <7`, and TS 7's new native compiler no longer exposes the JavaScript API it relies on.
  - **Fix:** pin `typescript@6.0.3` exactly in `package.json`. Everything else stays on its latest version.
- **PowerShell blocked npm on Windows, so we enabled RemoteSigned.**
  - **What happened:** after installing Node.js, `npm` commands failed in PowerShell. On Windows `npm` runs through an `npm.ps1` script, and the default execution policy refuses to run scripts.
  - **Fix:** `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`. Local scripts run, downloaded scripts still need a signature, and only the current user is affected.
- **Bugs the review loop caught before they shipped:**
  - Typing `3e` in a number field made the browser report an empty value, which was treated as 0 h and showed a wrong pace with no warning. Invalid input is now reported as an error.
  - The split table pushed the page wider than a 375 px phone screen. Fixed in the grid layout.
  - Saved plans could be lost in two ways: a second open tab could overwrite them, and a later save could overwrite stored data the app couldn't read. Every write now re-reads storage first, and unreadable data is backed up before anything could overwrite it.

## Status and next steps

### Current status: MVP v0.1.0 ✅

- **US-01, US-02 and US-03 are complete**, merged through `develop` and released on `main` as tag **`v0.1.0`**.
- **Deployed on Vercel:** https://pacezone.vercel.app.
- **524 passing Vitest tests** in 18 files: 100% statement, line and function coverage, 99% branch coverage. `vue-tsc` and `vite build` are clean.
- No secrets in Git history. `.env` is git-ignored and only `.env.example` is versioned.

### Roadmap for v0.2.0

1. **US-04 · GPX route upload with elevation-adjusted splits:** parse the GPX file in the browser and apply a grade-adjusted pace model to each km.
2. **Miles and min/mile:** a unit toggle for runners outside metric countries.
3. **Race-day exports:** a printable pace band (wristband) and a CSV export of the splits.
4. **Installable PWA:** works offline at the start line, with no signal needed.
5. **Spanish translation (i18n)** and a **dark mode**.
6. **Quality automation:** GitHub Actions running `/test-all` on every pull request, plus Playwright end-to-end tests against the Vercel preview deployments.
