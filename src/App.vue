<script setup lang="ts">
import { computed, ref } from 'vue'
import CopyPlanButton from '@/components/CopyPlanButton.vue'
import DistanceSelector from '@/components/DistanceSelector.vue'
import PaceResult from '@/components/PaceResult.vue'
import SavePlanForm from '@/components/SavePlanForm.vue'
import type { SaveFeedback } from '@/components/types'
import SavedPlansList from '@/components/SavedPlansList.vue'
import SplitTable from '@/components/SplitTable.vue'
import StrategyToggle from '@/components/StrategyToggle.vue'
import TimeInput from '@/components/TimeInput.vue'
import { useClipboard } from '@/composables/useClipboard'
import { usePaceCalculator } from '@/composables/usePaceCalculator'
import { useSavedPlans } from '@/composables/useSavedPlans'
import { buildPlanSummary, type SavedPlan } from '@/domain/plans'

const title = import.meta.env.VITE_APP_TITLE ?? 'PaceZone'

const {
  selection,
  customKm,
  hours,
  minutes,
  seconds,
  strategy,
  negativePercent,
  result,
  splits,
  visibleTimeErrors,
  visibleDistanceError,
  selectDistance,
  setCustomKm,
  setTimePart,
  selectStrategy,
  setNegativePercent,
  currentConfig,
  applyConfig,
} = usePaceCalculator()

const { plans, storageError, dataWarning, save, remove } = useSavedPlans()
const { status: copyStatus, copy } = useClipboard()

const planName = ref('')
const saveFeedback = ref<SaveFeedback | null>(null)
const calculatorRef = ref<HTMLElement | null>(null)

/** Typing a new name means the previous "Saved"/error message no longer applies. */
function onNameInput(value: string): void {
  planName.value = value
  saveFeedback.value = null
}

function onSave(): void {
  const outcome = save(planName.value, currentConfig.value)
  if (!outcome.ok) {
    saveFeedback.value = { kind: 'error', message: outcome.error.message }
    return
  }
  const verb = outcome.status === 'updated' ? 'Updated' : 'Saved'
  planName.value = outcome.plan.name
  saveFeedback.value = outcome.persisted
    ? { kind: 'success', message: `${verb} “${outcome.plan.name}”` }
    : { kind: 'error', message: `${verb} “${outcome.plan.name}” for this session only` }
}

function onLoad(plan: SavedPlan): void {
  applyConfig(plan)
  planName.value = plan.name
  saveFeedback.value = { kind: 'success', message: `Loaded “${plan.name}”` }
  calculatorRef.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
}

const summary = computed<string | null>(() =>
  result.value
    ? buildPlanSummary({
        name: planName.value,
        selection: selection.value,
        distanceKm: result.value.distanceKm,
        totalSeconds: result.value.totalSeconds,
        strategy: strategy.value,
        negativePercent: negativePercent.value,
        splits: splits.value,
      })
    : null,
)

function onCopy(): void {
  if (summary.value) void copy(summary.value)
}
</script>

<template>
  <div class="min-h-screen bg-slate-100 text-slate-900">
    <header class="bg-slate-900 text-white">
      <div class="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
        <span class="grid size-9 place-items-center rounded-lg bg-orange-500 font-black" aria-hidden="true">PZ</span>
        <div>
          <h1 class="text-xl font-bold tracking-tight">{{ title }}</h1>
          <p class="text-xs text-slate-400">Race pace calculator</p>
        </div>
      </div>
    </header>

    <main class="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-8 lg:grid-cols-5">
      <section
        ref="calculatorRef"
        class="scroll-mt-4 space-y-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-3"
        aria-label="Race details"
      >
        <DistanceSelector
          :selection="selection"
          :custom-km="customKm"
          :error="visibleDistanceError"
          @select="selectDistance"
          @update:custom-km="setCustomKm"
        />
        <TimeInput
          :hours="hours"
          :minutes="minutes"
          :seconds="seconds"
          :errors="visibleTimeErrors"
          @update="setTimePart"
        />
        <StrategyToggle
          :strategy="strategy"
          :negative-percent="negativePercent"
          @update:strategy="selectStrategy"
          @update:negative-percent="setNegativePercent"
        />
      </section>

      <div class="flex flex-col gap-6 rounded-2xl bg-slate-900 p-6 shadow-sm lg:col-span-2">
        <PaceResult :result="result" />
        <CopyPlanButton class="mt-auto" :status="copyStatus" :disabled="summary === null" @copy="onCopy" />
      </div>

      <section
        class="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-5"
        aria-labelledby="saved-plans-title"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="saved-plans-title" class="text-sm font-semibold uppercase tracking-wide text-slate-500">Saved plans</h2>
          <p class="text-xs text-slate-400">Stored only in this browser.</p>
        </div>
        <p
          v-if="storageError"
          class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"
          role="status"
          data-testid="storage-error"
        >
          {{ storageError }}
        </p>
        <p
          v-if="dataWarning"
          class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"
          role="status"
          data-testid="data-warning"
        >
          {{ dataWarning }}
        </p>
        <SavePlanForm :name="planName" :can-save="result !== null" :feedback="saveFeedback" @update:name="onNameInput" @save="onSave" />
        <SavedPlansList :plans="plans" @load="onLoad" @remove="remove" />
      </section>

      <div class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-5">
        <SplitTable :splits="splits" :strategy="strategy" />
      </div>
    </main>
  </div>
</template>
