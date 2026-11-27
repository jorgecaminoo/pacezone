import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DistanceSelector from '@/components/DistanceSelector.vue'
import type { DistanceSelection } from '@/composables/usePaceCalculator'
import type { DistanceValidationError } from '@/domain/distances'

function mountSelector(
  selection: DistanceSelection = '10K',
  customKm: number | null = null,
  error: DistanceValidationError | null = null,
) {
  return mount(DistanceSelector, { props: { selection, customKm, error } })
}

describe('DistanceSelector', () => {
  it('renders the four preset distances plus a custom option', () => {
    const wrapper = mountSelector()
    const buttons = wrapper.findAll('button')
    expect(buttons.map((b) => b.find('span').text())).toEqual(['5K', '10K', 'Half Marathon', 'Marathon', 'Custom'])
    expect(wrapper.text()).toContain('21.0975 km')
    expect(wrapper.text()).toContain('42.195 km')
  })

  it('marks only the selected distance as pressed', () => {
    const wrapper = mountSelector('MARATHON')
    expect(wrapper.get('[data-testid="distance-MARATHON"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="distance-10K"]').attributes('aria-pressed')).toBe('false')
  })

  it.each(['5K', '10K', 'HALF_MARATHON', 'MARATHON', 'custom'] as const)('emits select(%s) on click', async (id) => {
    const wrapper = mountSelector()
    await wrapper.get(`[data-testid="distance-${id}"]`).trigger('click')
    expect(wrapper.emitted('select')).toEqual([[id]])
  })

  it('hides the custom input unless custom is selected', () => {
    expect(mountSelector('10K').find('[data-testid="custom-km"]').exists()).toBe(false)
    expect(mountSelector('custom').find('[data-testid="custom-km"]').exists()).toBe(true)
  })

  it('emits the parsed custom distance, or null when cleared', async () => {
    const wrapper = mountSelector('custom')
    const input = wrapper.get('[data-testid="custom-km"]')
    await input.setValue('15.5')
    await input.setValue('')
    expect(wrapper.emitted('update:customKm')).toEqual([[15.5], [null]])
  })

  it('shows the validation message and marks the input invalid', () => {
    const wrapper = mountSelector('custom', 0, {
      code: 'DISTANCE_NOT_POSITIVE',
      message: 'Distance must be greater than zero.',
    })
    expect(wrapper.get('[data-testid="custom-km-error"]').text()).toBe('Distance must be greater than zero.')
    expect(wrapper.get('[data-testid="custom-km"]').attributes('aria-invalid')).toBe('true')
  })
})
