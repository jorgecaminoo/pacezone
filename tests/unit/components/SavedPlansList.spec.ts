import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import SavedPlansList from '@/components/SavedPlansList.vue'
import type { SavedPlan } from '@/domain/plans'

const plans: SavedPlan[] = [
  {
    id: 'a',
    name: 'Santander 10K',
    savedAt: '2026-11-27T10:00:00.000Z',
    selection: '10K',
    customKm: null,
    hours: null,
    minutes: 50,
    seconds: null,
    strategy: 'even',
    negativePercent: 2,
  },
  {
    id: 'b',
    name: 'Valencia Marathon',
    savedAt: '2026-11-20T10:00:00.000Z',
    selection: 'MARATHON',
    customKm: null,
    hours: 3,
    minutes: 30,
    seconds: 0,
    strategy: 'negative',
    negativePercent: 3,
  },
]

const mountList = (list: SavedPlan[] = plans) => mount(SavedPlansList, { props: { plans: list } })

describe('SavedPlansList', () => {
  it('shows an empty state when there are no plans', () => {
    const wrapper = mountList([])
    expect(wrapper.get('[data-testid="plans-empty"]').text()).toContain('No saved plans yet')
    expect(wrapper.find('[data-testid="plans-list"]').exists()).toBe(false)
  })

  it('renders one card per plan with its key stats', () => {
    const cards = mountList().findAll('[data-testid="plan-card"]')
    expect(cards).toHaveLength(2)
    expect(cards[0]!.get('[data-testid="plan-name-label"]').text()).toBe('Santander 10K')
    const stats = cards[1]!.get('[data-testid="plan-stats"]').text()
    expect(stats).toContain('Marathon (42.195 km)')
    expect(stats).toContain('03:30:00')
    expect(stats).toContain('4:59 /km')
    expect(stats).toContain('Negative split (3%)')
    expect(cards[1]!.get('time').attributes('datetime')).toBe('2026-11-20T10:00:00.000Z')
  })

  it('emits load with the plan', async () => {
    const wrapper = mountList()
    await wrapper.findAll('[data-testid="load-plan"]')[1]!.trigger('click')
    expect(wrapper.emitted('load')).toEqual([[plans[1]]])
  })

  it('gives each action button an accessible name with the plan name', () => {
    const card = mountList().findAll('[data-testid="plan-card"]')[0]!
    expect(card.get('[data-testid="load-plan"]').attributes('aria-label')).toBe('Load Santander 10K')
    expect(card.get('[data-testid="delete-plan"]').attributes('aria-label')).toBe('Delete Santander 10K')
  })

  it('asks for confirmation before deleting', async () => {
    const wrapper = mountList()
    await wrapper.findAll('[data-testid="delete-plan"]')[0]!.trigger('click')
    expect(wrapper.emitted('remove')).toBeUndefined()
    expect(wrapper.text()).toContain('Delete this plan?')
    await wrapper.get('[data-testid="confirm-delete"]').trigger('click')
    expect(wrapper.emitted('remove')).toEqual([['a']])
    expect(wrapper.find('[data-testid="confirm-delete"]').exists()).toBe(false)
  })

  it('cancels a delete', async () => {
    const wrapper = mountList()
    await wrapper.findAll('[data-testid="delete-plan"]')[1]!.trigger('click')
    await wrapper.get('[data-testid="cancel-delete"]').trigger('click')
    expect(wrapper.emitted('remove')).toBeUndefined()
    expect(wrapper.findAll('[data-testid="delete-plan"]')).toHaveLength(2)
  })

  describe('keyboard focus', () => {
    const attach = (list: SavedPlan[] = plans) => {
      const host = document.createElement('div')
      document.body.appendChild(host)
      return mount(SavedPlansList, { props: { plans: list }, attachTo: host })
    }
    const active = () => document.activeElement as HTMLElement | null

    it('moves focus to "No" when asking to delete, and back to Delete on cancel', async () => {
      const wrapper = attach()
      await wrapper.findAll('[data-testid="delete-plan"]')[1]!.trigger('click')
      await flushPromises()
      expect(active()?.dataset.testid).toBe('cancel-delete')
      await wrapper.get('[data-testid="cancel-delete"]').trigger('click')
      await flushPromises()
      expect(active()?.getAttribute('aria-label')).toBe('Delete Valencia Marathon')
      wrapper.unmount()
    })

    it('focuses the next plan after deleting, then the previous, then the list', async () => {
      const three = [...plans, { ...plans[0]!, id: 'c', name: 'Bilbao 21K' }]
      const wrapper = attach(three)

      // Delete the first plan: the parent removes it, focus moves to the new first card.
      await wrapper.findAll('[data-testid="delete-plan"]')[0]!.trigger('click')
      const removeFirst = wrapper.get('[data-testid="confirm-delete"]').trigger('click')
      await wrapper.setProps({ plans: three.slice(1) })
      await removeFirst
      await flushPromises()
      expect(active()?.getAttribute('aria-label')).toBe('Load Valencia Marathon')

      // Delete the last plan: focus moves to the previous card.
      await wrapper.findAll('[data-testid="delete-plan"]')[1]!.trigger('click')
      const removeLast = wrapper.get('[data-testid="confirm-delete"]').trigger('click')
      await wrapper.setProps({ plans: three.slice(1, 2) })
      await removeLast
      await flushPromises()
      expect(active()?.getAttribute('aria-label')).toBe('Load Valencia Marathon')

      // Delete the only plan: focus moves to the list container.
      await wrapper.get('[data-testid="delete-plan"]').trigger('click')
      const removeOnly = wrapper.get('[data-testid="confirm-delete"]').trigger('click')
      await wrapper.setProps({ plans: [] })
      await removeOnly
      await flushPromises()
      expect(active()).toBe(wrapper.element)
      wrapper.unmount()
    })
  })

  it('confirms only one plan at a time', async () => {
    const wrapper = mountList()
    const deletes = wrapper.findAll('[data-testid="delete-plan"]')
    await deletes[0]!.trigger('click')
    await wrapper.findAll('[data-testid="delete-plan"]')[0]!.trigger('click')
    expect(wrapper.findAll('[data-testid="confirm-delete"]')).toHaveLength(1)
    await wrapper.get('[data-testid="confirm-delete"]').trigger('click')
    expect(wrapper.emitted('remove')).toEqual([['b']])
  })
})
