<script setup lang="ts">
import type { FormattedPace } from '@/composables/usePaceCalculator'

defineProps<{
  result: FormattedPace | null
}>()
</script>

<template>
  <section aria-labelledby="results-title" aria-live="polite">
    <h2 id="results-title" class="text-sm font-semibold uppercase tracking-wide text-slate-400">Your race plan</h2>

    <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <div class="rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-5 text-white shadow-lg shadow-orange-500/20">
        <p class="text-xs font-semibold uppercase tracking-widest text-orange-100">Average pace</p>
        <p class="mt-2 flex items-baseline gap-2">
          <span class="text-5xl font-extrabold tabular-nums" data-testid="result-pace">{{ result?.pace ?? '—' }}</span>
          <span class="text-lg font-medium text-orange-100">/km</span>
        </p>
      </div>

      <div class="rounded-2xl bg-slate-800 p-5 text-white ring-1 ring-white/10">
        <p class="text-xs font-semibold uppercase tracking-widest text-slate-400">Average speed</p>
        <p class="mt-2 flex items-baseline gap-2">
          <span class="text-5xl font-extrabold tabular-nums" data-testid="result-speed">{{ result?.speed ?? '—' }}</span>
          <span class="text-lg font-medium text-slate-400">km/h</span>
        </p>
      </div>
    </div>

    <p class="mt-4 text-sm text-slate-400" data-testid="result-hint">
      <template v-if="result">Based on {{ result.distanceKm }} km. Updates as you type.</template>
      <template v-else>Pick a distance and enter your target time to see your pace.</template>
    </p>
  </section>
</template>
