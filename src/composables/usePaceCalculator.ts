import { computed, readonly, ref, type ComputedRef, type DeepReadonly, type Ref } from 'vue'
import {
  RACE_DISTANCES,
  validateCustomDistance,
  type DistanceValidationError,
  type RaceId,
} from '@/domain/distances'
import { calculatePace, formatPace, formatSpeed } from '@/domain/pace'
import { toTotalSeconds, validateTime, type TimeParts, type TimeValidationError } from '@/domain/time'

export type DistanceSelection = RaceId | 'custom'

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
  /** The active distance in km, or `null` while the custom distance is invalid. */
  distanceKm: ComputedRef<number | null>
  /** Formatted pace and speed, or `null` while the input is invalid. */
  result: ComputedRef<FormattedPace | null>
  /** Time errors to show in the UI (hidden until a time field is edited). */
  visibleTimeErrors: ComputedRef<TimeValidationError[]>
  /** Custom-distance error to show in the UI (hidden until the user has typed a distance or a time). */
  visibleDistanceError: ComputedRef<DistanceValidationError | null>
  selectDistance: (value: DistanceSelection) => void
  setCustomKm: (value: number | null) => void
  setTimePart: (field: keyof TimeParts, value: number | null) => void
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

  return {
    selection: readonly(selection),
    customKm: readonly(customKm),
    hours: readonly(hours),
    minutes: readonly(minutes),
    seconds: readonly(seconds),
    distanceKm,
    result,
    visibleTimeErrors,
    visibleDistanceError,
    selectDistance,
    setCustomKm,
    setTimePart,
  }
}
