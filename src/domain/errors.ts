/** Machine-readable validation error codes shared by the domain layer. */
export type ValidationCode =
  | 'TIME_ZERO'
  | 'TIME_NEGATIVE'
  | 'TIME_NOT_INTEGER'
  | 'TIME_INVALID'
  | 'HOURS_OUT_OF_RANGE'
  | 'MINUTES_OUT_OF_RANGE'
  | 'SECONDS_OUT_OF_RANGE'
  | 'DISTANCE_REQUIRED'
  | 'DISTANCE_NOT_POSITIVE'
  | 'DISTANCE_TOO_SMALL'
  | 'DISTANCE_TOO_LARGE'
  | 'INVALID_PACE'
  | 'INVALID_SPEED'
  | 'INVALID_DURATION'
  | 'NEGATIVE_PERCENT_OUT_OF_RANGE'
  | 'PLAN_NAME_REQUIRED'
  | 'PLAN_NAME_TOO_LONG'
  | 'PLAN_INVALID'
  | 'PLAN_LIMIT_REACHED'

/** Thrown by domain calculations when called with invalid input. */
export class PaceError extends Error {
  readonly code: ValidationCode

  constructor(code: ValidationCode, message: string) {
    super(message)
    this.name = 'PaceError'
    this.code = code
  }
}
