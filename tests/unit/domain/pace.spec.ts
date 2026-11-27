import { describe, expect, it } from 'vitest'
import { PaceError } from '@/domain/errors'
import { calculatePace, formatPace, formatSpeed } from '@/domain/pace'
import { RACE_DISTANCES } from '@/domain/distances'

describe('calculatePace', () => {
  describe('normal cases', () => {
    it.each([
      ['5K in 25:00', RACE_DISTANCES['5K'], 25 * 60, '5:00', '12.00'],
      ['10K in 50:00', RACE_DISTANCES['10K'], 50 * 60, '5:00', '12.00'],
      ['10K in 45:30', RACE_DISTANCES['10K'], 45 * 60 + 30, '4:33', '13.19'],
      ['Half Marathon in 1:45:00', RACE_DISTANCES.HALF_MARATHON, 105 * 60, '4:59', '12.06'],
      ['Half Marathon in 2:00:00', RACE_DISTANCES.HALF_MARATHON, 2 * 3600, '5:41', '10.55'],
      ['Marathon in 3:30:00', RACE_DISTANCES.MARATHON, 3.5 * 3600, '4:59', '12.06'],
      ['Marathon in 4:00:00', RACE_DISTANCES.MARATHON, 4 * 3600, '5:41', '10.55'],
    ])('%s → %s /km, %s km/h', (_label, km, seconds, pace, speed) => {
      const result = calculatePace(km, seconds)
      expect(formatPace(result.paceSecondsPerKm)).toBe(pace)
      expect(formatSpeed(result.speedKmh)).toBe(speed)
    })

    it('returns raw (unrounded) values', () => {
      const result = calculatePace(RACE_DISTANCES.MARATHON, 3.5 * 3600)
      expect(result.paceSecondsPerKm).toBeCloseTo(298.6136, 3)
      expect(result.speedKmh).toBeCloseTo(12.0557, 3)
    })

    it('pace × distance equals total time', () => {
      const { paceSecondsPerKm } = calculatePace(21.0975, 6543)
      expect(paceSecondsPerKm * 21.0975).toBeCloseTo(6543, 6)
    })
  })

  describe('edge cases', () => {
    it('handles a very short distance and time', () => {
      const result = calculatePace(0.1, 15)
      expect(formatPace(result.paceSecondsPerKm)).toBe('2:30')
      expect(formatSpeed(result.speedKmh)).toBe('24.00')
    })

    it('handles a very slow pace over an hour per km', () => {
      const result = calculatePace(1, 75 * 60)
      expect(formatPace(result.paceSecondsPerKm)).toBe('75:00')
      expect(formatSpeed(result.speedKmh)).toBe('0.80')
    })

    it('handles decimal custom distances', () => {
      const result = calculatePace(15.5, 77 * 60 + 30)
      expect(formatPace(result.paceSecondsPerKm)).toBe('5:00')
    })
  })

  describe('errors', () => {
    it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])('rejects distance %s', (km) => {
      expect(() => calculatePace(km, 3000)).toThrow(PaceError)
      expect(() => calculatePace(km, 3000)).toThrow('Distance must be greater than zero.')
    })

    it.each([
      [0, 'TIME_ZERO', 'Finish time must be greater than zero.'],
      [-60, 'TIME_NEGATIVE', 'Finish time must be greater than zero.'],
      [Number.NaN, 'TIME_INVALID', 'Finish time must be a valid number.'],
      [Number.POSITIVE_INFINITY, 'TIME_INVALID', 'Finish time must be a valid number.'],
    ])('rejects time %s with code %s', (seconds, code, message) => {
      expect(() => calculatePace(10, seconds)).toThrow(message)
      expect(() => calculatePace(10, seconds)).toThrow(expect.objectContaining({ name: 'PaceError', code }))
    })

    it('exposes a machine-readable error code', () => {
      try {
        calculatePace(0, 100)
        expect.unreachable()
      } catch (error) {
        expect(error).toBeInstanceOf(PaceError)
        expect((error as PaceError).code).toBe('DISTANCE_NOT_POSITIVE')
      }
    })
  })
})

describe('formatPace', () => {
  it.each([
    [0, '0:00'],
    [59, '0:59'],
    [60, '1:00'],
    [300, '5:00'],
    [305, '5:05'],
    [3600, '60:00'],
  ])('formats %d s as %s', (seconds, expected) => {
    expect(formatPace(seconds)).toBe(expected)
  })

  it.each([
    [299.4, '4:59'],
    [299.5, '5:00'],
    [299.6, '5:00'],
    [59.5, '1:00'],
    [298.6136, '4:59'],
  ])('rounds %d s to %s and never shows :60', (seconds, expected) => {
    expect(formatPace(seconds)).toBe(expected)
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s with INVALID_PACE', (value) => {
    expect(() => formatPace(value)).toThrow(expect.objectContaining({ code: 'INVALID_PACE' }))
  })
})

describe('formatSpeed', () => {
  it.each([
    [12, '12.00'],
    [12.0557, '12.06'],
    [12.0549, '12.05'],
    [0, '0.00'],
    [9.999, '10.00'],
    [10.125, '10.13'],
  ])('formats %d km/h as %s', (kmh, expected) => {
    expect(formatSpeed(kmh)).toBe(expected)
  })

  it.each([-0.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s with INVALID_SPEED', (value) => {
    expect(() => formatSpeed(value)).toThrow(expect.objectContaining({ code: 'INVALID_SPEED' }))
  })
})
