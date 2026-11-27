<script setup lang="ts">
import { computed } from 'vue'
import { MAX_HOURS, type TimeParts, type TimeValidationError } from '@/domain/time'
import { parseNumberEvent } from './parseNumberInput'

const props = defineProps<{
  hours: number | null
  minutes: number | null
  seconds: number | null
  errors: readonly TimeValidationError[]
}>()

const emit = defineEmits<{
  update: [field: keyof TimeParts, value: number | null]
}>()

const fields = computed(() => [
  { key: 'hours' as const, label: 'Hours', short: 'h', value: props.hours, max: MAX_HOURS },
  { key: 'minutes' as const, label: 'Minutes', short: 'min', value: props.minutes, max: 59 },
  { key: 'seconds' as const, label: 'Seconds', short: 's', value: props.seconds, max: 59 },
])

function hasError(field: keyof TimeParts): boolean {
  return props.errors.some((e) => e.field === field || e.field === 'total')
}

function onInput(field: keyof TimeParts, event: Event): void {
  emit('update', field, parseNumberEvent(event))
}
</script>

<template>
  <fieldset>
    <legend class="text-sm font-semibold uppercase tracking-wide text-slate-500">Target finish time</legend>

    <div class="mt-3 grid grid-cols-3 gap-2">
      <div v-for="field in fields" :key="field.key">
        <label :for="`time-${field.key}`" class="block text-xs font-medium text-slate-500">{{ field.label }}</label>
        <div class="relative mt-1">
          <input
            :id="`time-${field.key}`"
            :data-testid="`time-${field.key}`"
            type="number"
            inputmode="numeric"
            min="0"
            :max="field.max"
            step="1"
            placeholder="0"
            :value="field.value ?? ''"
            :aria-invalid="hasError(field.key)"
            :aria-describedby="hasError(field.key) ? 'time-errors' : undefined"
            :class="[
              'w-full rounded-lg border px-2 py-2 pr-8 text-center text-xl font-semibold tabular-nums focus:outline-none focus:ring-2 sm:pr-10 sm:text-2xl',
              hasError(field.key) ? 'border-red-400 focus:ring-red-300' : 'border-slate-300 focus:ring-orange-300',
            ]"
            @input="onInput(field.key, $event)"
          />
          <span class="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-slate-400 sm:right-3">
            {{ field.short }}
          </span>
        </div>
      </div>
    </div>

    <ul v-if="errors.length" id="time-errors" class="mt-2 space-y-0.5" aria-live="polite" data-testid="time-errors">
      <li v-for="error in errors" :key="error.field + error.code" class="text-sm text-red-600">{{ error.message }}</li>
    </ul>
  </fieldset>
</template>
