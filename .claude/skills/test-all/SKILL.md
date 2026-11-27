---
name: test-all
description: Run the full PaceZone quality gate (TypeScript type-check, lint if configured, and the whole Vitest suite with coverage) and report whether the current branch is ready to merge into develop. Use it before merging any feature/* branch, after finishing a feature, or when the user says "test all", "run the tests" or "is this ready to merge".
---

# test-all: PaceZone quality gate

The project rules in `CLAUDE.md` say every feature must pass its Vitest tests before merging.
This skill is that gate.

## Steps

Run the steps in order from the repository root. Don't stop at the first failure: run every
step so the report is complete.

1. **Context**
   - `git branch --show-current` and `git status --short`.
   - Warn if the branch is `main` or `develop` (features belong on `feature/<name>`), or if there are uncommitted changes.

2. **Dependencies**
   - If `node_modules/` is missing, run `npm ci` (or `npm install` if there is no lockfile).

3. **Type-check**
   - Run `npm run type-check` if that script exists in `package.json`. Otherwise run `npx vue-tsc --noEmit`.

4. **Lint** (optional)
   - Run `npm run lint` only if that script exists. Otherwise mark it "skipped (not configured)".

5. **Unit tests + coverage**
   - Run `npx vitest run --coverage`. If the coverage provider isn't installed, run
     `npx vitest run` and note "coverage unavailable".

6. **Secrets sanity check**
   - Confirm `.env` is not tracked: `git ls-files .env` must print nothing.
   - Confirm `.gitignore` contains `.env`.

## Report

Reply with a short table, then the verdict:

| Check       | Result                     |
|-------------|----------------------------|
| Branch      | `feature/...`              |
| Type-check  | pass / fail (N errors)     |
| Lint        | pass / fail / skipped      |
| Tests       | X passed, Y failed         |
| Coverage    | statements % / branches %  |
| Secrets     | ok / problem               |

- For every failure, show the relevant error lines (file:line and message), not the whole log.
- Verdict:
  - **READY TO MERGE**: every check passes.
  - **NOT READY**: at least one check fails. List what to fix.

Never fix code, commit or merge as part of this skill. It only reports. Suggest the `tester`
agent for missing tests and the `code-reviewer` agent for a review.
