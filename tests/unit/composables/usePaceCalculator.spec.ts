import { describe, expect, it } from 'vitest'
import { usePaceCalculator } from '@/composables/usePaceCalculator'

function setTime(calc: ReturnType<typeof usePaceCalculator>, h: number | null, m: number | null, s: number | null) {
  calc.setTimePart('hours', h)
  calc.setTimePart('minutes', m)
  calc.setTimePart('seconds', s)
}

describe('usePaceCalculator', () => {
  describe('initial state', () => {
    it('starts on 10K with no result and no visible errors', () => {
      const calc = usePaceCalculator()
      expect(calc.selection.value).toBe('10K')
      expect(calc.distanceKm.value).toBe(10)
      expect(calc.result.value).toBeNull()
      expect(calc.visibleTimeErrors.value).toEqual([])
      expect(calc.visibleDistanceError.value).toBeNull()
    })
  })

  describe('real-time calculation', () => {
    it('calculates pace and speed as soon as the time is valid', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      expect(calc.result.value).toMatchObject({ pace: '5:00', speed: '12.00', distanceKm: 10, totalSeconds: 3000 })
    })

    it('treats blank fields as zero', () => {
      const calc = usePaceCalculator()
      setTime(calc, null, 25, null)
      calc.selectDistance('5K')
      expect(calc.result.value?.pace).toBe('5:00')
    })

    it('recalculates when the distance changes', () => {
      const calc = usePaceCalculator()
      setTime(calc, 3, 30, 0)
      calc.selectDistance('MARATHON')
      expect(calc.result.value).toMatchObject({ pace: '4:59', speed: '12.06' })
      calc.selectDistance('HALF_MARATHON')
      expect(calc.result.value).toMatchObject({ pace: '9:57', speed: '6.03' })
    })

    it('recalculates when a time field changes', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      calc.setTimePart('minutes', 40)
      expect(calc.result.value?.pace).toBe('4:00')
    })
  })

  describe('custom distance', () => {
    it('uses the custom distance when valid', () => {
      const calc = usePaceCalculator()
      calc.selectDistance('custom')
      calc.setCustomKm(15)
      calc.setTimePart('minutes', 75)
      // 75 min is out of range for the minutes field
      expect(calc.result.value).toBeNull()
      setTime(calc, 1, 15, 0)
      expect(calc.result.value).toMatchObject({ pace: '5:00', distanceKm: 15 })
    })

    it('shows no distance error when Custom is picked before anything is typed', () => {
      const calc = usePaceCalculator()
      calc.selectDistance('custom')
      expect(calc.distanceKm.value).toBeNull()
      expect(calc.result.value).toBeNull()
      expect(calc.visibleDistanceError.value).toBeNull()
    })

    it('asks for a distance when Custom is empty but a time was entered', () => {
      const calc = usePaceCalculator()
      setTime(calc, 0, 30, 0)
      calc.selectDistance('custom')
      expect(calc.result.value).toBeNull()
      expect(calc.visibleDistanceError.value).toMatchObject({ code: 'DISTANCE_REQUIRED', message: 'Enter a distance in km.' })
    })

    it('rejects an unparseable custom distance (NaN)', () => {
      const calc = usePaceCalculator()
      calc.selectDistance('custom')
      calc.setCustomKm(Number.NaN)
      expect(calc.visibleDistanceError.value?.code).toBe('DISTANCE_REQUIRED')
    })

    it.each([
      [0, 'DISTANCE_NOT_POSITIVE'],
      [-3, 'DISTANCE_NOT_POSITIVE'],
      [null, 'DISTANCE_REQUIRED'],
      [2000, 'DISTANCE_TOO_LARGE'],
    ])('shows an error for custom distance %s', (km, code) => {
      const calc = usePaceCalculator()
      setTime(calc, 0, 30, 0)
      calc.selectDistance('custom')
      calc.setCustomKm(km)
      expect(calc.result.value).toBeNull()
      expect(calc.visibleDistanceError.value?.code).toBe(code)
    })

    it('hides the custom-distance error when a preset is selected again', () => {
      const calc = usePaceCalculator()
      setTime(calc, 0, 50, 0)
      calc.selectDistance('custom')
      calc.setCustomKm(0)
      calc.selectDistance('10K')
      expect(calc.visibleDistanceError.value).toBeNull()
      expect(calc.result.value?.pace).toBe('5:00')
    })
  })

  describe('split strategy', () => {
    it('defaults to an even split at 2% and no splits while the input is empty', () => {
      const calc = usePaceCalculator()
      expect(calc.strategy.value).toBe('even')
      expect(calc.negativePercent.value).toBe(2)
      expect(calc.splits.value).toEqual([])
    })

    it('builds even splits once the time is valid', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      expect(calc.splits.value).toHaveLength(10)
      expect(calc.splits.value.map((s) => s.durationSeconds)).toEqual(Array(10).fill(300))
    })

    it('switches to a negative split and reacts to the percentage', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      calc.selectStrategy('negative')
      expect(calc.splits.value[0]!.durationSeconds).toBe(303)
      calc.setNegativePercent(4)
      expect(calc.negativePercent.value).toBe(4)
      expect(calc.splits.value[0]!.durationSeconds).toBe(306)
      expect(calc.splits.value.at(-1)!.cumulativeSeconds).toBe(3000)
      calc.selectStrategy('even')
      expect(calc.splits.value[0]!.durationSeconds).toBe(300)
    })

    it('rebuilds the splits when the distance changes, including partial km', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('hours', 3)
      calc.setTimePart('minutes', 30)
      calc.selectDistance('MARATHON')
      expect(calc.splits.value).toHaveLength(43)
      expect(calc.splits.value.at(-1)!.endKm).toBe(42.195)
    })

    it('clears the splits when the input becomes invalid', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      calc.setTimePart('seconds', 99)
      expect(calc.splits.value).toEqual([])
    })

    it.each([0, 10])('accepts the %d% limit', (value) => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      calc.selectStrategy('negative')
      calc.setNegativePercent(value)
      expect(calc.negativePercent.value).toBe(value)
      expect(calc.splits.value.at(-1)!.cumulativeSeconds).toBe(3000)
    })

    it.each([-1, 10.5, Number.NaN])('rejects a negative-split percentage of %s and keeps the previous one', (value) => {
      const calc = usePaceCalculator()
      expect(() => calc.setNegativePercent(value)).toThrow(expect.objectContaining({ code: 'NEGATIVE_PERCENT_OUT_OF_RANGE' }))
      expect(calc.negativePercent.value).toBe(2)
    })
  })

  describe('plan config', () => {
    it('exposes the current inputs as a plan config', () => {
      const calc = usePaceCalculator()
      calc.selectDistance('custom')
      calc.setCustomKm(15)
      calc.setTimePart('hours', 1)
      calc.setTimePart('minutes', 15)
      calc.selectStrategy('negative')
      calc.setNegativePercent(3)
      expect(calc.currentConfig.value).toEqual({
        selection: 'custom',
        customKm: 15,
        hours: 1,
        minutes: 15,
        seconds: null,
        strategy: 'negative',
        negativePercent: 3,
      })
    })

    it('applies a saved config and recalculates', () => {
      const calc = usePaceCalculator()
      calc.applyConfig({
        selection: 'MARATHON',
        customKm: null,
        hours: 3,
        minutes: 30,
        seconds: 0,
        strategy: 'negative',
        negativePercent: 2,
      })
      expect(calc.selection.value).toBe('MARATHON')
      expect(calc.result.value).toMatchObject({ pace: '4:59', speed: '12.06' })
      expect(calc.splits.value).toHaveLength(43)
      expect(calc.splits.value[0]!.durationSeconds).toBe(302)
    })

    it('round-trips: applying currentConfig to another calculator gives the same result', () => {
      const a = usePaceCalculator()
      a.selectDistance('HALF_MARATHON')
      a.setTimePart('hours', 1)
      a.setTimePart('minutes', 47)
      a.setTimePart('seconds', 13)
      const b = usePaceCalculator()
      b.applyConfig(a.currentConfig.value)
      expect(b.result.value).toEqual(a.result.value)
      expect(b.splits.value).toEqual(a.splits.value)
    })

    it('shows errors right away when a loaded config is invalid', () => {
      const calc = usePaceCalculator()
      calc.applyConfig({
        selection: 'custom',
        customKm: 0,
        hours: null,
        minutes: 75,
        seconds: null,
        strategy: 'even',
        negativePercent: 2,
      })
      expect(calc.visibleDistanceError.value?.code).toBe('DISTANCE_NOT_POSITIVE')
      expect(calc.visibleTimeErrors.value[0]?.code).toBe('MINUTES_OUT_OF_RANGE')
    })

    it('rejects a config with an out-of-range percentage without changing anything', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 50)
      expect(() =>
        calc.applyConfig({ selection: '5K', customKm: null, hours: null, minutes: 20, seconds: null, strategy: 'negative', negativePercent: 50 }),
      ).toThrow(expect.objectContaining({ code: 'NEGATIVE_PERCENT_OUT_OF_RANGE' }))
      expect(calc.selection.value).toBe('10K')
      expect(calc.minutes.value).toBe(50)
    })
  })

  describe('time validation', () => {
    it('shows the zero-time error after the user edits and clears the time', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', 30)
      calc.setTimePart('minutes', null)
      expect(calc.result.value).toBeNull()
      expect(calc.visibleTimeErrors.value.map((e) => e.code)).toEqual(['TIME_ZERO'])
    })

    it('shows an error for negative time', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('minutes', -10)
      expect(calc.result.value).toBeNull()
      expect(calc.visibleTimeErrors.value[0]?.code).toBe('TIME_NEGATIVE')
    })

    it('reports unparseable input (NaN) instead of treating it as zero', () => {
      const calc = usePaceCalculator('MARATHON')
      calc.setTimePart('hours', Number.NaN)
      calc.setTimePart('minutes', 30)
      expect(calc.result.value).toBeNull()
      expect(calc.visibleTimeErrors.value).toEqual([
        { field: 'hours', code: 'TIME_NOT_INTEGER', message: 'Enter whole hours.' },
      ])
    })

    it('rejects hours above the limit', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('hours', 100)
      expect(calc.result.value).toBeNull()
      expect(calc.visibleTimeErrors.value[0]?.code).toBe('HOURS_OUT_OF_RANGE')
    })

    it('clears the errors once the time is fixed', () => {
      const calc = usePaceCalculator()
      calc.setTimePart('seconds', 90)
      expect(calc.visibleTimeErrors.value).not.toHaveLength(0)
      calc.setTimePart('seconds', 30)
      expect(calc.visibleTimeErrors.value).toEqual([])
      expect(calc.result.value).not.toBeNull()
    })
  })
})
