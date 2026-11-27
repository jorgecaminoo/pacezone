/**
 * Converts a raw `<input type="number">` value into a number.
 *
 * - Blank input → `null` (the field is empty).
 * - Text the browser can't parse (e.g. `3e`, `-`) → `NaN`. For such input browsers report
 *   `value === ''` with `validity.badInput === true`, so callers must pass that flag;
 *   otherwise an invalid entry would be mistaken for an empty field and silently count as 0.
 */
export function parseNumberInput(raw: string, badInput = false): number | null {
  if (badInput) return Number.NaN
  const trimmed = raw.trim()
  if (trimmed === '') return null
  return Number(trimmed.replace(',', '.'))
}

/** Reads and parses the value of a number input from an input event. */
export function parseNumberEvent(event: Event): number | null {
  const input = event.target as HTMLInputElement
  return parseNumberInput(input.value, input.validity.badInput)
}
