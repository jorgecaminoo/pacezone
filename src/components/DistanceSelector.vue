<script setup lang="ts">
import { RACE_OPTIONS, type DistanceValidationError } from '@/domain/distances'
import type { DistanceSelection } from '@/composables/usePaceCalculator'
import { parseNumberEvent } from './parseNumberInput'

defineProps<{
  selection: DistanceSelection
  customKm: number | null
  error: DistanceValidationError | null
}>()

const emit = defineEmits<{
  select: [value: DistanceSelection]
  'update:customKm': [value: number | null]
}>()

function onCustomInput(event: Event): void {
  emit('update:customKm', parseNumberEvent(event))
}

const baseButton =
  'rounded-xl border px-3 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2'
const activeButton = 'border-orange-500 bg-orange-50 text-orange-700 shadow-sm'
const idleButton = 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
</script>

<template>
  <fieldset>
    <legend class="text-sm font-semibold uppercase tracking-wide text-slate-500">Distance</legend>

    <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Race distance">
      <button
        v-for="race in RACE_OPTIONS"
        :key="race.id"
        type="button"
        :data-testid="`distance-${race.id}`"
        :aria-pressed="selection === race.id"
        :class="[baseButton, selection === race.id ? activeButton : idleButton]"
        @click="emit('select', race.id)"
      >
        <span class="block font-semibold">{{ race.label }}</span>
        <span class="text-xs opacity-70">{{ race.km }} km</span>
      </button>
      <button
        type="button"
        data-testid="distance-custom"
        :aria-pressed="selection === 'custom'"
        :class="[baseButton, selection === 'custom' ? activeButton : idleButton, 'col-span-2 sm:col-span-1']"
        @click="emit('select', 'custom')"
      >
        <span class="block font-semibold">Custom</span>
        <span class="text-xs opacity-70">any km</span>
      </button>
    </div>

    <div v-if="selection === 'custom'" class="mt-4">
      <label for="custom-km" class="block text-sm font-medium text-slate-700">Custom distance (km)</label>
      <div class="relative mt-1 max-w-48">
        <input
          id="custom-km"
          data-testid="custom-km"
          type="number"
          inputmode="decimal"
          min="0"
          step="0.001"
          placeholder="e.g. 15"
          :value="customKm ?? ''"
          :aria-invalid="error !== null"
          :aria-describedby="error ? 'custom-km-error' : undefined"
          :class="[
            'w-full rounded-lg border px-3 py-2 pr-10 text-lg tabular-nums focus:outline-none focus:ring-2',
            error ? 'border-red-400 focus:ring-red-300' : 'border-slate-300 focus:ring-orange-300',
          ]"
          @input="onCustomInput"
        />
        <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-400">km</span>
      </div>
      <p v-if="error" id="custom-km-error" class="mt-1 text-sm text-red-600" aria-live="polite" data-testid="custom-km-error">
        {{ error.message }}
      </p>
    </div>
  </fieldset>
</template>
