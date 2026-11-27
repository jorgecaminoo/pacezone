import { describe, expect, it } from 'vitest'
import { parseNumberEvent, parseNumberInput } from '@/components/parseNumberInput'

describe('parseNumberInput', () => {
  it.each([
    ['50', 50],
    ['  7 ', 7],
    ['15.5', 15.5],
    ['1,5', 1.5],
    ['-3', -3],
    ['0', 0],
  ])('parses %j as %d', (raw, expected) => {
    expect(parseNumberInput(raw)).toBe(expected)
  })

  it('parses "-0" as negative zero', () => {
    expect(Object.is(parseNumberInput('-0'), -0)).toBe(true)
  })

  it.each(['', '   '])('returns null for blank input %j', (raw) => {
    expect(parseNumberInput(raw)).toBeNull()
  })

  it('returns NaN for text that is not a number', () => {
    expect(parseNumberInput('abc')).toBeNaN()
  })

  it('returns NaN when the browser flags bad input, even though the value is empty', () => {
    expect(parseNumberInput('', true)).toBeNaN()
  })
})

describe('parseNumberEvent', () => {
  function inputEvent(value: string, badInput: boolean): Event {
    const input = document.createElement('input')
    input.type = 'number'
    input.value = value
    Object.defineProperty(input, 'validity', { value: { badInput } })
    const event = new Event('input')
    Object.defineProperty(event, 'target', { value: input })
    return event
  }

  it('reads the value of the event target', () => {
    expect(parseNumberEvent(inputEvent('42', false))).toBe(42)
  })

  it('treats an empty value as blank when the input is valid', () => {
    expect(parseNumberEvent(inputEvent('', false))).toBeNull()
  })

  it('treats an empty value with badInput (e.g. "3e") as NaN', () => {
    expect(parseNumberEvent(inputEvent('', true))).toBeNaN()
  })
})
