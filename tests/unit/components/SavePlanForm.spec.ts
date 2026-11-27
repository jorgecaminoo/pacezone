import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SavePlanForm from '@/components/SavePlanForm.vue'
import type { SaveFeedback } from '@/components/types'

const mountForm = (props: { name?: string; canSave?: boolean; feedback?: SaveFeedback | null } = {}) =>
  mount(SavePlanForm, { props: { name: '', canSave: true, feedback: null, ...props } })

describe('SavePlanForm', () => {
  it('renders a labelled name input with a 40-character limit', () => {
    const wrapper = mountForm({ name: 'Santander 10K' })
    const input = wrapper.get('[data-testid="plan-name"]')
    expect(wrapper.get('label[for="plan-name"]').text()).toBe('Race name')
    expect((input.element as HTMLInputElement).value).toBe('Santander 10K')
    expect(input.attributes('maxlength')).toBe('40')
  })

  it('emits update:name while typing', async () => {
    const wrapper = mountForm()
    await wrapper.get('[data-testid="plan-name"]').setValue('Bilbao')
    expect(wrapper.emitted('update:name')).toEqual([['Bilbao']])
  })

  it('emits save on submit (button click or Enter)', async () => {
    const wrapper = mountForm({ name: 'Bilbao' })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')).toHaveLength(1)
  })

  it('disables the button and shows a hint when the calculation is invalid', () => {
    const wrapper = mountForm({ canSave: false })
    expect(wrapper.get('[data-testid="save-plan"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="save-plan-hint"]').text()).toContain('valid distance and target time')
  })

  it('enables the button and hides the hint when the calculation is valid', () => {
    const wrapper = mountForm({ canSave: true })
    expect(wrapper.get('[data-testid="save-plan"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[data-testid="save-plan-hint"]').exists()).toBe(false)
  })

  it('points aria-describedby at the hint only while it is shown', () => {
    expect(mountForm({ canSave: true }).get('[data-testid="plan-name"]').attributes('aria-describedby')).toBe('save-plan-feedback')
    expect(mountForm({ canSave: false }).get('[data-testid="plan-name"]').attributes('aria-describedby')).toBe(
      'save-plan-feedback save-plan-hint',
    )
  })

  it('shows a success message in a live region, with a decorative check mark', () => {
    const wrapper = mountForm({ feedback: { kind: 'success', message: 'Saved “Bilbao”' } })
    const feedback = wrapper.get('[data-testid="save-plan-feedback"]')
    expect(feedback.text()).toBe('Saved “Bilbao” ✓')
    expect(feedback.get('[aria-hidden="true"]').text()).toBe('✓')
    expect(feedback.attributes('aria-live')).toBe('polite')
    expect(feedback.classes()).toContain('text-emerald-700')
    expect(wrapper.get('[data-testid="plan-name"]').attributes('aria-invalid')).toBe('false')
  })

  it('shows an error message and marks the input invalid', () => {
    const wrapper = mountForm({ feedback: { kind: 'error', message: 'Give your race plan a name.' } })
    expect(wrapper.get('[data-testid="save-plan-feedback"]').classes()).toContain('text-red-600')
    expect(wrapper.get('[data-testid="save-plan-feedback"]').find('[aria-hidden="true"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="plan-name"]').attributes('aria-invalid')).toBe('true')
  })
})
