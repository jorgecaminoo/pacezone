<script setup lang="ts">
import { MAX_PLAN_NAME_LENGTH } from '@/domain/plans'
import type { SaveFeedback } from './types'

defineProps<{
  name: string
  /** False while the calculator input is invalid. */
  canSave: boolean
  feedback: SaveFeedback | null
}>()

const emit = defineEmits<{
  'update:name': [value: string]
  save: []
}>()
</script>

<template>
  <form class="space-y-2" novalidate data-testid="save-plan-form" @submit.prevent="emit('save')">
    <label for="plan-name" class="block text-sm font-medium text-slate-700">Race name</label>
    <div class="flex flex-col gap-2 sm:flex-row">
      <input
        id="plan-name"
        data-testid="plan-name"
        type="text"
        autocomplete="off"
        placeholder="e.g. Santander 10K"
        :maxlength="MAX_PLAN_NAME_LENGTH"
        :value="name"
        :aria-invalid="feedback?.kind === 'error'"
        :aria-describedby="canSave ? 'save-plan-feedback' : 'save-plan-feedback save-plan-hint'"
        :class="[
          'min-w-0 flex-1 rounded-lg border px-3 py-2 focus:outline-none focus:ring-2',
          feedback?.kind === 'error' ? 'border-red-400 focus:ring-red-300' : 'border-slate-300 focus:ring-orange-300',
        ]"
        @input="emit('update:name', ($event.target as HTMLInputElement).value)"
      />
      <button
        type="submit"
        data-testid="save-plan"
        :disabled="!canSave"
        class="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white transition hover:bg-orange-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Save plan
      </button>
    </div>
    <p v-if="!canSave" id="save-plan-hint" class="text-xs text-slate-400" data-testid="save-plan-hint">
      Enter a valid distance and target time to save a plan.
    </p>
    <p
      id="save-plan-feedback"
      aria-live="polite"
      data-testid="save-plan-feedback"
      :class="['min-h-5 text-sm', feedback?.kind === 'error' ? 'text-red-600' : 'text-emerald-700']"
    >
      {{ feedback?.message ?? '' }}<span v-if="feedback?.kind === 'success'" aria-hidden="true"> ✓</span>
    </p>
  </form>
</template>
