import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TimeInput from '@/components/TimeInput.vue'
import type { TimeValidationError } from '@/domain/time'

function mountInput(errors: TimeValidationError[] = [], hours: number | null = null, minutes: number | null = null) {
  return mount(TimeInput, { props: { hours, minutes, seconds: null, errors } })
}

describe('TimeInput', () => {
  it('renders labelled hour, minute and second inputs', () => {
    const wrapper = mountInput()
    for (const field of ['hours', 'minutes', 'seconds']) {
      const input = wrapper.get(`[data-testid="time-${field}"]`)
      expect(wrapper.find(`label[for="${input.attributes('id')}"]`).exists()).toBe(true)
    }
  })

  it('shows current values and blanks for null', () => {
    const wrapper = mountInput([], 1, 45)
    expect((wrapper.get('[data-testid="time-hours"]').element as HTMLInputElement).value).toBe('1')
    expect((wrapper.get('[data-testid="time-minutes"]').element as HTMLInputElement).value).toBe('45')
    expect((wrapper.get('[data-testid="time-seconds"]').element as HTMLInputElement).value).toBe('')
  })

  it('emits update with the field and parsed value', async () => {
    const wrapper = mountInput()
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="time-seconds"]').setValue('')
    expect(wrapper.emitted('update')).toEqual([
      ['minutes', 50],
      ['seconds', null],
    ])
  })

  it('emits NaN when the browser rejects the typed text (e.g. "3e")', async () => {
    const wrapper = mountInput()
    const input = wrapper.get('[data-testid="time-hours"]')
    Object.defineProperty(input.element, 'validity', { value: { badInput: true } })
    ;(input.element as HTMLInputElement).value = ''
    await input.trigger('input')
    const [[field, value]] = wrapper.emitted('update') as [[string, number]]
    expect(field).toBe('hours')
    expect(value).toBeNaN()
  })

  it('caps the hours input at the domain maximum', () => {
    expect(mountInput().get('[data-testid="time-hours"]').attributes('max')).toBe('99')
  })

  it('points aria-describedby at the errors only for invalid fields', () => {
    const wrapper = mountInput([{ field: 'minutes', code: 'MINUTES_OUT_OF_RANGE', message: 'Minutes must be between 0 and 59.' }])
    expect(wrapper.get('[data-testid="time-minutes"]').attributes('aria-describedby')).toBe('time-errors')
    expect(wrapper.get('[data-testid="time-hours"]').attributes('aria-describedby')).toBeUndefined()
  })

  it('shows no error list when there are no errors', () => {
    expect(mountInput().find('[data-testid="time-errors"]').exists()).toBe(false)
  })

  it('shows messages and flags only the invalid field', () => {
    const wrapper = mountInput([{ field: 'seconds', code: 'SECONDS_OUT_OF_RANGE', message: 'Seconds must be between 0 and 59.' }])
    expect(wrapper.get('[data-testid="time-errors"]').text()).toBe('Seconds must be between 0 and 59.')
    expect(wrapper.get('[data-testid="time-seconds"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('[data-testid="time-minutes"]').attributes('aria-invalid')).toBe('false')
  })

  it('flags every field for a zero total time', () => {
    const wrapper = mountInput([{ field: 'total', code: 'TIME_ZERO', message: 'Finish time must be greater than zero.' }])
    for (const field of ['hours', 'minutes', 'seconds']) {
      expect(wrapper.get(`[data-testid="time-${field}"]`).attributes('aria-invalid')).toBe('true')
    }
  })
})
