import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '@/App.vue'
import { PLANS_BACKUP_KEY, PLANS_STORAGE_KEY } from '@/composables/useSavedPlans'

const pace = (w: ReturnType<typeof mount>) => w.get('[data-testid="result-pace"]').text()
const speed = (w: ReturnType<typeof mount>) => w.get('[data-testid="result-speed"]').text()

beforeEach(() => {
  window.localStorage.clear()
})

describe('App (US-03 saved plans and copy)', () => {
  let writeText: ReturnType<typeof vi.fn>

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard')
    vi.useRealTimers()
  })

  async function enterMarathonNegative(wrapper: ReturnType<typeof mount>) {
    await wrapper.get('[data-testid="distance-MARATHON"]').trigger('click')
    await wrapper.get('[data-testid="time-hours"]').setValue('3')
    await wrapper.get('[data-testid="time-minutes"]').setValue('30')
    await wrapper.get('[data-testid="strategy-negative"]').trigger('change')
  }

  it('disables saving and copying until the input is valid', () => {
    const wrapper = mount(App)
    expect(wrapper.get('[data-testid="save-plan"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="copy-plan"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-testid="plans-empty"]').exists()).toBe(true)
  })

  it('saves, loads back, and deletes a plan', async () => {
    const wrapper = mount(App)
    await enterMarathonNegative(wrapper)
    await wrapper.get('[data-testid="plan-name"]').setValue('Valencia Marathon')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')

    expect(wrapper.get('[data-testid="save-plan-feedback"]').text()).toBe('Saved “Valencia Marathon” ✓')
    expect(wrapper.findAll('[data-testid="plan-card"]')).toHaveLength(1)
    expect(window.localStorage.getItem(PLANS_STORAGE_KEY)).toContain('Valencia Marathon')

    // Change everything, then load the plan back.
    await wrapper.get('[data-testid="distance-5K"]').trigger('click')
    await wrapper.get('[data-testid="time-hours"]').setValue('')
    await wrapper.get('[data-testid="time-minutes"]').setValue('20')
    await wrapper.get('[data-testid="strategy-even"]').trigger('change')
    await wrapper.get('[data-testid="plan-name"]').setValue('')
    expect(pace(wrapper)).toBe('4:00')

    await wrapper.get('[data-testid="load-plan"]').trigger('click')
    expect(wrapper.get('[data-testid="distance-MARATHON"]').attributes('aria-pressed')).toBe('true')
    expect((wrapper.get('[data-testid="time-hours"]').element as HTMLInputElement).value).toBe('3')
    expect((wrapper.get('[data-testid="strategy-negative"]').element as HTMLInputElement).checked).toBe(true)
    expect((wrapper.get('[data-testid="plan-name"]').element as HTMLInputElement).value).toBe('Valencia Marathon')
    expect(wrapper.get('[data-testid="save-plan-feedback"]').text()).toBe('Loaded “Valencia Marathon” ✓')
    expect(pace(wrapper)).toBe('4:59')
    expect(wrapper.get('[data-testid="split-finish"]').text()).toBe('03:30:00')

    await wrapper.get('[data-testid="delete-plan"]').trigger('click')
    await wrapper.get('[data-testid="confirm-delete"]').trigger('click')
    expect(wrapper.find('[data-testid="plans-empty"]').exists()).toBe(true)
    expect(window.localStorage.getItem(PLANS_STORAGE_KEY)).not.toContain('Valencia Marathon')
  })

  it('updates a plan saved again under the same name', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="plan-name"]').setValue('Santander 10K')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')
    await wrapper.get('[data-testid="time-minutes"]').setValue('48')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')
    expect(wrapper.get('[data-testid="save-plan-feedback"]').text()).toBe('Updated “Santander 10K” ✓')
    const cards = wrapper.findAll('[data-testid="plan-card"]')
    expect(cards).toHaveLength(1)
    expect(cards[0]!.text()).toContain('00:48:00')
  })

  it('shows a name error and clears it when the user types', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')
    expect(wrapper.get('[data-testid="save-plan-feedback"]').text()).toBe('Give your race plan a name.')
    await wrapper.get('[data-testid="plan-name"]').setValue('S')
    expect(wrapper.get('[data-testid="save-plan-feedback"]').text()).toBe('')
  })

  it('restores saved plans after a reload', async () => {
    const first = mount(App)
    await first.get('[data-testid="time-minutes"]').setValue('50')
    await first.get('[data-testid="plan-name"]').setValue('Santander 10K')
    await first.get('[data-testid="save-plan-form"]').trigger('submit')
    first.unmount()

    const second = mount(App)
    expect(second.get('[data-testid="plan-name-label"]').text()).toBe('Santander 10K')
  })

  it('copies a formatted race plan and shows "Copied!" for 2 seconds', async () => {
    vi.useFakeTimers()
    const wrapper = mount(App)
    await enterMarathonNegative(wrapper)
    await wrapper.get('[data-testid="plan-name"]').setValue('Valencia Marathon')
    await wrapper.get('[data-testid="copy-plan"]').trigger('click')
    await flushPromises()

    const text = writeText.mock.calls[0]![0] as string
    expect(text.split('\n').slice(0, 5)).toEqual([
      'PaceZone race plan: Valencia Marathon',
      'Distance: Marathon (42.195 km)',
      'Target time: 03:30:00',
      'Average pace: 4:59 /km · 12.06 km/h',
      'Strategy: Negative split (second half 2% faster)',
    ])
    expect(text.split('\n').at(-1)).toBe('42.195   4:56    0:58     03:30:00')
    expect(wrapper.get('[data-testid="copy-plan-label"]').text()).toBe('Copied!')

    vi.advanceTimersByTime(2000)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-testid="copy-plan-label"]').text()).toBe('Copy race plan')
  })

  it('shows a storage warning and says "for this session only" when writes are blocked', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="plan-name"]').setValue('Santander 10K')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')
    expect(wrapper.get('[data-testid="storage-error"]').text()).toContain("Couldn't save to this browser's storage")
    const feedback = wrapper.get('[data-testid="save-plan-feedback"]')
    expect(feedback.text()).toBe('Saved “Santander 10K” for this session only')
    expect(feedback.classes()).toContain('text-red-600')
    expect(wrapper.findAll('[data-testid="plan-card"]')).toHaveLength(1)
    spy.mockRestore()
  })

  it('warns, and keeps a backup, when stored plans cannot be read', async () => {
    const original = JSON.stringify({ version: 2, plans: [{ id: 'future', name: 'From a newer version' }] })
    window.localStorage.setItem(PLANS_STORAGE_KEY, original)
    const wrapper = mount(App)
    expect(wrapper.get('[data-testid="data-warning"]').text()).toContain("couldn't be read")
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="plan-name"]').setValue('Santander 10K')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')
    expect(window.localStorage.getItem(PLANS_BACKUP_KEY)).toBe(original)
  })

  it('normalizes the saved name in the input', async () => {
    const wrapper = mount(App)
    await wrapper.get('[data-testid="time-minutes"]').setValue('50')
    await wrapper.get('[data-testid="plan-name"]').setValue('  Santander   10K ')
    await wrapper.get('[data-testid="save-plan-form"]').trigger('submit')
    expect((wrapper.get('[data-testid="plan-name"]').element as HTMLInputElement).value).toBe('Santander 10K')
  })
})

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
