import { describe, expect, it } from 'vitest'
import { RACE_DISTANCES, RACE_OPTIONS } from '@/domain/distances'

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
