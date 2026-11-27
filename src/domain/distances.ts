/** Supported race distances, in kilometers. */
export const RACE_DISTANCES = {
  '5K': 5,
  '10K': 10,
  HALF_MARATHON: 21.0975,
  MARATHON: 42.195,
} as const

export type RaceId = keyof typeof RACE_DISTANCES

export interface RaceOption {
  id: RaceId
  label: string
  km: number
}

export const RACE_OPTIONS: readonly RaceOption[] = [
  { id: '5K', label: '5K', km: RACE_DISTANCES['5K'] },
  { id: '10K', label: '10K', km: RACE_DISTANCES['10K'] },
  { id: 'HALF_MARATHON', label: 'Half Marathon', km: RACE_DISTANCES.HALF_MARATHON },
  { id: 'MARATHON', label: 'Marathon', km: RACE_DISTANCES.MARATHON },
]
