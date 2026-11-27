import { PaceError } from './errors'

export interface PaceResult {
  /** Average pace, in seconds per kilometer. */
  paceSecondsPerKm: number
  /** Average speed, in km/h. */
  speedKmh: number
}

/**
 * Calculates the average pace and speed needed to cover `distanceKm` in `totalSeconds`.
 * @throws {PaceError} if the distance or time is not a finite number greater than zero.
 */
export function calculatePace(distanceKm: number, totalSeconds: number): PaceResult {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    throw new PaceError('DISTANCE_NOT_POSITIVE', 'Distance must be greater than zero.')
  }
  if (!Number.isFinite(totalSeconds)) {
    throw new PaceError('TIME_INVALID', 'Finish time must be a valid number.')
  }
  if (totalSeconds < 0) {
    throw new PaceError('TIME_NEGATIVE', 'Finish time must be greater than zero.')
  }
  if (totalSeconds === 0) {
    throw new PaceError('TIME_ZERO', 'Finish time must be greater than zero.')
  }

  return {
    paceSecondsPerKm: totalSeconds / distanceKm,
    speedKmh: distanceKm / (totalSeconds / 3600),
  }
}

/**
 * Formats a pace in seconds/km as `m:ss`, rounded to the nearest second.
 * Rounding happens on the total so the seconds part is never `60` (e.g. 299.6 → `5:00`).
 * @throws {PaceError} if the pace is negative or not finite.
 */
export function formatPace(paceSecondsPerKm: number): string {
  if (!Number.isFinite(paceSecondsPerKm) || paceSecondsPerKm < 0) {
    throw new PaceError('INVALID_PACE', 'Pace must be a non-negative number.')
  }
  const total = Math.round(paceSecondsPerKm)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * Formats a speed in km/h with two decimals.
 * @throws {PaceError} if the speed is negative or not finite.
 */
export function formatSpeed(speedKmh: number): string {
  if (!Number.isFinite(speedKmh) || speedKmh < 0) {
    throw new PaceError('INVALID_SPEED', 'Speed must be a non-negative number.')
  }
  return speedKmh.toFixed(2)
}
