import { PaceError } from './errors'
import { calculatePace } from './pace'

export type Strategy = 'even' | 'negative'

/** Default for how much faster the second half is in a negative split, in %. */
export const DEFAULT_NEGATIVE_PERCENT = 2
/** Largest negative-split percentage the domain accepts. */
export const MAX_NEGATIVE_PERCENT = 10

/** Which half of the race a split belongs to (`mixed` = it contains the midpoint). */
export type RaceHalf = 'first' | 'second' | 'mixed'

export interface Split {
  /** 1-based row number. */
  index: number
  /** Kilometer mark where the split starts. */
  startKm: number
  /** Kilometer mark where the split ends (the last one may be fractional, e.g. 21.0975). */
  endKm: number
  /** Length of the split in km (1, except possibly the last one). */
  distanceKm: number
  /** Exact pace for this split, in seconds per km. */
  paceSecondsPerKm: number
  /** Split duration in whole seconds. Durations always add up to the rounded finish time. */
  durationSeconds: number
  /** Elapsed time at `endKm`, rounded to the nearest second. */
  cumulativeSeconds: number
  half: RaceHalf
}

/**
 * A final remainder shorter than this (0.5 m) is merged into the previous km instead of becoming
 * its own row. It absorbs floating-point noise and over-precise custom distances (e.g. 10.00001).
 */
export const MIN_PARTIAL_KM = 0.0005

/**
 * Builds a kilometer-by-kilometer split table.
 *
 * - `even`: every km at the average pace.
 * - `negative`: the race is split at its distance midpoint and the second half is run
 *   `negativePercent`% faster than the first (p₂ = p₁ · (1 − x/100)). The paces are solved so
 *   both halves add up exactly to `totalSeconds`. A km that contains the midpoint blends both paces.
 *
 * Cumulative times are the exact elapsed times rounded to the nearest second, and each split
 * duration is the difference between consecutive rounded cumulatives, so the durations always add
 * up to the finish time and the last cumulative equals it.
 *
 * @throws {PaceError} if the distance or time is invalid, or the percentage is outside 0–10.
 */
export function generateSplits(
  distanceKm: number,
  totalSeconds: number,
  strategy: Strategy,
  negativePercent: number = DEFAULT_NEGATIVE_PERCENT,
): Split[] {
  const { paceSecondsPerKm: averagePace } = calculatePace(distanceKm, totalSeconds)

  assertNegativePercent(negativePercent)

  const fraction = strategy === 'negative' ? negativePercent / 100 : 0
  const firstHalfPace = (2 * averagePace) / (2 - fraction)
  const secondHalfPace = firstHalfPace * (1 - fraction)
  const midpointKm = distanceKm / 2

  /** Exact elapsed seconds when reaching kilometer mark `km`. */
  const elapsedAt = (km: number): number =>
    km <= midpointKm ? km * firstHalfPace : midpointKm * firstHalfPace + (km - midpointKm) * secondHalfPace

  const splits: Split[] = []
  let startKm = 0
  let previousExact = 0
  let previousRounded = 0
  const finishRounded = Math.round(totalSeconds)

  for (const endKm of kilometerMarks(distanceKm)) {
    const isLast = endKm === distanceKm
    const exact = isLast ? totalSeconds : elapsedAt(endKm)
    const rounded = isLast ? finishRounded : Math.round(exact)
    const length = endKm - startKm

    splits.push({
      index: splits.length + 1,
      startKm,
      endKm,
      distanceKm: length,
      paceSecondsPerKm: (exact - previousExact) / length,
      durationSeconds: rounded - previousRounded,
      cumulativeSeconds: rounded,
      half: endKm <= midpointKm ? 'first' : startKm >= midpointKm ? 'second' : 'mixed',
    })

    startKm = endKm
    previousExact = exact
    previousRounded = rounded
  }

  return splits
}

/**
 * Checks a negative-split percentage (0–10). It is validated for both strategies so that bad
 * input is never silently ignored.
 * @throws {PaceError} with code `NEGATIVE_PERCENT_OUT_OF_RANGE`.
 */
export function assertNegativePercent(percent: number): void {
  if (!Number.isFinite(percent) || percent < 0 || percent > MAX_NEGATIVE_PERCENT) {
    throw new PaceError(
      'NEGATIVE_PERCENT_OUT_OF_RANGE',
      `Negative split must be between 0% and ${MAX_NEGATIVE_PERCENT}%.`,
    )
  }
}

/** Kilometer marks 1, 2, … up to the distance, ending exactly at `distanceKm`. */
function kilometerMarks(distanceKm: number): number[] {
  const whole = Math.floor(distanceKm + MIN_PARTIAL_KM)
  const marks: number[] = []
  for (let km = 1; km <= whole; km++) marks.push(km)
  if (marks.length === 0 || distanceKm - whole > MIN_PARTIAL_KM) {
    marks.push(distanceKm)
  } else {
    // Snap the last whole mark to the exact distance (e.g. 9.9999999999 or 10.0004).
    marks[marks.length - 1] = distanceKm
  }
  return marks
}
