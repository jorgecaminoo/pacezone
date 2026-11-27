# PaceZone — MVP Scope

## Problem

Recreational runners often set a finish-time goal for a race (e.g. "sub-50 in the 10K") but
don't know what pace that means, how fast to run each kilometer, or how to spread the effort.
The most common result is going out too fast, slowing down hard in the second half and missing
the goal. Most existing calculators are cluttered or need an account, or they only give a single
average pace with no plan for each kilometer.

## Target user

An **amateur / recreational runner** preparing for a 5K, 10K, Half Marathon or Marathon who:

- Has a concrete target time but no coach.
- Wants a simple, fast, mobile-friendly tool to plan race day.
- Doesn't want to sign up, install anything or share personal data.

## Minimum moment of value

> The runner picks a distance, types a target time and **instantly** sees the target pace
> (min/km and km/h) plus a kilometer-by-kilometer split table they can follow on race day.

Everything runs 100% in the browser: no backend, no account, no network calls.

## User stories

### MVP

#### US-01 — Calculate target pace

**As a** recreational runner,
**I want** to choose a race distance and enter my target finish time,
**so that** I know the average pace (min/km) and speed (km/h) I need to hold.

Acceptance criteria:

- Distances available: 5K (5 km), 10K (10 km), Half Marathon (21.0975 km), Marathon (42.195 km).
- Target time entered as `hh:mm:ss` (hours optional for short distances).
- Output: pace formatted as `m:ss /km` and speed as `km/h` with 2 decimals.
- Invalid input (empty, zero, negative, non-numeric, minutes/seconds ≥ 60) shows a clear error
  message and does not compute a result.
- Results update without a page reload.

#### US-02 — Even Split strategy

**As a** runner,
**I want** a kilometer-by-kilometer plan where every kilometer is run at the same pace,
**so that** I can keep a steady effort for the whole race.

Acceptance criteria:

- One row per kilometer showing km number, split time and cumulative time.
- The final partial kilometer (e.g. 0.0975 km in the Half, 0.195 km in the Marathon) is shown
  as its own row with a proportional split.
- The final cumulative time equals the target time (rounding drift ≤ 1 second).

#### US-03 — Negative Split strategy

**As a** runner,
**I want** a plan where the second half is faster than the first,
**so that** I save energy early and finish strong.

Acceptance criteria:

- The user can set the difference between halves as a percentage (default 2%, allowed 0–10%).
- First-half kilometers are slower and second-half kilometers faster than the average pace.
- The total time still equals the target time (rounding drift ≤ 1 second).
- A percentage of 0% produces the same result as Even Split.
- Out-of-range percentages show a validation error.

### Backlog

#### US-04 — GPX elevation import

**As a** runner racing on a hilly course,
**I want** to upload the course GPX file,
**so that** the pace for each kilometer is adjusted for elevation gain and loss.

Notes: parse the GPX file in the browser, work out the elevation change for each kilometer and
apply a grade-adjusted pace model. Not part of the MVP.

## Out of scope (MVP)

- User accounts, authentication or cloud persistence.
- Any backend or external API.
- Heart-rate, power or training-plan features.
- Native mobile apps (the web app must be responsive instead).
