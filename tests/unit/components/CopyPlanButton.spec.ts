import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CopyPlanButton from '@/components/CopyPlanButton.vue'
import type { CopyStatus } from '@/composables/useClipboard'

const mountButton = (status: CopyStatus = 'idle', disabled = false) => mount(CopyPlanButton, { props: { status, disabled } })

describe('CopyPlanButton', () => {
  it.each([
    ['idle', 'Copy race plan', 'bg-white', ''],
    ['copied', 'Copied!', 'bg-emerald-500', 'Race plan copied to the clipboard.'],
    ['error', "Couldn't copy", 'bg-red-500', 'Could not copy the race plan.'],
  ] as const)('shows the %s state', (status, label, colour, announcement) => {
    const wrapper = mountButton(status)
    expect(wrapper.get('[data-testid="copy-plan-label"]').text()).toBe(label)
    expect(wrapper.get('[data-testid="copy-plan"]').classes()).toContain(colour)
    expect(wrapper.get('[data-testid="copy-plan-status"]').text()).toBe(announcement)
    expect(wrapper.get('[data-testid="copy-plan-status"]').attributes('aria-live')).toBe('polite')
  })

  it('emits copy on click', async () => {
    const wrapper = mountButton()
    await wrapper.get('[data-testid="copy-plan"]').trigger('click')
    expect(wrapper.emitted('copy')).toHaveLength(1)
  })

  it('is disabled when there is nothing to copy', () => {
    expect(mountButton('idle', true).get('[data-testid="copy-plan"]').attributes('disabled')).toBeDefined()
  })
})
