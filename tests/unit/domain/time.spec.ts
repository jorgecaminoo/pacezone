import { describe, expect, it } from 'vitest'
import { MAX_HOURS, toTotalSeconds, validateTime } from '@/domain/time'

describe('toTotalSeconds', () => {
  it.each([
    [{ hours: 0, minutes: 50, seconds: 0 }, 3000],
    [{ hours: 1, minutes: 45, seconds: 30 }, 6330],
    [{ hours: 3, minutes: 30, seconds: 0 }, 12600],
    [{ hours: 0, minutes: 0, seconds: 1 }, 1],
    [{ hours: 0, minutes: 0, seconds: 0 }, 0],
  ])('converts %o to %d s', (parts, expected) => {
    expect(toTotalSeconds(parts)).toBe(expected)
  })
})

describe('validateTime', () => {
  describe('valid times', () => {
    it.each([
      { hours: 0, minutes: 25, seconds: 0 },
      { hours: 3, minutes: 59, seconds: 59 },
      { hours: 0, minutes: 0, seconds: 1 },
      { hours: 30, minutes: 0, seconds: 0 },
    ])('accepts %o', (parts) => {
      expect(validateTime(parts)).toEqual([])
    })
  })

  describe('zero and negative values', () => {
    it('rejects a total time of zero', () => {
      const errors = validateTime({ hours: 0, minutes: 0, seconds: 0 })
      expect(errors).toHaveLength(1)
      expect(errors[0]).toMatchObject({ field: 'total', code: 'TIME_ZERO' })
      expect(errors[0]?.message).toBe('Finish time must be greater than zero.')
    })

    it.each(['hours', 'minutes', 'seconds'] as const)('rejects negative %s', (field) => {
      const parts = { hours: 0, minutes: 30, seconds: 0, [field]: -1 }
      const errors = validateTime(parts)
      expect(errors).toContainEqual(expect.objectContaining({ field, code: 'TIME_NEGATIVE' }))
    })

    it('treats -0 as zero, not negative', () => {
      expect(validateTime({ hours: 0, minutes: -0, seconds: 0 }).map((e) => e.code)).toEqual(['TIME_ZERO'])
    })

    it('reports a negative fraction only as not an integer', () => {
      expect(validateTime({ hours: 0, minutes: -0.5, seconds: 0 }).map((e) => e.code)).toEqual(['TIME_NOT_INTEGER'])
    })

    it('does not also report zero total when a part is negative', () => {
      const errors = validateTime({ hours: 0, minutes: 0, seconds: -5 })
      expect(errors.map((e) => e.code)).toEqual(['TIME_NEGATIVE'])
    })
  })

  describe('out of range', () => {
    it(`accepts ${MAX_HOURS} hours as the upper limit`, () => {
      expect(validateTime({ hours: MAX_HOURS, minutes: 0, seconds: 0 })).toEqual([])
    })

    it.each([MAX_HOURS + 1, 9999, 1e21])('rejects %d hours', (hours) => {
      expect(validateTime({ hours, minutes: 0, seconds: 0 })).toEqual([
        { field: 'hours', code: 'HOURS_OUT_OF_RANGE', message: `Hours must be between 0 and ${MAX_HOURS}.` },
      ])
    })

    it('rejects minutes ≥ 60', () => {
      expect(validateTime({ hours: 0, minutes: 60, seconds: 0 })).toContainEqual(
        expect.objectContaining({ field: 'minutes', code: 'MINUTES_OUT_OF_RANGE' }),
      )
    })

    it('rejects seconds ≥ 60', () => {
      expect(validateTime({ hours: 0, minutes: 20, seconds: 75 })).toContainEqual(
        expect.objectContaining({ field: 'seconds', code: 'SECONDS_OUT_OF_RANGE' }),
      )
    })

    it('accepts 59 as the upper limit', () => {
      expect(validateTime({ hours: 0, minutes: 59, seconds: 59 })).toEqual([])
    })

    it('reports several problems at once', () => {
      const codes = validateTime({ hours: -1, minutes: 61, seconds: 60 }).map((e) => e.code)
      expect(codes).toEqual(['TIME_NEGATIVE', 'MINUTES_OUT_OF_RANGE', 'SECONDS_OUT_OF_RANGE'])
    })
  })

  describe('non-integer input', () => {
    it.each([
      { hours: 0, minutes: 30.5, seconds: 0 },
      { hours: Number.NaN, minutes: 30, seconds: 0 },
      { hours: 0, minutes: 30, seconds: Number.POSITIVE_INFINITY },
    ])('rejects %o', (parts) => {
      expect(validateTime(parts)).toContainEqual(expect.objectContaining({ code: 'TIME_NOT_INTEGER' }))
    })
  })
})
