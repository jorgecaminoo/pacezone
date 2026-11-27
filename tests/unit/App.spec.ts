import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '@/App.vue'

const pace = (w: ReturnType<typeof mount>) => w.get('[data-testid="result-pace"]').text()
const speed = (w: ReturnType<typeof mount>) => w.get('[data-testid="result-speed"]').text()

describe('App (US-01 pace calculator)', () => {
  it('renders the title with 10K selected and empty results', () => {
    const wrapper = mount(App)
    expect(wrapper.find('h1').text()).toBe('PaceZone')
    expect(wrapper.get('[data-testid="distance-10K"]').attributes('aria-pressed')).toBe('true')
    expect(pace(wrapper)).toBe('—')
    expect(wrapper.find('[data-testid="time-errors"]').exists()).toBe(false)
  })

  it('calculates 10K in 50:00 as 5:00 /km and 12.00 km/h', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    expect(pace(wrapper)).toBe('5:00')
    expect(speed(wrapper)).toBe('12.00')
  })

  it('updates in real time when switching to the marathon', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-hours"]').setValue('3')
    await wrapper.get('[data-testid="time-minutes"]').setValue('30')
    await wrapper.get('[data-testid="distance-MARATHON"]').trigger('click')
    expect(pace(wrapper)).toBe('4:59')
    expect(speed(wrapper)).toBe('12.06')
  })

  it('supports a custom distance', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="distance-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-km"]').setValue('15')
    await wrapper.get('[data-testid="time-hours"]').setValue('1')
    await wrapper.get('[data-testid="time-minutes"]').setValue('15')
    expect(pace(wrapper)).toBe('5:00')
  })

  it('shows a validation message for a negative time and hides the result', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('-5')
    expect(wrapper.get('[data-testid="time-errors"]').text()).toContain("can't be negative")
    expect(pace(wrapper)).toBe('—')
  })

  it('asks for a custom distance when Custom is selected with a time but no km', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="distance-custom"]').trigger('click')
    expect(wrapper.get('[data-testid="custom-km-error"]').text()).toBe('Enter a distance in km.')
    expect(pace(wrapper)).toBe('—')
  })

  it('shows an error instead of a wrong pace when the hours field holds invalid text', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="distance-MARATHON"]').trigger('click')
    await wrapper.get('[data-testid="time-minutes"]').setValue('30')
    const hours = wrapper.get('[data-testid="time-hours"]')
    Object.defineProperty(hours.element, 'validity', { value: { badInput: true } })
    ;(hours.element as HTMLInputElement).value = ''
    await hours.trigger('input')
    expect(wrapper.get('[data-testid="time-errors"]').text()).toContain('Enter whole hours.')
    expect(pace(wrapper)).toBe('—')
  })

  describe('US-02 split strategy', () => {
    it('shows a placeholder until the input is valid, then an even split table', async () => {
      const wrapper = mount(App)
      expect(wrapper.find('[data-testid="splits-empty"]').exists()).toBe(true)
      await wrapper.get('[data-testid="time-minutes"]').setValue('50')
      const rows = wrapper.findAll('[data-testid="split-row"]')
      expect(rows).toHaveLength(10)
      expect(rows[0]!.text()).toContain('00:05:00')
      expect(wrapper.get('[data-testid="split-finish"]').text()).toBe('00:50:00')
    })

    it('Marathon 3:30:00 with a negative split ends at 42.195 km and 03:30:00', async () => {
      const wrapper = mount(App)
      await wrapper.get('[data-testid="distance-MARATHON"]').trigger('click')
      await wrapper.get('[data-testid="time-hours"]').setValue('3')
      await wrapper.get('[data-testid="time-minutes"]').setValue('30')
      await wrapper.get('[data-testid="strategy-negative"]').trigger('change')

      const rows = wrapper.findAll('[data-testid="split-row"]')
      expect(rows).toHaveLength(43)
      expect(rows[0]!.text()).toContain('5:02 /km')
      expect(rows[41]!.text()).toContain('4:56 /km')
      expect(rows[42]!.text()).toContain('42.195')
      expect(rows[42]!.text()).toContain('03:30:00')
      expect(wrapper.get('[data-testid="split-finish"]').text()).toBe('03:30:00')
    })

    it('changing the percentage updates the table but not the average pace', async () => {
      const wrapper = mount(App)
      await wrapper.get('[data-testid="time-minutes"]').setValue('50')
      await wrapper.get('[data-testid="strategy-negative"]').trigger('change')
      await wrapper.get('[data-testid="percent-4"]').trigger('change')
      expect(wrapper.findAll('[data-testid="split-row"]')[0]!.text()).toContain('5:06')
      expect(wrapper.get('[data-testid="result-pace"]').text()).toBe('5:00')
      expect(wrapper.get('[data-testid="split-finish"]').text()).toBe('00:50:00')
    })
  })

  it('shows a validation message for a zero custom distance', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="distance-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-km"]').setValue('0')
    expect(wrapper.text()).toContain('Distance must be greater than zero.')
    expect(pace(wrapper)).toBe('—')
  })
})
