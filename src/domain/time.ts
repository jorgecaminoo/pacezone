import { PaceError, type ValidationCode } from './errors'

/** Upper limit for the hours field (sanity check for typos such as 9999 h). */
export const MAX_HOURS = 99

/** A finish time split into its parts. Each part must be a non-negative integer. */
export interface TimeParts {
  hours: number
  minutes: number
  seconds: number
}

export interface TimeValidationError {
  field: 'hours' | 'minutes' | 'seconds' | 'total'
  code: ValidationCode
  message: string
}

/** Converts time parts to total seconds. Does not validate. */
export function toTotalSeconds({ hours, minutes, seconds }: TimeParts): number {
  return hours * 3600 + minutes * 60 + seconds
}

/**
 * Validates a finish time. Returns an empty array when the time is valid.
 * Rules: every part is a finite, non-negative integer; hours are 0–99; minutes and
 * seconds are 0–59; the total time is greater than zero.
 */
export function validateTime(parts: TimeParts): TimeValidationError[] {
  const errors: TimeValidationError[] = []
  const fields = ['hours', 'minutes', 'seconds'] as const

  for (const field of fields) {
    const value = parts[field]
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
      errors.push({ field, code: 'TIME_NOT_INTEGER', message: `Enter whole ${field}.` })
    } else if (value < 0) {
      errors.push({ field, code: 'TIME_NEGATIVE', message: `${capitalize(field)} can't be negative.` })
    }
  }

  if (Number.isInteger(parts.hours) && parts.hours > MAX_HOURS) {
    errors.push({ field: 'hours', code: 'HOURS_OUT_OF_RANGE', message: `Hours must be between 0 and ${MAX_HOURS}.` })
  }
  if (Number.isInteger(parts.minutes) && parts.minutes >= 60) {
    errors.push({ field: 'minutes', code: 'MINUTES_OUT_OF_RANGE', message: 'Minutes must be between 0 and 59.' })
  }
  if (Number.isInteger(parts.seconds) && parts.seconds >= 60) {
    errors.push({ field: 'seconds', code: 'SECONDS_OUT_OF_RANGE', message: 'Seconds must be between 0 and 59.' })
  }

  if (errors.length === 0 && toTotalSeconds(parts) === 0) {
    errors.push({ field: 'total', code: 'TIME_ZERO', message: 'Finish time must be greater than zero.' })
  }

  return errors
}

/**
 * Formats a duration in seconds, rounded to the nearest second.
 * - `clock` (default): always `hh:mm:ss`, e.g. `00:05:00`, `03:30:00`, `27:46:40`.
 * - `compact`: `m:ss` under an hour (`5:00`), `h:mm:ss` from one hour (`1:02:03`).
 * @throws {PaceError} if the duration is negative or not finite.
 */
export function formatDuration(totalSeconds: number, style: 'clock' | 'compact' = 'clock'): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    throw new PaceError('INVALID_DURATION', 'Duration must be a non-negative number.')
  }
  const rounded = Math.round(totalSeconds)
  const hours = Math.floor(rounded / 3600)
  const minutes = Math.floor((rounded % 3600) / 60)
  const seconds = rounded % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')

  if (style === 'clock') return `${String(hours).padStart(2, '0')}:${mm}:${ss}`
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${minutes}:${ss}`
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
