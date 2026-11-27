<script setup lang="ts">
import DistanceSelector from '@/components/DistanceSelector.vue'
import PaceResult from '@/components/PaceResult.vue'
import SplitTable from '@/components/SplitTable.vue'
import StrategyToggle from '@/components/StrategyToggle.vue'
import TimeInput from '@/components/TimeInput.vue'
import { usePaceCalculator } from '@/composables/usePaceCalculator'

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
} = usePaceCalculator()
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
        class="space-y-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-3"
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

      <div class="rounded-2xl bg-slate-900 p-6 shadow-sm lg:col-span-2">
        <PaceResult :result="result" />
      </div>

      <div class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-5">
        <SplitTable :splits="splits" :strategy="strategy" />
      </div>
    </main>
  </div>
</template>
