import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { MAX_SAVED_PLANS, parseStoredPlans, type PlanConfig } from '@/domain/plans'
import {
  PLANS_BACKUP_KEY,
  PLANS_STORAGE_KEY,
  STORAGE_UNAVAILABLE_MESSAGE,
  UNREADABLE_DATA_MESSAGE,
  useSavedPlans,
} from '@/composables/useSavedPlans'
import { MemoryStorage } from '../helpers/memoryStorage'

const config = (overrides: Partial<PlanConfig> = {}): PlanConfig => ({
  selection: '10K',
  customKm: null,
  hours: null,
  minutes: 50,
  seconds: null,
  strategy: 'even',
  negativePercent: 2,
  ...overrides,
})

function setup(storage: Storage | null = new MemoryStorage()) {
  let id = 0
  let minute = 0
  const plans = useSavedPlans({
    storage,
    createId: () => `id-${++id}`,
    now: () => new Date(Date.UTC(2026, 10, 27, 10, minute++)),
  })
  return { plans, storage }
}

describe('useSavedPlans', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('saving', () => {
    it('starts empty and saves a plan with a trimmed name', () => {
      const { plans, storage } = setup()
      expect(plans.plans.value).toEqual([])
      const result = plans.save('  Santander 10K ', config())
      expect(result).toMatchObject({ ok: true, status: 'saved', plan: { id: 'id-1', name: 'Santander 10K', minutes: 50 } })
      expect(plans.plans.value).toHaveLength(1)
      expect(parseStoredPlans(storage!.getItem(PLANS_STORAGE_KEY))).toEqual(plans.plans.value)
    })

    it('keeps the newest plan first', () => {
      const { plans } = setup()
      plans.save('First', config())
      plans.save('Second', config({ minutes: 45 }))
      expect(plans.plans.value.map((p) => p.name)).toEqual(['Second', 'First'])
    })

    it('updates a plan saved under the same name (ignoring case) instead of duplicating it', () => {
      const { plans } = setup()
      plans.save('Santander 10K', config())
      plans.save('Other', config())
      const result = plans.save('SANTANDER 10k', config({ minutes: 48, seconds: 30 }))
      expect(result).toMatchObject({ ok: true, status: 'updated', plan: { id: 'id-1', name: 'SANTANDER 10k', minutes: 48 } })
      expect(plans.plans.value.map((p) => p.id)).toEqual(['id-1', 'id-2'])
      expect(plans.plans.value[0]!.savedAt).toBe('2026-11-27T10:02:00.000Z')
    })

    it.each([
      ['', 'PLAN_NAME_REQUIRED'],
      ['   ', 'PLAN_NAME_REQUIRED'],
      ['x'.repeat(41), 'PLAN_NAME_TOO_LONG'],
    ])('rejects the name %j', (name, code) => {
      const { plans } = setup()
      expect(plans.save(name, config())).toMatchObject({ ok: false, error: { code } })
      expect(plans.plans.value).toEqual([])
    })

    it('rejects an invalid config', () => {
      const { plans } = setup()
      expect(plans.save('Broken', config({ minutes: null }))).toEqual({
        ok: false,
        error: { code: 'PLAN_INVALID', message: 'Enter a valid distance and target time first.' },
      })
    })

    it(`stops at ${MAX_SAVED_PLANS} plans but still allows updating one`, () => {
      const { plans } = setup()
      for (let i = 0; i < MAX_SAVED_PLANS; i++) expect(plans.save(`Race ${i}`, config()).ok).toBe(true)
      expect(plans.save('One too many', config())).toMatchObject({ ok: false, error: { code: 'PLAN_LIMIT_REACHED' } })
      expect(plans.save('Race 7', config({ minutes: 40 }))).toMatchObject({ ok: true, status: 'updated' })
      expect(plans.plans.value).toHaveLength(MAX_SAVED_PLANS)
    })

    it('stores a copy, so later changes to the input object do not change the plan', () => {
      const { plans } = setup()
      const input = config()
      plans.save('Copy', input)
      input.minutes = 10
      expect(plans.plans.value[0]!.minutes).toBe(50)
    })
  })

  describe('deleting', () => {
    it('removes a plan and persists the change', () => {
      const { plans, storage } = setup()
      plans.save('A', config())
      plans.save('B', config())
      plans.remove('id-1')
      expect(plans.plans.value.map((p) => p.name)).toEqual(['B'])
      expect(parseStoredPlans(storage!.getItem(PLANS_STORAGE_KEY)).map((p) => p.name)).toEqual(['B'])
    })

    it('ignores an unknown id', () => {
      const { plans } = setup()
      plans.save('A', config())
      plans.remove('nope')
      expect(plans.plans.value).toHaveLength(1)
    })
  })

  describe('persistence', () => {
    it('loads plans saved by an earlier instance (e.g. after a page reload)', () => {
      const storage = new MemoryStorage()
      setup(storage).plans.save('Santander 10K', config())
      const reloaded = useSavedPlans({ storage })
      expect(reloaded.plans.value.map((p) => p.name)).toEqual(['Santander 10K'])
      expect(reloaded.storageError.value).toBeNull()
    })

    it('starts empty when the stored data is corrupt', () => {
      const storage = new MemoryStorage()
      storage.setItem(PLANS_STORAGE_KEY, '{oops')
      expect(useSavedPlans({ storage }).plans.value).toEqual([])
    })

    it('uses window.localStorage by default', () => {
      window.localStorage.clear()
      useSavedPlans().save('Default storage', config())
      expect(parseStoredPlans(window.localStorage.getItem(PLANS_STORAGE_KEY))[0]!.name).toBe('Default storage')
      window.localStorage.clear()
    })

    it('generates unique ids by default', () => {
      const plans = useSavedPlans({ storage: new MemoryStorage() })
      plans.save('A', config())
      plans.save('B', config())
      const [b, a] = plans.plans.value
      expect(a!.id).not.toBe(b!.id)
      expect(a!.id).not.toBe('')
    })

    it('falls back to a non-crypto id when crypto.randomUUID is unavailable', () => {
      vi.stubGlobal('crypto', {})
      const plans = useSavedPlans({ storage: new MemoryStorage() })
      plans.save('A', config())
      expect(plans.plans.value[0]!.id).toMatch(/^[a-z0-9]+-[a-z0-9]+$/)
    })
  })

  describe('several tabs', () => {
    it('does not overwrite a plan saved by another tab', () => {
      const storage = new MemoryStorage()
      const tabA = useSavedPlans({ storage })
      tabA.save('P1', config())
      const tabB = useSavedPlans({ storage })
      tabB.save('P2', config())

      const p1 = tabA.plans.value.find((p) => p.name === 'P1')!
      tabA.remove(p1.id)
      expect(parseStoredPlans(storage.getItem(PLANS_STORAGE_KEY)).map((p) => p.name)).toEqual(['P2'])
      expect(tabA.plans.value.map((p) => p.name)).toEqual(['P2'])
    })

    it('updates by name against the latest stored plans', () => {
      const storage = new MemoryStorage()
      const tabA = useSavedPlans({ storage })
      useSavedPlans({ storage }).save('Santander 10K', config())
      expect(tabA.save('santander 10k', config({ minutes: 48 }))).toMatchObject({ ok: true, status: 'updated' })
      expect(parseStoredPlans(storage.getItem(PLANS_STORAGE_KEY))).toHaveLength(1)
    })

    it('refreshes when another tab changes storage (storage event)', () => {
      const storage = new MemoryStorage()
      const scope = effectScope()
      const tabA = scope.run(() => useSavedPlans({ storage }))!
      useSavedPlans({ storage }).save('From tab B', config())
      expect(tabA.plans.value).toEqual([])

      window.dispatchEvent(new StorageEvent('storage', { key: PLANS_STORAGE_KEY }))
      expect(tabA.plans.value.map((p) => p.name)).toEqual(['From tab B'])

      window.dispatchEvent(new StorageEvent('storage', { key: 'other-key' }))
      storage.clear()
      window.dispatchEvent(new StorageEvent('storage', { key: null }))
      expect(tabA.plans.value).toEqual([])

      scope.stop()
      useSavedPlans({ storage }).save('After stop', config())
      window.dispatchEvent(new StorageEvent('storage', { key: PLANS_STORAGE_KEY }))
      expect(tabA.plans.value).toEqual([])
    })
  })

  describe('unreadable stored data', () => {
    it('backs up a payload from another version before overwriting it, and warns', () => {
      const storage = new MemoryStorage()
      const original = JSON.stringify({ version: 2, plans: [{ id: 'x', name: 'Future plan' }] })
      storage.setItem(PLANS_STORAGE_KEY, original)
      const plans = useSavedPlans({ storage })
      expect(plans.dataWarning.value).toBe(UNREADABLE_DATA_MESSAGE)
      plans.save('New', config())
      expect(storage.getItem(PLANS_BACKUP_KEY)).toBe(original)
      expect(parseStoredPlans(storage.getItem(PLANS_STORAGE_KEY)).map((p) => p.name)).toEqual(['New'])
      expect(plans.dataWarning.value).toBe(UNREADABLE_DATA_MESSAGE)
    })

    it('backs up data with skipped entries before the first write drops them', () => {
      const storage = new MemoryStorage()
      const valid = { ...config(), id: 'ok', name: 'Valid', savedAt: '2026-11-27T10:00:00.000Z' }
      const original = JSON.stringify({ version: 1, plans: [valid, { id: 'bad' }] })
      storage.setItem(PLANS_STORAGE_KEY, original)
      const plans = useSavedPlans({ storage })
      expect(plans.plans.value.map((p) => p.id)).toEqual(['ok'])
      expect(plans.dataWarning.value).toBe(UNREADABLE_DATA_MESSAGE)
      plans.remove('ok')
      expect(storage.getItem(PLANS_BACKUP_KEY)).toBe(original)
    })

    it('does not warn or back up clean data', () => {
      const storage = new MemoryStorage()
      const plans = useSavedPlans({ storage })
      plans.save('A', config())
      plans.save('B', config())
      expect(plans.dataWarning.value).toBeNull()
      expect(storage.getItem(PLANS_BACKUP_KEY)).toBeNull()
    })
  })

  describe('names and config', () => {
    it('normalizes the name and updates across spacing, case and Unicode form', () => {
      const { plans } = setup()
      plans.save('  Café   Race ', config())
      expect(plans.plans.value[0]!.name).toBe('Café Race')
      expect(plans.save('CAFÉ race', config({ minutes: 45 }))).toMatchObject({ ok: true, status: 'updated' })
      expect(plans.plans.value).toHaveLength(1)
    })

    it('drops a stray customKm when saving a preset distance', () => {
      const { plans } = setup()
      plans.save('Preset', config({ selection: '10K', customKm: 15 }))
      expect(plans.plans.value[0]!.customKm).toBeNull()
    })

    it('reports persisted: true on a normal save', () => {
      expect(setup().plans.save('A', config())).toMatchObject({ ok: true, persisted: true })
    })
  })

  describe('storage failures', () => {
    it('reports persisted: false and keeps session-only plans across later saves and deletes', () => {
      const failing = { write: true }
      const storage = new MemoryStorage(failing)
      const plans = useSavedPlans({ storage })
      expect(plans.save('A', config())).toMatchObject({ ok: true, persisted: false })
      expect(plans.save('B', config())).toMatchObject({ ok: true, persisted: false })
      expect(plans.plans.value.map((p) => p.name)).toEqual(['B', 'A'])

      // A refresh from storage must not wipe the unsaved plans.
      window.dispatchEvent(new StorageEvent('storage', { key: PLANS_STORAGE_KEY }))
      expect(plans.plans.value.map((p) => p.name)).toEqual(['B', 'A'])

      failing.write = false
      expect(plans.save('C', config())).toMatchObject({ ok: true, persisted: true })
      expect(parseStoredPlans(storage.getItem(PLANS_STORAGE_KEY)).map((p) => p.name)).toEqual(['C', 'B', 'A'])
    })

    it('keeps working in memory and explains when storage cannot be read', () => {
      const plans = useSavedPlans({ storage: new MemoryStorage({ read: true, write: true }) })
      expect(plans.storageError.value).toBe(STORAGE_UNAVAILABLE_MESSAGE)
      expect(plans.save('A', config()).ok).toBe(true)
      expect(plans.plans.value).toHaveLength(1)
    })

    it('reports a failed write (e.g. quota exceeded) but keeps the plan for the session', () => {
      const plans = useSavedPlans({ storage: new MemoryStorage({ write: true }) })
      expect(plans.storageError.value).toBeNull()
      expect(plans.save('A', config()).ok).toBe(true)
      expect(plans.storageError.value).toBe(STORAGE_UNAVAILABLE_MESSAGE)
      plans.remove(plans.plans.value[0]!.id)
      expect(plans.plans.value).toEqual([])
    })

    it('clears the error once a write succeeds again', () => {
      const failing = { write: true }
      const storage = new MemoryStorage(failing)
      const plans = useSavedPlans({ storage })
      plans.save('A', config())
      expect(plans.storageError.value).not.toBeNull()
      failing.write = false
      plans.save('B', config())
      expect(plans.storageError.value).toBeNull()
    })

    it('works in memory when no storage is available at all', () => {
      const plans = useSavedPlans({ storage: null })
      expect(plans.storageError.value).toBe(STORAGE_UNAVAILABLE_MESSAGE)
      expect(plans.save('A', config()).ok).toBe(true)
    })

    it('treats a localStorage getter that throws as unavailable', () => {
      const spy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError')
      })
      expect(useSavedPlans().storageError.value).toBe(STORAGE_UNAVAILABLE_MESSAGE)
      spy.mockRestore()
    })
  })
})
