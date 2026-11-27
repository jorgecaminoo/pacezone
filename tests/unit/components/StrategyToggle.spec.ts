import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import StrategyToggle from '@/components/StrategyToggle.vue'
import type { Strategy } from '@/domain/splits'

const mountToggle = (strategy: Strategy = 'even', negativePercent = 2) =>
  mount(StrategyToggle, { props: { strategy, negativePercent } })

describe('StrategyToggle', () => {
  it('renders both strategies as radio options with the current one checked', () => {
    const wrapper = mountToggle('even')
    const even = wrapper.get('[data-testid="strategy-even"]').element as HTMLInputElement
    const negative = wrapper.get('[data-testid="strategy-negative"]').element as HTMLInputElement
    expect(even.type).toBe('radio')
    expect(even.checked).toBe(true)
    expect(negative.checked).toBe(false)
    expect(wrapper.text()).toContain('Even split')
    expect(wrapper.text()).toContain('Negative split')
  })

  it.each(['even', 'negative'] as const)('emits update:strategy(%s) on change', async (id) => {
    const wrapper = mountToggle(id === 'even' ? 'negative' : 'even')
    await wrapper.get(`[data-testid="strategy-${id}"]`).trigger('change')
    expect(wrapper.emitted('update:strategy')).toEqual([[id]])
  })

  it('hides the percentage picker for an even split', () => {
    expect(mountToggle('even').find('[data-testid="negative-percent"]').exists()).toBe(false)
  })

  it('shows 1–5% for a negative split with the current value checked', () => {
    const wrapper = mountToggle('negative', 3)
    const picker = wrapper.get('[data-testid="negative-percent"]')
    expect(picker.findAll('input').map((i) => (i.element as HTMLInputElement).value)).toEqual(['1', '2', '3', '4', '5'])
    expect((wrapper.get('[data-testid="percent-3"]').element as HTMLInputElement).checked).toBe(true)
    const labelId = picker.get('[role="radiogroup"]').attributes('aria-labelledby')!
    expect(picker.get(`#${CSS.escape(labelId)}`).text()).toBe('Second half faster by')
  })

  it.each([0, 2.5, 7])('checks no percentage when the value (%s) is not one of the options', (percent) => {
    const wrapper = mountToggle('negative', percent)
    const checked = wrapper.findAll('[data-testid^="percent-"]').filter((i) => (i.element as HTMLInputElement).checked)
    expect(checked).toHaveLength(0)
  })

  it('uses unique radio-group names when two toggles share a page', () => {
    const Page = defineComponent({
      components: { StrategyToggle },
      template: `
        <StrategyToggle strategy="negative" :negative-percent="2" />
        <StrategyToggle strategy="negative" :negative-percent="2" />`,
    })
    const wrapper = mount(Page)
    const names = (testId: string) => wrapper.findAll(`[data-testid="${testId}"]`).map((i) => i.attributes('name'))
    const [evenA, evenB] = names('strategy-even')
    const [percentA, percentB] = names('percent-2')
    expect(evenA).not.toBe(evenB)
    expect(percentA).not.toBe(percentB)
    expect(evenA).not.toBe(percentA)
  })

  it('emits update:negativePercent as a number', async () => {
    const wrapper = mountToggle('negative', 2)
    await wrapper.get('[data-testid="percent-5"]').trigger('change')
    expect(wrapper.emitted('update:negativePercent')).toEqual([[5]])
  })
})
