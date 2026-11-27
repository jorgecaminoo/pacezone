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

#### US-02 — Split strategy and kilometer breakdown

**As a** runner,
**I want** to choose between an Even Split or Negative Split strategy and view a
kilometer-by-kilometer split breakdown table,
**so that** I know my exact cumulative target time at every kilometer mark.

Acceptance criteria:

- Strategy toggle between **Even Split** (constant pace across all kilometers) and
  **Negative Split** (first half slightly slower, second half faster, adding up to the exact
  target finish time).
- For Negative Split, the user picks how much faster the second half is (1–5% in the UI,
  default 2%; the domain accepts 0–10% and rejects anything else). 0% gives the same result as
  Even Split.
- A clean, responsive table showing each kilometer mark, split pace (`m:ss /km`), split duration
  and cumulative elapsed time (`hh:mm:ss`).
- The final partial kilometer (0.0975 km in the Half, 0.195 km in the Marathon) is shown as its
  own row with a proportional split.
- No rounding drift: the split durations add up to the target time and the last cumulative
  time equals it exactly.

> US-02 originally covered only Even Split, and Negative Split was a separate US-03. The two
> were merged into this story when it was implemented.

#### US-03 — Saved race plans and copyable summary

**As a** runner,
**I want** to save my race plans in the browser and copy a formatted pace summary,
**so that** I can compare goals and keep my race-day splits handy.

Acceptance criteria:

- A name input and a **Save plan** button store the current race configuration (distance,
  target time, strategy and percentage) in `localStorage` under a custom name, e.g.
  "Santander 10K". Names are required, at most 40 characters. Saving again under the same name
  (ignoring case) updates that plan. Up to 50 plans are kept.
- A saved-plans list shows each plan's key stats (distance, target time, average pace, strategy,
  date saved) with **Load**, which restores it into the calculator, and **Delete**, which asks for
  confirmation inline.
- A one-click **Copy race plan** button copies a clean text summary (race name, distance, target
  time, average pace, strategy and every split) to the clipboard. It shows **"Copied!"** for
  2 seconds, or "Couldn't copy" if the browser refuses.
- Plans never leave the browser. If storage is unavailable (private mode, full, blocked), the app
  keeps plans for the session and shows a warning. Corrupt stored data is ignored, never crashes
  the app.

### Backlog

#### US-04 — GPX elevation import

**As a** runner racing on a hilly course,
**I want** to upload the course GPX file,
**so that** the pace for each kilometer is adjusted for elevation gain and loss.

Notes: parse the GPX file in the browser, work out the elevation change for each kilometer and
apply a grade-adjusted pace model. Not part of the MVP.

## Out of scope (MVP)

- User accounts, authentication or cloud persistence. Saved plans live only in the browser's
  `localStorage` and are not synced between devices.
- Any backend or external API.
- Heart-rate, power or training-plan features.
- Native mobile apps (the web app must be responsive instead).
