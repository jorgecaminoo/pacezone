import {
  RACE_DISTANCES,
  describeDistance,
  formatKm,
  isDistanceSelection,
  validateCustomDistance,
  type DistanceSelection,
} from './distances'
import type { ValidationCode } from './errors'
import { calculatePace, formatPace, formatSpeed } from './pace'
import { MAX_NEGATIVE_PERCENT, type Split, type Strategy } from './splits'
import { formatDuration, toTotalSeconds, validateTime } from './time'

/** Longest allowed plan name, in characters (after trimming). */
export const MAX_PLAN_NAME_LENGTH = 40
/** Most plans kept in the browser. */
export const MAX_SAVED_PLANS = 50
/** Version of the stored JSON format. Bump it when `SavedPlan` changes shape. */
export const PLANS_STORAGE_VERSION = 1

/** The calculator inputs a plan stores. Results are recalculated when a plan is loaded. */
export interface PlanConfig {
  selection: DistanceSelection
  customKm: number | null
  hours: number | null
  minutes: number | null
  seconds: number | null
  strategy: Strategy
  negativePercent: number
}

export interface SavedPlan extends PlanConfig {
  id: string
  name: string
  /** ISO 8601 timestamp of the last save. */
  savedAt: string
}

export interface PlanError {
  code: Extract<ValidationCode, 'PLAN_NAME_REQUIRED' | 'PLAN_NAME_TOO_LONG' | 'PLAN_INVALID' | 'PLAN_LIMIT_REACHED'>
  message: string
}

/**
 * Normalizes a plan name for storage: Unicode NFC (so "Café" typed two ways is one name),
 * trimmed, with inner whitespace runs collapsed to one space.
 */
export function normalizePlanName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ')
}

/** Key used to match plans by name: normalized and case-insensitive. */
export function planNameKey(name: string): string {
  return normalizePlanName(name).toLowerCase()
}

/** Validates a plan name (after normalizing). Returns `null` when it is valid. */
export function validatePlanName(name: string): PlanError | null {
  const normalized = normalizePlanName(name)
  if (normalized === '') return { code: 'PLAN_NAME_REQUIRED', message: 'Give your race plan a name.' }
  if (normalized.length > MAX_PLAN_NAME_LENGTH) {
    return { code: 'PLAN_NAME_TOO_LONG', message: `Use ${MAX_PLAN_NAME_LENGTH} characters or fewer.` }
  }
  return null
}

/** Distance in km for a config, or `null` if its custom distance is invalid. */
export function configDistanceKm(config: Pick<PlanConfig, 'selection' | 'customKm'>): number | null {
  if (config.selection !== 'custom') return RACE_DISTANCES[config.selection]
  return validateCustomDistance(config.customKm) ? null : config.customKm
}

/** Total target time in seconds for a config (blank fields count as 0). */
export function configTotalSeconds(config: Pick<PlanConfig, 'hours' | 'minutes' | 'seconds'>): number {
  return toTotalSeconds({ hours: config.hours ?? 0, minutes: config.minutes ?? 0, seconds: config.seconds ?? 0 })
}

/** True when a config describes a race the calculator can compute. */
export function isValidPlanConfig(config: PlanConfig): boolean {
  if (!isDistanceSelection(config.selection) || configDistanceKm(config) === null) return false
  const parts = { hours: config.hours ?? 0, minutes: config.minutes ?? 0, seconds: config.seconds ?? 0 }
  if (validateTime(parts).length > 0) return false
  if (config.strategy !== 'even' && config.strategy !== 'negative') return false
  const p = config.negativePercent
  return Number.isFinite(p) && p >= 0 && p <= MAX_NEGATIVE_PERCENT
}

const isNullableNumber = (v: unknown): v is number | null => v === null || typeof v === 'number'

/** Parses one stored entry, or returns `null` if it is malformed or invalid. */
function parsePlan(value: unknown): SavedPlan | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || v.id === '') return null
  if (typeof v.name !== 'string' || validatePlanName(v.name)) return null
  if (typeof v.savedAt !== 'string' || Number.isNaN(Date.parse(v.savedAt))) return null
  if (!isDistanceSelection(v.selection)) return null
  if (![v.customKm, v.hours, v.minutes, v.seconds].every(isNullableNumber)) return null
  if (typeof v.negativePercent !== 'number') return null

  const plan: SavedPlan = {
    id: v.id,
    name: normalizePlanName(v.name),
    savedAt: v.savedAt,
    selection: v.selection,
    // A preset plan has no custom distance; drop any stray value so it never resurfaces.
    customKm: v.selection === 'custom' ? (v.customKm as number | null) : null,
    hours: v.hours as number | null,
    minutes: v.minutes as number | null,
    seconds: v.seconds as number | null,
    strategy: v.strategy as Strategy,
    negativePercent: v.negativePercent,
  }
  return isValidPlanConfig(plan) ? plan : null
}

export interface StoredPlansResult {
  plans: SavedPlan[]
  /** Entries that were skipped: invalid, duplicate id or name, or over the limit. */
  discarded: number
  /** True when data exists but can't be read at all (corrupt JSON, other version, wrong shape). */
  unreadable: boolean
}

/**
 * Reads the JSON stored in the browser. Never throws. Invalid entries are skipped so one bad
 * plan doesn't lose the rest, duplicates (same id, or same name ignoring case) keep the first
 * occurrence, and the result reports what was dropped so callers can avoid overwriting it.
 */
export function readStoredPlans(raw: string | null): StoredPlansResult {
  const unreadable: StoredPlansResult = { plans: [], discarded: 0, unreadable: true }
  if (raw === null) return { plans: [], discarded: 0, unreadable: false }
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return unreadable
  }
  if (typeof data !== 'object' || data === null) return unreadable
  const { version, plans: entries } = data as { version?: unknown; plans?: unknown }
  if (version !== PLANS_STORAGE_VERSION || !Array.isArray(entries)) return unreadable

  const ids = new Set<string>()
  const names = new Set<string>()
  const plans: SavedPlan[] = []
  for (const entry of entries) {
    const plan = parsePlan(entry)
    if (!plan || ids.has(plan.id) || names.has(planNameKey(plan.name)) || plans.length >= MAX_SAVED_PLANS) continue
    ids.add(plan.id)
    names.add(planNameKey(plan.name))
    plans.push(plan)
  }
  return { plans, discarded: entries.length - plans.length, unreadable: false }
}

/** Convenience wrapper: just the valid plans. */
export function parseStoredPlans(raw: string | null): SavedPlan[] {
  return readStoredPlans(raw).plans
}

/** Serializes plans for storage. */
export function serializePlans(plans: readonly SavedPlan[]): string {
  return JSON.stringify({ version: PLANS_STORAGE_VERSION, plans })
}

/** Human label for a strategy, e.g. `Even split` or `Negative split (2%)`. */
export function describeStrategy(strategy: Strategy, negativePercent: number): string {
  return strategy === 'even' ? 'Even split' : `Negative split (${negativePercent}%)`
}

export interface PlanStats {
  distance: string
  targetTime: string
  pace: string
  strategy: string
}

/** Key stats shown for a saved plan. Assumes the plan is valid (as `parseStoredPlans` guarantees). */
export function describePlan(plan: PlanConfig): PlanStats {
  const km = configDistanceKm(plan)!
  const seconds = configTotalSeconds(plan)
  return {
    distance: describeDistance(plan.selection, km),
    targetTime: formatDuration(seconds),
    pace: `${formatPace(calculatePace(km, seconds).paceSecondsPerKm)} /km`,
    strategy: describeStrategy(plan.strategy, plan.negativePercent),
  }
}

export interface PlanSummaryInput {
  /** Optional race name, e.g. "Santander 10K". */
  name?: string
  selection: DistanceSelection
  distanceKm: number
  totalSeconds: number
  strategy: Strategy
  negativePercent: number
  splits: readonly Split[]
}

/**
 * Builds the plain-text race plan copied to the clipboard. Columns are padded with spaces so they
 * line up in notes and messaging apps that use a monospaced or proportional font alike.
 */
export function buildPlanSummary(input: PlanSummaryInput): string {
  const { paceSecondsPerKm, speedKmh } = calculatePace(input.distanceKm, input.totalSeconds)
  const name = input.name?.trim()
  const strategy =
    input.strategy === 'even'
      ? 'Even split (same pace every km)'
      : `Negative split (second half ${input.negativePercent}% faster)`

  const row = (km: string, pace: string, split: string, cumulative: string) =>
    `${km.padEnd(9)}${pace.padEnd(8)}${split.padEnd(9)}${cumulative}`

  return [
    name ? `PaceZone race plan: ${name}` : 'PaceZone race plan',
    `Distance: ${describeDistance(input.selection, input.distanceKm)}`,
    `Target time: ${formatDuration(input.totalSeconds)}`,
    `Average pace: ${formatPace(paceSecondsPerKm)} /km · ${formatSpeed(speedKmh)} km/h`,
    `Strategy: ${strategy}`,
    '',
    row('Km', 'Pace', 'Split', 'Cumulative'),
    ...input.splits.map((s) =>
      row(
        formatKm(s.endKm),
        formatPace(s.paceSecondsPerKm),
        formatDuration(s.durationSeconds, 'compact'),
        formatDuration(s.cumulativeSeconds),
      ),
    ),
  ].join('\n')
}
