import { describe, expect, it } from 'vitest'
import { RACE_DISTANCES, describeDistance, formatKm, isDistanceSelection } from '@/domain/distances'
import {
  MAX_PLAN_NAME_LENGTH,
  MAX_SAVED_PLANS,
  PLANS_STORAGE_VERSION,
  buildPlanSummary,
  configDistanceKm,
  configTotalSeconds,
  describePlan,
  describeStrategy,
  isValidPlanConfig,
  normalizePlanName,
  parseStoredPlans,
  planNameKey,
  readStoredPlans,
  serializePlans,
  validatePlanName,
  type PlanConfig,
  type SavedPlan,
} from '@/domain/plans'
import { generateSplits } from '@/domain/splits'

const config = (overrides: Partial<PlanConfig> = {}): PlanConfig => ({
  selection: '10K',
  customKm: null,
  hours: null,
  minutes: 50,
  seconds: null,
  strategy: 'even',
  negativePercent: 2,
  ...overrides,
})

const plan = (overrides: Partial<SavedPlan> = {}): SavedPlan => ({
  ...config(),
  id: 'p1',
  name: 'Santander 10K',
  savedAt: '2026-11-27T10:00:00.000Z',
  ...overrides,
})

const stored = (plans: unknown[], version: unknown = PLANS_STORAGE_VERSION) => JSON.stringify({ version, plans })

describe('distance helpers', () => {
  it.each([
    [5, '5'],
    [21.0975, '21.0975'],
    [42.195, '42.195'],
    [15.123456, '15.1235'],
    [10.5, '10.5'],
  ])('formatKm(%d) is %s', (km, label) => {
    expect(formatKm(km)).toBe(label)
  })

  it.each([
    ['10K', 10, '10K (10 km)'],
    ['HALF_MARATHON', RACE_DISTANCES.HALF_MARATHON, 'Half Marathon (21.0975 km)'],
    ['MARATHON', RACE_DISTANCES.MARATHON, 'Marathon (42.195 km)'],
    ['custom', 15, 'Custom (15 km)'],
  ] as const)('describeDistance(%s) is %s', (selection, km, label) => {
    expect(describeDistance(selection, km)).toBe(label)
  })

  it.each([
    ['5K', true],
    ['custom', true],
    ['MARATHON', true],
    ['toString', false],
    ['20K', false],
    [5, false],
    [null, false],
  ])('isDistanceSelection(%s) is %s', (value, expected) => {
    expect(isDistanceSelection(value)).toBe(expected)
  })
})

describe('validatePlanName', () => {
  it.each(['Santander 10K', '  Valencia Marathon  ', 'A', 'x'.repeat(MAX_PLAN_NAME_LENGTH)])('accepts %j', (name) => {
    expect(validatePlanName(name)).toBeNull()
  })

  it.each(['', '   ', '\t\n'])('requires a name (%j)', (name) => {
    expect(validatePlanName(name)).toEqual({ code: 'PLAN_NAME_REQUIRED', message: 'Give your race plan a name.' })
  })

  it('rejects names longer than the limit after trimming', () => {
    expect(validatePlanName('x'.repeat(MAX_PLAN_NAME_LENGTH + 1))).toMatchObject({ code: 'PLAN_NAME_TOO_LONG' })
    expect(validatePlanName(`  ${'x'.repeat(MAX_PLAN_NAME_LENGTH)}  `)).toBeNull()
  })
})

describe('config helpers', () => {
  it('reads the distance of a preset or a valid custom distance', () => {
    expect(configDistanceKm(config({ selection: 'MARATHON' }))).toBe(42.195)
    expect(configDistanceKm(config({ selection: 'custom', customKm: 15 }))).toBe(15)
    expect(configDistanceKm(config({ selection: 'custom', customKm: 0 }))).toBeNull()
    expect(configDistanceKm(config({ selection: 'custom', customKm: null }))).toBeNull()
  })

  it('counts blank time fields as zero', () => {
    expect(configTotalSeconds(config({ hours: 1, minutes: null, seconds: 5 }))).toBe(3605)
  })

  it('accepts a valid config', () => {
    expect(isValidPlanConfig(config())).toBe(true)
    expect(isValidPlanConfig(config({ strategy: 'negative', negativePercent: 10 }))).toBe(true)
  })

  it.each([
    ['zero time', { minutes: null }],
    ['negative time', { minutes: -5 }],
    ['seconds out of range', { seconds: 60 }],
    ['NaN time', { hours: Number.NaN }],
    ['invalid custom distance', { selection: 'custom', customKm: -1 }],
    ['unknown distance', { selection: '20K' }],
    ['unknown strategy', { strategy: 'positive' }],
    ['percent out of range', { negativePercent: 11 }],
    ['NaN percent', { negativePercent: Number.NaN }],
  ])('rejects %s', (_label, overrides) => {
    expect(isValidPlanConfig(config(overrides as Partial<PlanConfig>))).toBe(false)
  })
})

describe('parseStoredPlans / serializePlans', () => {
  it('round-trips plans', () => {
    const plans = [plan(), plan({ id: 'p2', name: 'Valencia', selection: 'MARATHON', hours: 3, minutes: 30, strategy: 'negative' })]
    expect(parseStoredPlans(serializePlans(plans))).toEqual(plans)
  })

  it('returns [] when nothing is stored', () => {
    expect(parseStoredPlans(null)).toEqual([])
  })

  it.each(['not json', '{', '42', 'null', '"text"', '[]'])('returns [] for corrupt data %j', (raw) => {
    expect(parseStoredPlans(raw)).toEqual([])
  })

  it('returns [] for a different storage version or a missing plans array', () => {
    expect(parseStoredPlans(stored([plan()], 2))).toEqual([])
    expect(parseStoredPlans(JSON.stringify({ version: 1 }))).toEqual([])
    expect(parseStoredPlans(JSON.stringify({ version: 1, plans: {} }))).toEqual([])
  })

  it('skips invalid entries and keeps the valid ones', () => {
    const raw = stored([
      plan({ id: 'ok-1' }),
      null,
      'text',
      { ...plan(), id: '' },
      { ...plan(), id: 'bad-name', name: '   ' },
      { ...plan(), id: 'bad-date', savedAt: 'yesterday' },
      { ...plan(), id: 'bad-distance', selection: '20K' },
      { ...plan(), id: 'bad-time', minutes: -1 },
      { ...plan(), id: 'string-time', minutes: '50' },
      { ...plan(), id: 'bad-strategy', strategy: 'fast' },
      { ...plan(), id: 'bad-percent', negativePercent: '2' },
      { ...plan(), id: 'bad-custom', selection: 'custom', customKm: 0 },
      plan({ id: 'ok-2', name: 'Bilbao' }),
    ])
    expect(parseStoredPlans(raw).map((p) => p.id)).toEqual(['ok-1', 'ok-2'])
  })

  it('normalizes stored names', () => {
    expect(parseStoredPlans(stored([{ ...plan(), name: '  Santander   10K ' }]))[0]!.name).toBe('Santander 10K')
  })

  it('rejects a stored name over the length limit', () => {
    expect(parseStoredPlans(stored([{ ...plan(), name: 'x'.repeat(MAX_PLAN_NAME_LENGTH + 1) }]))).toEqual([])
  })

  it('drops extra keys and __proto__ from stored entries', () => {
    const raw = `{"version":1,"plans":[${JSON.stringify({ ...plan(), extra: 'x' }).slice(0, -1)},"__proto__":{"polluted":true}}]}`
    const [parsed] = parseStoredPlans(raw)
    expect(Object.keys(parsed!).sort()).toEqual(Object.keys(plan()).sort())
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('accepts null time fields mixed with valid ones', () => {
    const [parsed] = parseStoredPlans(stored([{ ...plan(), hours: null, minutes: 45, seconds: null }]))
    expect(parsed).toMatchObject({ hours: null, minutes: 45, seconds: null })
  })

  it('clears a stray customKm on a preset plan', () => {
    expect(parseStoredPlans(stored([{ ...plan(), selection: '10K', customKm: -3 }]))[0]!.customKm).toBeNull()
    expect(parseStoredPlans(stored([{ ...plan(), selection: 'custom', customKm: 15 }]))[0]!.customKm).toBe(15)
  })

  it('keeps the first of duplicate ids', () => {
    const result = readStoredPlans(stored([plan({ id: 'a', name: 'X' }), plan({ id: 'a', name: 'Y' })]))
    expect(result.plans.map((p) => p.name)).toEqual(['X'])
    expect(result.discarded).toBe(1)
  })

  it('keeps the first of names that differ only in case, spacing or Unicode form', () => {
    const result = readStoredPlans(
      stored([
        plan({ id: 'a', name: 'Café Race' }),
        plan({ id: 'b', name: 'café  race' }),
        plan({ id: 'c', name: 'CAFÉ RACE' }),
      ]),
    )
    expect(result.plans.map((p) => p.id)).toEqual(['a'])
    expect(result.discarded).toBe(2)
  })
})

describe('readStoredPlans', () => {
  it('reports nothing lost for empty or clean data', () => {
    expect(readStoredPlans(null)).toEqual({ plans: [], discarded: 0, unreadable: false })
    expect(readStoredPlans(stored([plan()]))).toMatchObject({ discarded: 0, unreadable: false })
  })

  it.each(['{oops', '42', 'null', stored([plan()], 2), JSON.stringify({ version: 1, plans: 'x' })])(
    'flags %j as unreadable',
    (raw) => {
      expect(readStoredPlans(raw)).toEqual({ plans: [], discarded: 0, unreadable: true })
    },
  )

  it('counts invalid and over-limit entries as discarded', () => {
    const many = Array.from({ length: MAX_SAVED_PLANS + 2 }, (_, i) => plan({ id: `p${i}`, name: `Race ${i}` }))
    expect(readStoredPlans(stored([...many, null])).discarded).toBe(3)
  })
})

describe('plan names', () => {
  it.each([
    ['  Santander 10K ', 'Santander 10K'],
    ['Santander \t  10K', 'Santander 10K'],
    ['café', 'café'],
  ])('normalizePlanName(%j) is %j', (raw, expected) => {
    expect(normalizePlanName(raw)).toBe(expected)
  })

  it('matches names case-insensitively after normalizing', () => {
    expect(planNameKey('  SANTANDER   10k')).toBe(planNameKey('santander 10K'))
  })

  it('measures the length after normalizing', () => {
    expect(validatePlanName(`a${' '.repeat(50)}b`)).toBeNull()
  })

  it(`keeps at most ${MAX_SAVED_PLANS} plans`, () => {
    const many = Array.from({ length: MAX_SAVED_PLANS + 5 }, (_, i) => plan({ id: `p${i}`, name: `Race ${i}` }))
    expect(parseStoredPlans(stored(many))).toHaveLength(MAX_SAVED_PLANS)
  })
})

describe('describePlan / describeStrategy', () => {
  it('summarizes a saved plan', () => {
    expect(describePlan(plan())).toEqual({
      distance: '10K (10 km)',
      targetTime: '00:50:00',
      pace: '5:00 /km',
      strategy: 'Even split',
    })
  })

  it('describes a marathon negative split', () => {
    expect(describePlan(plan({ selection: 'MARATHON', hours: 3, minutes: 30, strategy: 'negative', negativePercent: 3 }))).toEqual({
      distance: 'Marathon (42.195 km)',
      targetTime: '03:30:00',
      pace: '4:59 /km',
      strategy: 'Negative split (3%)',
    })
  })

  it('labels strategies', () => {
    expect(describeStrategy('even', 5)).toBe('Even split')
    expect(describeStrategy('negative', 2)).toBe('Negative split (2%)')
  })
})

describe('buildPlanSummary', () => {
  it('builds the exact text for a 10K even split', () => {
    const text = buildPlanSummary({
      name: '  Santander 10K ',
      selection: '10K',
      distanceKm: 10,
      totalSeconds: 3000,
      strategy: 'even',
      negativePercent: 2,
      splits: generateSplits(10, 3000, 'even').slice(0, 2),
    })
    expect(text).toBe(
      [
        'PaceZone race plan: Santander 10K',
        'Distance: 10K (10 km)',
        'Target time: 00:50:00',
        'Average pace: 5:00 /km · 12.00 km/h',
        'Strategy: Even split (same pace every km)',
        '',
        'Km       Pace    Split    Cumulative',
        '1        5:00    5:00     00:05:00',
        '2        5:00    5:00     00:10:00',
      ].join('\n'),
    )
  })

  it('omits the name when none is given', () => {
    const base = { selection: '10K', distanceKm: 10, totalSeconds: 3000, strategy: 'even', negativePercent: 2, splits: [] } as const
    expect(buildPlanSummary(base).split('\n')[0]).toBe('PaceZone race plan')
    expect(buildPlanSummary({ ...base, name: '   ' }).split('\n')[0]).toBe('PaceZone race plan')
  })

  it('includes every split of a marathon negative split, ending at 42.195 km', () => {
    const splits = generateSplits(42.195, 12600, 'negative', 2)
    const lines = buildPlanSummary({
      name: 'Valencia',
      selection: 'MARATHON',
      distanceKm: 42.195,
      totalSeconds: 12600,
      strategy: 'negative',
      negativePercent: 2,
      splits,
    }).split('\n')
    expect(lines[1]).toBe('Distance: Marathon (42.195 km)')
    expect(lines[4]).toBe('Strategy: Negative split (second half 2% faster)')
    expect(lines).toHaveLength(7 + 43)
    expect(lines[7]).toBe('1        5:02    5:02     00:05:02')
    expect(lines.at(-1)).toBe('42.195   4:56    0:58     03:30:00')
  })

  it('labels a custom distance', () => {
    const text = buildPlanSummary({
      selection: 'custom',
      distanceKm: 15,
      totalSeconds: 4500,
      strategy: 'even',
      negativePercent: 2,
      splits: [],
    })
    expect(text).toContain('Distance: Custom (15 km)')
    expect(text).toContain('Average pace: 5:00 /km · 12.00 km/h')
  })

  it('throws for an invalid distance or time', () => {
    const base = { selection: '10K', strategy: 'even', negativePercent: 2, splits: [] } as const
    expect(() => buildPlanSummary({ ...base, distanceKm: 0, totalSeconds: 3000 })).toThrow('Distance must be greater than zero.')
    expect(() => buildPlanSummary({ ...base, distanceKm: 10, totalSeconds: 0 })).toThrow('Finish time must be greater than zero.')
  })
})
