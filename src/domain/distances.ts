import type { ValidationCode } from './errors'

/** Supported race distances, in kilometers. */
export const RACE_DISTANCES = {
  '5K': 5,
  '10K': 10,
  HALF_MARATHON: 21.0975,
  MARATHON: 42.195,
} as const

export type RaceId = keyof typeof RACE_DISTANCES

export interface RaceOption {
  id: RaceId
  label: string
  km: number
}

export const RACE_OPTIONS: readonly RaceOption[] = [
  { id: '5K', label: '5K', km: RACE_DISTANCES['5K'] },
  { id: '10K', label: '10K', km: RACE_DISTANCES['10K'] },
  { id: 'HALF_MARATHON', label: 'Half Marathon', km: RACE_DISTANCES.HALF_MARATHON },
  { id: 'MARATHON', label: 'Marathon', km: RACE_DISTANCES.MARATHON },
]

/** What the distance selector holds: a preset race or a custom distance. */
export type DistanceSelection = RaceId | 'custom'

export function isDistanceSelection(value: unknown): value is DistanceSelection {
  return value === 'custom' || (typeof value === 'string' && Object.prototype.hasOwnProperty.call(RACE_DISTANCES, value))
}

/** Formats km for display: whole km as `5`, fractional ones with up to 4 decimals (`21.0975`). */
export function formatKm(km: number): string {
  return Number.isInteger(km) ? String(km) : String(Number(km.toFixed(4)))
}

/** Human label for a distance, e.g. `10K (10 km)`, `Half Marathon (21.0975 km)`, `Custom (15 km)`. */
export function describeDistance(selection: DistanceSelection, km: number): string {
  const label = selection === 'custom' ? 'Custom' : RACE_OPTIONS.find((r) => r.id === selection)!.label
  return `${label} (${formatKm(km)} km)`
}

/** Upper limit for a custom distance, in km (sanity check for typos). */
export const MAX_CUSTOM_DISTANCE_KM = 1000
/** Lower limit for a custom distance, in km (1 m, matching the input's 0.001 step). */
export const MIN_CUSTOM_DISTANCE_KM = 0.001

export interface DistanceValidationError {
  code: Extract<
    ValidationCode,
    'DISTANCE_REQUIRED' | 'DISTANCE_NOT_POSITIVE' | 'DISTANCE_TOO_SMALL' | 'DISTANCE_TOO_LARGE'
  >
  message: string
}

/** Validates a custom distance in km. Returns `null` when it is valid. */
export function validateCustomDistance(km: number | null): DistanceValidationError | null {
  if (km === null || Number.isNaN(km)) {
    return { code: 'DISTANCE_REQUIRED', message: 'Enter a distance in km.' }
  }
  if (km <= 0) {
    return { code: 'DISTANCE_NOT_POSITIVE', message: 'Distance must be greater than zero.' }
  }
  if (km < MIN_CUSTOM_DISTANCE_KM) {
    return { code: 'DISTANCE_TOO_SMALL', message: `Distance must be at least ${MIN_CUSTOM_DISTANCE_KM} km.` }
  }
  if (km > MAX_CUSTOM_DISTANCE_KM) {
    return { code: 'DISTANCE_TOO_LARGE', message: `Distance must be ${MAX_CUSTOM_DISTANCE_KM} km or less.` }
  }
  return null
}
