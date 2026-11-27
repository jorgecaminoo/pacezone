import { getCurrentScope, onScopeDispose, readonly, ref, type DeepReadonly, type Ref } from 'vue'
import {
  MAX_SAVED_PLANS,
  isValidPlanConfig,
  normalizePlanName,
  planNameKey,
  readStoredPlans,
  serializePlans,
  validatePlanName,
  type PlanConfig,
  type PlanError,
  type SavedPlan,
} from '@/domain/plans'

/** `localStorage` key for saved plans. */
export const PLANS_STORAGE_KEY = 'pacezone:plans'
/** Where stored data we couldn't read is copied before it is ever overwritten. */
export const PLANS_BACKUP_KEY = 'pacezone:plans:backup'

export const STORAGE_UNAVAILABLE_MESSAGE =
  "Couldn't save to this browser's storage. Your plans will only last until you close the page."
export const UNREADABLE_DATA_MESSAGE =
  "Some saved plans couldn't be read and are hidden. A backup of the original data was kept in this browser."

export type SaveResult =
  | {
      ok: true
      status: 'saved' | 'updated'
      plan: SavedPlan
      /** False when the plan is only kept for this session because storage failed. */
      persisted: boolean
    }
  | { ok: false; error: PlanError }

export interface SavedPlansOptions {
  /** Storage to use. Defaults to `window.localStorage`; `null` keeps plans in memory only. */
  storage?: Storage | null
  /** Clock, for tests. */
  now?: () => Date
  /** Id generator, for tests. */
  createId?: () => string
}

export interface SavedPlans {
  /** Saved plans, newest first. */
  plans: DeepReadonly<Ref<SavedPlan[]>>
  /** Set when the browser storage can't be read or written (private mode, full, blocked). */
  storageError: DeepReadonly<Ref<string | null>>
  /** Set when stored data exists that couldn't be read (it is backed up, never silently lost). */
  dataWarning: DeepReadonly<Ref<string | null>>
  /** Saves the config under `name`. A plan with the same name (ignoring case) is updated. */
  save: (name: string, config: PlanConfig) => SaveResult
  remove: (id: string) => void
}

function defaultStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function defaultId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Race plans saved in this browser (US-03).
 *
 * - Every storage access is wrapped in try/catch: if storage is unavailable the plans still work
 *   for the session and `storageError` explains why.
 * - Each save or delete re-reads storage first, so a change made in another tab is never
 *   overwritten. `storage` events from other tabs refresh the list too.
 * - Stored data that can't be fully read is copied to `PLANS_BACKUP_KEY` before the first write
 *   that would drop it, and `dataWarning` tells the user.
 */
export function useSavedPlans(options: SavedPlansOptions = {}): SavedPlans {
  const storage = options.storage === undefined ? defaultStorage() : options.storage
  const now = options.now ?? (() => new Date())
  const createId = options.createId ?? defaultId

  const storageError = ref<string | null>(storage ? null : STORAGE_UNAVAILABLE_MESSAGE)
  const dataWarning = ref<string | null>(null)
  const plans = ref<SavedPlan[]>([])
  /** True after a failed write: the in-memory list has changes storage doesn't, so build on it. */
  let unsavedChanges = false

  /** Reads the latest plans from storage. Returns `null` (and flags the error) if reading fails. */
  function readLatest(): { plans: SavedPlan[]; raw: string | null; lossy: boolean } | null {
    if (!storage) return null
    try {
      const raw = storage.getItem(PLANS_STORAGE_KEY)
      const result = readStoredPlans(raw)
      const lossy = result.unreadable || result.discarded > 0
      dataWarning.value = lossy ? UNREADABLE_DATA_MESSAGE : null
      return { plans: result.plans, raw, lossy }
    } catch {
      storageError.value = STORAGE_UNAVAILABLE_MESSAGE
      return null
    }
  }

  function refresh(): void {
    if (unsavedChanges) return // don't drop session-only plans in favour of older stored data
    const latest = readLatest()
    if (latest) plans.value = latest.plans
  }

  /**
   * Applies `change` to the latest plans and writes them back. Falls back to the in-memory list
   * when storage can't be read. Returns whether the result was persisted.
   */
  function mutate(change: (current: SavedPlan[]) => SavedPlan[]): boolean {
    const latest = readLatest()
    const base = latest && !unsavedChanges ? latest.plans : plans.value
    const next = change(base)
    plans.value = next
    if (!storage || !latest) {
      unsavedChanges = true
      return false
    }
    try {
      if (latest.lossy && latest.raw !== null) storage.setItem(PLANS_BACKUP_KEY, latest.raw)
      storage.setItem(PLANS_STORAGE_KEY, serializePlans(next))
      storageError.value = null
      unsavedChanges = false
      return true
    } catch {
      storageError.value = STORAGE_UNAVAILABLE_MESSAGE
      unsavedChanges = true
      return false
    }
  }

  function save(name: string, config: PlanConfig): SaveResult {
    const nameError = validatePlanName(name)
    if (nameError) return { ok: false, error: nameError }
    if (!isValidPlanConfig(config)) {
      return { ok: false, error: { code: 'PLAN_INVALID', message: 'Enter a valid distance and target time first.' } }
    }

    const normalized = normalizePlanName(name)
    const key = planNameKey(normalized)
    let outcome: SaveResult | null = null

    const persisted = mutate((current) => {
      const existing = current.find((p) => planNameKey(p.name) === key)
      if (!existing && current.length >= MAX_SAVED_PLANS) {
        outcome = {
          ok: false,
          error: { code: 'PLAN_LIMIT_REACHED', message: `You can save up to ${MAX_SAVED_PLANS} plans. Delete one first.` },
        }
        return current
      }
      const plan: SavedPlan = {
        ...config,
        customKm: config.selection === 'custom' ? config.customKm : null,
        id: existing?.id ?? createId(),
        name: normalized,
        savedAt: now().toISOString(),
      }
      outcome = { ok: true, status: existing ? 'updated' : 'saved', plan, persisted: false }
      return [plan, ...current.filter((p) => p.id !== plan.id)]
    })

    const result = outcome as SaveResult | null
    return result && result.ok ? { ...result, persisted } : result!
  }

  function remove(id: string): void {
    mutate((current) => current.filter((p) => p.id !== id))
  }

  refresh()

  // Keep tabs in sync: another tab saving or deleting fires a `storage` event here.
  if (storage && typeof window !== 'undefined') {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PLANS_STORAGE_KEY || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    if (getCurrentScope()) onScopeDispose(() => window.removeEventListener('storage', onStorage))
  }

  return {
    plans: readonly(plans),
    storageError: readonly(storageError),
    dataWarning: readonly(dataWarning),
    save,
    remove,
  }
}
