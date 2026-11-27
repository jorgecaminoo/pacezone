<script setup lang="ts">
import { useId } from 'vue'
import type { Strategy } from '@/domain/splits'

defineProps<{
  strategy: Strategy
  negativePercent: number
}>()

const emit = defineEmits<{
  'update:strategy': [value: Strategy]
  'update:negativePercent': [value: number]
}>()

const strategies: { id: Strategy; label: string; hint: string }[] = [
  { id: 'even', label: 'Even split', hint: 'Same pace every km' },
  { id: 'negative', label: 'Negative split', hint: 'Faster second half' },
]

/** Realistic choices for runners; the domain accepts 0–10%. */
const percentOptions = [1, 2, 3, 4, 5]

/** Unique radio-group names so two toggles on one page never interfere. */
const uid = useId()
const strategyName = `strategy-${uid}`
const percentName = `negative-percent-${uid}`
const percentLabelId = `negative-percent-label-${uid}`
</script>

<template>
  <fieldset>
    <legend class="text-sm font-semibold uppercase tracking-wide text-slate-500">Pacing strategy</legend>

    <div class="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
      <label
        v-for="option in strategies"
        :key="option.id"
        :class="[
          'cursor-pointer rounded-lg px-3 py-2 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-500',
          strategy === option.id ? 'bg-white text-orange-700 shadow-sm' : 'text-slate-600 hover:text-slate-900',
        ]"
      >
        <input
          type="radio"
          :name="strategyName"
          class="sr-only"
          :value="option.id"
          :checked="strategy === option.id"
          :data-testid="`strategy-${option.id}`"
          @change="emit('update:strategy', option.id)"
        />
        <span class="block font-semibold">{{ option.label }}</span>
        <span class="block text-xs opacity-70">{{ option.hint }}</span>
      </label>
    </div>

    <div v-if="strategy === 'negative'" class="mt-4" data-testid="negative-percent">
      <p :id="percentLabelId" class="text-sm font-medium text-slate-700">
        Second half faster by
      </p>
      <div class="mt-2 flex flex-wrap gap-2" role="radiogroup" :aria-labelledby="percentLabelId">
        <label
          v-for="percent in percentOptions"
          :key="percent"
          :class="[
            'cursor-pointer rounded-full border px-3 py-1 text-sm font-medium tabular-nums transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-500',
            negativePercent === percent
              ? 'border-orange-500 bg-orange-50 text-orange-700'
              : 'border-slate-200 text-slate-600 hover:border-slate-300',
          ]"
        >
          <input
            type="radio"
            :name="percentName"
            class="sr-only"
            :value="percent"
            :checked="negativePercent === percent"
            :data-testid="`percent-${percent}`"
            @change="emit('update:negativePercent', percent)"
          />
          {{ percent }}%
        </label>
      </div>
    </div>
  </fieldset>
</template>
