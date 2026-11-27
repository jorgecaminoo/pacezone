# AGENTS.md — PaceZone

Guidance for AI coding agents (Codex, Cursor, Copilot, Claude, etc.) working in this repository.
`CLAUDE.md` holds the same rules for Claude Code. Keep both files in sync.

## Project

**PaceZone** is a web app for recreational runners. It calculates the target race pace
(min/km and km/h) from a distance and a target time, and builds kilometer-by-kilometer pacing
strategies (**Even Split** and **Negative Split**) for 5K, 10K, Half Marathon (21.0975 km) and
Marathon (42.195 km). It runs **100% in the browser**: no backend, no accounts, no external APIs.

Scope and user stories: [`docs/mvp-scope.md`](docs/mvp-scope.md).
MVP = US-01, US-02 (Even and Negative Split) and US-03 (saved plans in localStorage + copy summary). US-04 (GPX elevation import) is backlog. Don't implement it unless asked.

## Stack

- **Vue 3** (Composition API, `<script setup lang="ts">`)
- **Vite**
- **TypeScript** (strict mode)
- **Tailwind CSS**
- **Vitest** (+ `@vue/test-utils` for components)
- **Docker** + **DevContainer** for the development environment
- **Vercel** for deployment

## Folder structure (target)

```
pacezone/
├── .claude/
│   ├── agents/            # code-reviewer.md, tester.md
│   └── skills/test-all/   # SKILL.md
├── .devcontainer/         # devcontainer.json
├── docker/                # nginx.conf for the production image
├── docs/                  # mvp-scope.md and other docs
├── public/
├── src/
│   ├── domain/            # Pure TS pace logic (no Vue): distances, time parsing/formatting, pace, splits
│   ├── composables/       # Vue composables wrapping domain logic
│   ├── components/        # Vue SFCs (forms, split tables)
│   ├── App.vue
│   └── main.ts
├── tests/
│   └── unit/              # Vitest specs, mirroring src/ (e.g. tests/unit/domain/pace.spec.ts)
├── .env.example
├── Dockerfile             # dev / build / prod (nginx) stages
├── docker-compose.yml     # app (dev, :5173) and web (prod profile, :8080)
├── vercel.json            # Vite framework, output dist/
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

## Mandatory working rules

### 1. Git workflow

- `main` = **production** (deployed to Vercel). Never commit to it directly.
- `develop` = **integration**. All features merge here first.
- Each feature goes in its own `feature/<name>` branch **created from `develop`**
  (e.g. `feature/pace-calculator`, `feature/even-split`).
- Merge `feature/*` → `develop` only after tests pass and review. Merge `develop` → `main` to release.
- Never force-push to `main` or `develop`.

### 2. Conventional Commits

Every commit message must follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(optional scope): <short imperative description>
```

Allowed types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.
Examples: `feat(pace): calculate min/km from target time`, `test(splits): cover partial final km`.

### 3. Environment and secrets

- Develop with the **DevContainer** (`.devcontainer/`) or **Docker** (`Dockerfile`) so the environment is the same everywhere.
- **Never hardcode secrets**: no API keys, tokens or credentials in source code.
- `.env` must be listed in `.gitignore`. `.env.example` (placeholder values only) is versioned.
- Client-exposed variables must use the `VITE_` prefix. Assume anything in the bundle is public.

### 4. Tests are required

- **Every feature needs Vitest unit tests** covering:
  - **Normal cases:** typical inputs for every distance.
  - **Edge cases:** final partial kilometer, very fast or very slow times, 0% negative split, rounding drift.
  - **Errors:** invalid or empty time strings, zero or negative values, out-of-range percentages.
- All tests (and the type-check) **must pass before merging** into `develop`. Use the `test-all` skill.

## Coding conventions

- Keep the pace math in `src/domain/` as **pure, framework-free functions**. Components only render and collect input.
- Store times internally as **seconds (number)**. Format only at the UI edge.
- Distances in kilometers as constants (`5`, `10`, `21.0975`, `42.195`).
- Validation functions return typed results or throw typed errors. Don't fail silently.
- No `any`. Prefer explicit return types on exported functions.
- Mobile-first Tailwind. Accessible forms (labels, `aria-invalid`, error text).

## AI tooling in this repo

- `.claude/agents/code-reviewer.md`: review a diff before merging.
- `.claude/agents/tester.md`: write and run Vitest tests for a feature.
- `.claude/skills/test-all/SKILL.md`: run the type-check, the full test suite and coverage, and report whether the branch can merge.

Always show a plan and wait for human approval before large changes.
