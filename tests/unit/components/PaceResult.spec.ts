import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PaceResult from '@/components/PaceResult.vue'

describe('PaceResult', () => {
  it('shows placeholders and a hint when there is no result', () => {
    const wrapper = mount(PaceResult, { props: { result: null } })
    expect(wrapper.get('[data-testid="result-pace"]').text()).toBe('—')
    expect(wrapper.get('[data-testid="result-speed"]').text()).toBe('—')
    expect(wrapper.get('[data-testid="result-hint"]').text()).toContain('enter your target time')
  })

  it('shows the formatted pace and speed', () => {
    const wrapper = mount(PaceResult, {
      props: { result: { pace: '4:59', speed: '12.06', distanceKm: 42.195, totalSeconds: 12600 } },
    })
    expect(wrapper.get('[data-testid="result-pace"]').text()).toBe('4:59')
    expect(wrapper.get('[data-testid="result-speed"]').text()).toBe('12.06')
    expect(wrapper.text()).toContain('/km')
    expect(wrapper.text()).toContain('km/h')
    expect(wrapper.get('[data-testid="result-hint"]').text()).toContain('42.195 km')
  })
})
