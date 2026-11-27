import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '@/App.vue'

describe('App', () => {
  it('renders the title and the four race distances', () => {
    const wrapper = mount(App)
    expect(wrapper.find('h1').text()).toBe('PaceZone')
    expect(wrapper.findAll('[data-testid="race-list"] li')).toHaveLength(4)
  })
})
