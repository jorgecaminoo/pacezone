import { computed, readonly, ref, type ComputedRef, type DeepReadonly, type Ref } from 'vue'
import {
  RACE_DISTANCES,
  validateCustomDistance,
  type DistanceSelection,
  type DistanceValidationError,
} from '@/domain/distances'
import type { PlanConfig } from '@/domain/plans'
import { calculatePace, formatPace, formatSpeed } from '@/domain/pace'
import {
  DEFAULT_NEGATIVE_PERCENT,
  assertNegativePercent,
  generateSplits,
  type Split,
  type Strategy,
} from '@/domain/splits'
import { toTotalSeconds, validateTime, type TimeParts, type TimeValidationError } from '@/domain/time'

export type { DistanceSelection }

export interface FormattedPace {
  pace: string
  speed: string
  distanceKm: number
  totalSeconds: number
}

export interface PaceCalculator {
  /** Read-only state. Change it only through the setters so validation stays in sync. */
  selection: DeepReadonly<Ref<DistanceSelection>>
  customKm: DeepReadonly<Ref<number | null>>
  hours: DeepReadonly<Ref<number | null>>
  minutes: DeepReadonly<Ref<number | null>>
  seconds: DeepReadonly<Ref<number | null>>
  strategy: DeepReadonly<Ref<Strategy>>
  /** How much faster the second half is in a negative split, in %. */
  negativePercent: DeepReadonly<Ref<number>>
  /** The active distance in km, or `null` while the custom distance is invalid. */
  distanceKm: ComputedRef<number | null>
  /** Formatted pace and speed, or `null` while the input is invalid. */
  result: ComputedRef<FormattedPace | null>
  /** Kilometer-by-kilometer splits for the chosen strategy, or `[]` while the input is invalid. */
  splits: ComputedRef<Split[]>
  /** Time errors to show in the UI (hidden until a time field is edited). */
  visibleTimeErrors: ComputedRef<TimeValidationError[]>
  /** Custom-distance error to show in the UI (hidden until the user has typed a distance or a time). */
  visibleDistanceError: ComputedRef<DistanceValidationError | null>
  selectDistance: (value: DistanceSelection) => void
  setCustomKm: (value: number | null) => void
  setTimePart: (field: keyof TimeParts, value: number | null) => void
  selectStrategy: (value: Strategy) => void
  /** @throws {PaceError} if the percentage is outside 0–10. */
  setNegativePercent: (value: number) => void
  /** The current inputs, ready to be saved as a plan. */
  currentConfig: ComputedRef<PlanConfig>
  /**
   * Loads a saved plan's inputs into the calculator.
   * @throws {PaceError} if its negative-split percentage is outside 0–10.
   */
  applyConfig: (config: PlanConfig) => void
}

/**
 * Reactive state for the pace calculator (US-01).
 * Blank time fields (`null`) count as 0; unparseable input should be passed as `NaN`
 * so it's reported instead of silently treated as 0. Errors are only exposed once the
 * user has interacted, so the form doesn't open full of messages.
 */
export function usePaceCalculator(initial: DistanceSelection = '10K'): PaceCalculator {
  const selection = ref<DistanceSelection>(initial)
  const customKm = ref<number | null>(null)
  const hours = ref<number | null>(null)
  const minutes = ref<number | null>(null)
  const seconds = ref<number | null>(null)
  const strategy = ref<Strategy>('even')
  const negativePercent = ref(DEFAULT_NEGATIVE_PERCENT)

  const timeTouched = ref(false)
  const customTouched = ref(false)

  const timeParts = computed<TimeParts>(() => ({
    hours: hours.value ?? 0,
    minutes: minutes.value ?? 0,
    seconds: seconds.value ?? 0,
  }))

  const distanceError = computed<DistanceValidationError | null>(() =>
    selection.value === 'custom' ? validateCustomDistance(customKm.value) : null,
  )

  const distanceKm = computed<number | null>(() => {
    if (selection.value !== 'custom') return RACE_DISTANCES[selection.value]
    return distanceError.value ? null : customKm.value
  })

  const timeErrors = computed<TimeValidationError[]>(() => validateTime(timeParts.value))

  const result = computed<FormattedPace | null>(() => {
    if (distanceKm.value === null || timeErrors.value.length > 0) return null
    const totalSeconds = toTotalSeconds(timeParts.value)
    const { paceSecondsPerKm, speedKmh } = calculatePace(distanceKm.value, totalSeconds)
    return {
      pace: formatPace(paceSecondsPerKm),
      speed: formatSpeed(speedKmh),
      distanceKm: distanceKm.value,
      totalSeconds,
    }
  })

  const splits = computed<Split[]>(() =>
    result.value
      ? generateSplits(result.value.distanceKm, result.value.totalSeconds, strategy.value, negativePercent.value)
      : [],
  )

  const visibleTimeErrors = computed<TimeValidationError[]>(() =>
    timeTouched.value ? timeErrors.value : [],
  )

  const visibleDistanceError = computed<DistanceValidationError | null>(() =>
    customTouched.value || timeTouched.value ? distanceError.value : null,
  )

  function selectDistance(value: DistanceSelection): void {
    selection.value = value
  }

  function setCustomKm(value: number | null): void {
    customKm.value = value
    customTouched.value = true
  }

  function setTimePart(field: keyof TimeParts, value: number | null): void {
    if (field === 'hours') hours.value = value
    else if (field === 'minutes') minutes.value = value
    else seconds.value = value
    timeTouched.value = true
  }

  function selectStrategy(value: Strategy): void {
    strategy.value = value
  }

  /**
   * Programming-error guard: the UI only offers fixed 1–5% options, so an out-of-range value
   * means a bug, not user input. If a free-text percentage is ever added, expose a
   * `negativePercentError` computed instead of relying on this throw.
   */
  function setNegativePercent(value: number): void {
    assertNegativePercent(value)
    negativePercent.value = value
  }

  const currentConfig = computed<PlanConfig>(() => ({
    selection: selection.value,
    customKm: customKm.value,
    hours: hours.value,
    minutes: minutes.value,
    seconds: seconds.value,
    strategy: strategy.value,
    negativePercent: negativePercent.value,
  }))

  function applyConfig(config: PlanConfig): void {
    assertNegativePercent(config.negativePercent)
    selection.value = config.selection
    customKm.value = config.customKm
    hours.value = config.hours
    minutes.value = config.minutes
    seconds.value = config.seconds
    strategy.value = config.strategy
    negativePercent.value = config.negativePercent
    // Show any errors right away: a loaded plan counts as user input.
    timeTouched.value = true
    customTouched.value = config.selection === 'custom'
  }

  return {
    selection: readonly(selection),
    customKm: readonly(customKm),
    hours: readonly(hours),
    minutes: readonly(minutes),
    seconds: readonly(seconds),
    strategy: readonly(strategy),
    negativePercent: readonly(negativePercent),
    distanceKm,
    result,
    splits,
    visibleTimeErrors,
    visibleDistanceError,
    selectDistance,
    setCustomKm,
    setTimePart,
    selectStrategy,
    setNegativePercent,
    currentConfig,
    applyConfig,
  }
}
