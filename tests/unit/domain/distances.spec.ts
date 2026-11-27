import { describe, expect, it } from 'vitest'
import {
  MAX_CUSTOM_DISTANCE_KM,
  MIN_CUSTOM_DISTANCE_KM,
  RACE_DISTANCES,
  RACE_OPTIONS,
  validateCustomDistance,
} from '@/domain/distances'

describe('RACE_DISTANCES', () => {
  it.each([
    ['5K', 5],
    ['10K', 10],
    ['HALF_MARATHON', 21.0975],
    ['MARATHON', 42.195],
  ] as const)('%s is %d km', (id, km) => {
    expect(RACE_DISTANCES[id]).toBe(km)
  })

  it('exposes one option per distance, in ascending order', () => {
    expect(RACE_OPTIONS).toHaveLength(Object.keys(RACE_DISTANCES).length)
    const kms = RACE_OPTIONS.map((r) => r.km)
    expect(kms).toEqual([...kms].sort((a, b) => a - b))
  })
})

describe('validateCustomDistance', () => {
  it.each([MIN_CUSTOM_DISTANCE_KM, 0.1, 1, 15, 21.0975, 100, MAX_CUSTOM_DISTANCE_KM])('accepts %d km', (km) => {
    expect(validateCustomDistance(km)).toBeNull()
  })

  it.each([0.0009, 0.0001, 0.00004])('rejects %d km as too small', (km) => {
    expect(validateCustomDistance(km)).toEqual({
      code: 'DISTANCE_TOO_SMALL',
      message: 'Distance must be at least 0.001 km.',
    })
  })

  it.each([null, Number.NaN])('requires a value (%s)', (km) => {
    expect(validateCustomDistance(km)).toMatchObject({ code: 'DISTANCE_REQUIRED' })
  })

  it.each([0, -1, -0.001, Number.NEGATIVE_INFINITY])('rejects %d km as not positive', (km) => {
    expect(validateCustomDistance(km)).toEqual({
      code: 'DISTANCE_NOT_POSITIVE',
      message: 'Distance must be greater than zero.',
    })
  })

  it.each([MAX_CUSTOM_DISTANCE_KM + 0.001, 5000, Number.POSITIVE_INFINITY])(
    'rejects %d km as too large',
    (km) => {
      expect(validateCustomDistance(km)).toMatchObject({ code: 'DISTANCE_TOO_LARGE' })
    },
  )
})
