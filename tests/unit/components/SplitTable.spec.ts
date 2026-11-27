import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SplitTable from '@/components/SplitTable.vue'
import { RACE_DISTANCES } from '@/domain/distances'
import { generateSplits, type Strategy } from '@/domain/splits'

function mountTable(km: number, seconds: number, strategy: Strategy = 'even', percent = 2) {
  return mount(SplitTable, { props: { splits: generateSplits(km, seconds, strategy, percent), strategy } })
}

const cells = (row: ReturnType<ReturnType<typeof mount>['find']>) =>
  [row.find('th'), ...row.findAll('td')].map((c) => c.text().replace(/\s+/g, ' '))

describe('SplitTable', () => {
  it('shows a placeholder when there are no splits', () => {
    const wrapper = mount(SplitTable, { props: { splits: [], strategy: 'even' } })
    expect(wrapper.find('[data-testid="splits-empty"]').exists()).toBe(true)
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('has the four required column headers', () => {
    const headers = mountTable(10, 3000).findAll('thead th').map((th) => th.text())
    expect(headers).toEqual(['Km', 'Split pace', 'Split time', 'Cumulative'])
  })

  it('renders one row per km with pace, split time and hh:mm:ss cumulative', () => {
    const rows = mountTable(10, 3000).findAll('[data-testid="split-row"]')
    expect(rows).toHaveLength(10)
    expect(cells(rows[0]!)).toEqual(['1', '5:00 /km', '5:00', '00:05:00'])
    expect(cells(rows[9]!)).toEqual(['10', '5:00 /km', '5:00', '00:50:00'])
  })

  it('shows the fractional final km of a marathon', () => {
    const wrapper = mountTable(RACE_DISTANCES.MARATHON, 12600)
    const rows = wrapper.findAll('[data-testid="split-row"]')
    expect(rows).toHaveLength(43)
    expect(cells(rows[42]!)).toEqual(['42.195 (+0.195 km)', '4:59 /km', '0:58', '03:30:00'])
    expect(rows[42]!.classes()).toContain('bg-amber-50')
    expect(wrapper.get('[data-testid="split-finish"]').text()).toBe('03:30:00')
    expect(wrapper.get('tfoot').text()).toContain('42.195 km')
  })

  it('shows the 0.0975 km final row of a half marathon', () => {
    const rows = mountTable(RACE_DISTANCES.HALF_MARATHON, 6300).findAll('[data-testid="split-row"]')
    expect(cells(rows.at(-1)!)[0]).toBe('21.0975 (+0.0975 km)')
    expect(cells(rows.at(-1)!)[3]).toBe('01:45:00')
  })

  it('uses h:mm:ss for split times of an hour or more', () => {
    const rows = mountTable(2, 7400).findAll('[data-testid="split-row"]')
    expect(cells(rows[0]!)[2]).toBe('1:01:40')
  })

  it('tints first and second half rows and shows a legend for a negative split', () => {
    const wrapper = mountTable(RACE_DISTANCES.HALF_MARATHON, 6300, 'negative')
    const rows = wrapper.findAll('[data-testid="split-row"]')
    expect(rows[0]!.classes()).toContain('bg-sky-50/60')
    expect(rows[10]!.classes()).toContain('bg-gradient-to-r')
    expect(rows[11]!.classes()).toContain('bg-emerald-50/60')
    expect(wrapper.text()).toContain('First half')
    expect(wrapper.text()).toContain('Second half')
  })

  it('labels a custom distance with more than 4 decimals without a "+0 km" row', () => {
    const rows = mountTable(10.00001, 3000).findAll('[data-testid="split-row"]')
    expect(rows).toHaveLength(10)
    expect(cells(rows.at(-1)!)[0]).toBe('10')
    expect(rows.map((r) => r.text()).join(' ')).not.toContain('+0 km')
  })

  it('keeps the amber highlight on a partial final km even in negative mode', () => {
    const rows = mountTable(RACE_DISTANCES.MARATHON, 12600, 'negative').findAll('[data-testid="split-row"]')
    expect(rows.at(-1)!.classes()).toEqual(['bg-amber-50'])
  })

  it('announces the race half to screen readers in negative mode, not only with colour', () => {
    const wrapper = mountTable(RACE_DISTANCES.HALF_MARATHON, 6300, 'negative')
    const rows = wrapper.findAll('[data-testid="split-row"]')
    expect(rows[0]!.get('.sr-only').text()).toBe('(first half)')
    expect(rows[10]!.get('.sr-only').text()).toBe('(midpoint)')
    expect(rows[11]!.get('.sr-only').text()).toBe('(second half)')
    expect(wrapper.get('caption').text()).toContain('Negative split plan')
    expect(wrapper.text()).toContain('Midpoint')
  })

  it('explains the 1 s rounding in a footnote', () => {
    expect(mountTable(10, 3000).get('[data-testid="splits-footnote"]').text()).toContain('add up exactly')
    expect(mount(SplitTable, { props: { splits: [], strategy: 'even' } }).find('[data-testid="splits-footnote"]').exists()).toBe(false)
  })

  it('does not tint rows or show the legend for an even split', () => {
    const wrapper = mountTable(10, 3000, 'even')
    expect(wrapper.findAll('[data-testid="split-row"]')[0]!.classes()).toHaveLength(0)
    expect(wrapper.text()).not.toContain('First half')
    expect(wrapper.find('tbody .sr-only').exists()).toBe(false)
    expect(wrapper.get('caption').text()).toContain('Even split plan')
  })
})
