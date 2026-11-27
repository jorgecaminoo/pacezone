import { describe, expect, it } from 'vitest'
import { RACE_DISTANCES } from '@/domain/distances'
import { PaceError } from '@/domain/errors'
import { formatPace } from '@/domain/pace'
import {
  DEFAULT_NEGATIVE_PERCENT,
  MAX_NEGATIVE_PERCENT,
  MIN_PARTIAL_KM,
  assertNegativePercent,
  generateSplits,
  type Split,
  type Strategy,
} from '@/domain/splits'

const sum = (splits: Split[]) => splits.reduce((total, s) => total + s.durationSeconds, 0)

describe('generateSplits', () => {
  describe('even split: normal cases', () => {
    it('10K in 50:00 gives ten 5:00 km with cumulative 5:00 … 50:00', () => {
      const splits = generateSplits(10, 3000, 'even')
      expect(splits).toHaveLength(10)
      splits.forEach((split, i) => {
        expect(split).toMatchObject({ index: i + 1, startKm: i, endKm: i + 1, distanceKm: 1 })
        expect(split.paceSecondsPerKm).toBeCloseTo(300, 9)
        expect(split.durationSeconds).toBe(300)
        expect(split.cumulativeSeconds).toBe(300 * (i + 1))
      })
    })

    it('5K in 25:00 gives five 5:00 km', () => {
      const splits = generateSplits(RACE_DISTANCES['5K'], 1500, 'even')
      expect(splits.map((s) => s.cumulativeSeconds)).toEqual([300, 600, 900, 1200, 1500])
    })

    it('keeps the same pace on every km, including the partial one', () => {
      const splits = generateSplits(RACE_DISTANCES.MARATHON, 3.5 * 3600, 'even')
      for (const split of splits) expect(split.paceSecondsPerKm).toBeCloseTo(12600 / 42.195, 9)
    })
  })

  describe('negative split: normal cases', () => {
    it('10K in 50:00 at 2%: first half 5:03, second half 4:57, finish 50:00', () => {
      const splits = generateSplits(10, 3000, 'negative', 2)
      expect(splits.slice(0, 5).map((s) => formatPace(s.paceSecondsPerKm))).toEqual(Array(5).fill('5:03'))
      expect(splits.slice(5).map((s) => formatPace(s.paceSecondsPerKm))).toEqual(Array(5).fill('4:57'))
      expect(splits.map((s) => s.cumulativeSeconds)).toEqual([303, 606, 909, 1212, 1515, 1812, 2109, 2406, 2703, 3000])
      expect(splits.map((s) => s.durationSeconds)).toEqual([303, 303, 303, 303, 303, 297, 297, 297, 297, 297])
    })

    it('uses 2% by default', () => {
      expect(DEFAULT_NEGATIVE_PERCENT).toBe(2)
      expect(generateSplits(10, 3000, 'negative')).toEqual(generateSplits(10, 3000, 'negative', 2))
    })

    it.each([1, 2, 5, MAX_NEGATIVE_PERCENT])('second-half pace is exactly %d% faster than first-half pace', (percent) => {
      const splits = generateSplits(10, 3000, 'negative', percent)
      const first = splits[0]!.paceSecondsPerKm
      const second = splits[9]!.paceSecondsPerKm
      expect(second / first).toBeCloseTo(1 - percent / 100, 12)
      expect(first).toBeGreaterThan(300)
      expect(second).toBeLessThan(300)
    })

    it('each half takes exactly the time implied by its pace', () => {
      const splits = generateSplits(10, 3000, 'negative', 4)
      // p1 = 2·300 / 1.96, half time = 5·p1
      expect(splits[4]!.cumulativeSeconds).toBe(Math.round((5 * 600) / 1.96))
    })
  })

  describe('fractional final kilometer', () => {
    it.each([
      ['Half Marathon', RACE_DISTANCES.HALF_MARATHON, 22, 0.0975],
      ['Marathon', RACE_DISTANCES.MARATHON, 43, 0.195],
    ])('%s adds a final partial row', (_name, km, rows, lastLength) => {
      for (const strategy of ['even', 'negative'] as const) {
        const splits = generateSplits(km, 7200, strategy)
        const last = splits.at(-1)!
        expect(splits).toHaveLength(rows)
        expect(last.endKm).toBe(km)
        expect(last.startKm).toBe(rows - 1)
        expect(last.distanceKm).toBeCloseTo(lastLength, 9)
      }
    })

    it('Marathon in 3:30:00 even: km 42 at 03:29:02 and a 58 s final 0.195 km', () => {
      const splits = generateSplits(RACE_DISTANCES.MARATHON, 12600, 'even')
      expect(splits[41]!.cumulativeSeconds).toBe(12542)
      expect(splits[42]).toMatchObject({ durationSeconds: 58, cumulativeSeconds: 12600 })
      expect(formatPace(splits[42]!.paceSecondsPerKm)).toBe('4:59')
    })

    it('Half Marathon: the final 0.0975 km is in the second (faster) half', () => {
      const splits = generateSplits(RACE_DISTANCES.HALF_MARATHON, 6300, 'negative', 2)
      const last = splits.at(-1)!
      expect(last.half).toBe('second')
      expect(last.paceSecondsPerKm).toBeCloseTo(splits[15]!.paceSecondsPerKm, 9)
    })

    it('a distance under 1 km gives a single partial row', () => {
      const splits = generateSplits(0.5, 150, 'even')
      expect(splits).toEqual([
        {
          index: 1,
          startKm: 0,
          endKm: 0.5,
          distanceKm: 0.5,
          paceSecondsPerKm: 300,
          durationSeconds: 150,
          cumulativeSeconds: 150,
          half: 'mixed',
        },
      ])
    })

    it('a whole custom distance has no zero-length final row', () => {
      const splits = generateSplits(15, 4500, 'even')
      expect(splits).toHaveLength(15)
      expect(splits.at(-1)!.distanceKm).toBe(1)
    })

    it('merges a remainder under 0.5 m into the last km (no "+0 km" row)', () => {
      const splits = generateSplits(10.00001, 3000, 'even')
      expect(MIN_PARTIAL_KM).toBe(0.0005)
      expect(splits).toHaveLength(10)
      expect(splits.at(-1)!.endKm).toBe(10.00001)
      expect(splits.at(-1)!.distanceKm).toBeCloseTo(1.00001, 9)
      expect(splits.at(-1)!.cumulativeSeconds).toBe(3000)
    })

    it('keeps a remainder of 0.5 m or more as its own row', () => {
      const splits = generateSplits(10.0006, 3000, 'even')
      expect(splits).toHaveLength(11)
      expect(splits.at(-1)!.distanceKm).toBeCloseTo(0.0006, 9)
      expect(splits.at(-1)!.paceSecondsPerKm).toBeGreaterThan(0)
      expect(Number.isFinite(splits.at(-1)!.paceSecondsPerKm)).toBe(true)
    })

    it('treats floating-point noise as a whole distance', () => {
      expect(generateSplits(10.0000000000001, 3000, 'even')).toHaveLength(10)
      const below = generateSplits(9.9999999999999, 3000, 'even')
      expect(below).toHaveLength(10)
      expect(below.at(-1)!.endKm).toBe(9.9999999999999)
    })
  })

  describe('extreme inputs', () => {
    it('handles the 1000 km maximum without drift', () => {
      const splits = generateSplits(1000, 360000, 'negative', 5)
      expect(splits).toHaveLength(1000)
      expect(sum(splits)).toBe(360000)
      expect(splits.at(-1)!.cumulativeSeconds).toBe(360000)
      expect(splits[499]!.half).toBe('first')
      expect(splits[500]!.half).toBe('second')
      for (let i = 1; i < splits.length; i++) {
        expect(splits[i]!.cumulativeSeconds).toBeGreaterThanOrEqual(splits[i - 1]!.cumulativeSeconds)
      }
    })

    it('handles a very fast pace (1000 km in 1 s): durations stay ≥ 0 and add up', () => {
      const splits = generateSplits(1000, 1, 'negative', 10)
      expect(splits.every((s) => s.durationSeconds >= 0)).toBe(true)
      expect(sum(splits)).toBe(1)
      expect(splits.at(-1)!.cumulativeSeconds).toBe(1)
    })

    it('handles a very slow pace (1 m in 99:59:59)', () => {
      const splits = generateSplits(0.001, 359999, 'even')
      expect(splits).toHaveLength(1)
      expect(splits[0]!.paceSecondsPerKm).toBeCloseTo(359999000, 3)
      expect(splits[0]!.cumulativeSeconds).toBe(359999)
    })
  })

  describe('midpoint handling', () => {
    it('marks the km containing the Half Marathon midpoint (10.549 km) as mixed and blends the paces', () => {
      const splits = generateSplits(RACE_DISTANCES.HALF_MARATHON, 6300, 'negative', 4)
      expect(splits.slice(0, 10).every((s) => s.half === 'first')).toBe(true)
      expect(splits[10]!.half).toBe('mixed')
      expect(splits.slice(11).every((s) => s.half === 'second')).toBe(true)

      const first = splits[0]!.paceSecondsPerKm
      const second = splits[11]!.paceSecondsPerKm
      const blended = splits[10]!.paceSecondsPerKm
      const midpoint = 21.0975 / 2
      expect(blended).toBeCloseTo((midpoint - 10) * first + (11 - midpoint) * second, 9)
    })

    it('a midpoint on a km mark gives no mixed row (10K)', () => {
      expect(generateSplits(10, 3000, 'negative').some((s) => s.half === 'mixed')).toBe(false)
    })
  })

  describe('rounding: no drift', () => {
    const distances = Object.values(RACE_DISTANCES)
    const times = [1500, 3000, 6433, 12600, 17999, 3601]
    const strategies: [Strategy, number][] = [
      ['even', 0],
      ['negative', 1],
      ['negative', 2],
      ['negative', 5],
      ['negative', 10],
    ]

    for (const km of distances) {
      for (const seconds of times) {
        for (const [strategy, percent] of strategies) {
          it(`${km} km in ${seconds}s (${strategy} ${percent}%): durations add up and the last cumulative equals the target`, () => {
            const splits = generateSplits(km, seconds, strategy, percent)
            expect(sum(splits)).toBe(seconds)
            expect(splits.at(-1)!.cumulativeSeconds).toBe(seconds)
            expect(splits.every((s) => s.durationSeconds >= 0)).toBe(true)
            for (let i = 1; i < splits.length; i++) {
              expect(splits[i]!.cumulativeSeconds).toBeGreaterThanOrEqual(splits[i - 1]!.cumulativeSeconds)
              expect(splits[i]!.cumulativeSeconds - splits[i - 1]!.cumulativeSeconds).toBe(splits[i]!.durationSeconds)
            }
          })
        }
      }
    }

    it('rounds a non-integer target time to the nearest second at the finish', () => {
      expect(generateSplits(10, 3000.4, 'even').at(-1)!.cumulativeSeconds).toBe(3000)
    })
  })

  describe('0% negative split equals even split', () => {
    it.each(Object.values(RACE_DISTANCES))('%d km', (km) => {
      const even = generateSplits(km, 7777, 'even')
      const negative = generateSplits(km, 7777, 'negative', 0)
      expect(negative.map((s) => s.cumulativeSeconds)).toEqual(even.map((s) => s.cumulativeSeconds))
      negative.forEach((s, i) => expect(s.paceSecondsPerKm).toBeCloseTo(even[i]!.paceSecondsPerKm, 9))
    })
  })

  describe('errors', () => {
    it.each([0, -1, Number.NaN])('rejects distance %s', (km) => {
      expect(() => generateSplits(km, 3000, 'even')).toThrow(expect.objectContaining({ code: 'DISTANCE_NOT_POSITIVE' }))
    })

    it.each([
      [0, 'TIME_ZERO'],
      [-10, 'TIME_NEGATIVE'],
      [Number.NaN, 'TIME_INVALID'],
    ])('rejects time %s with %s', (seconds, code) => {
      expect(() => generateSplits(10, seconds, 'negative')).toThrow(expect.objectContaining({ code }))
    })

    it.each([-0.1, MAX_NEGATIVE_PERCENT + 0.1, 50, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects a negative-split percentage of %s',
      (percent) => {
        expect(() => generateSplits(10, 3000, 'negative', percent)).toThrow(PaceError)
        expect(() => generateSplits(10, 3000, 'negative', percent)).toThrow('Negative split must be between 0% and 10%.')
      },
    )

    it('validates the percentage for an even split too, so bad input is never silently ignored', () => {
      expect(() => generateSplits(10, 3000, 'even', 50)).toThrow(expect.objectContaining({ code: 'NEGATIVE_PERCENT_OUT_OF_RANGE' }))
    })

    it('exposes the same check as assertNegativePercent', () => {
      expect(() => assertNegativePercent(10)).not.toThrow()
      expect(() => assertNegativePercent(10.01)).toThrow(PaceError)
    })

    it('accepts the 0% and 10% limits', () => {
      expect(() => generateSplits(10, 3000, 'negative', 0)).not.toThrow()
      expect(() => generateSplits(10, 3000, 'negative', 10)).not.toThrow()
    })
  })
})
