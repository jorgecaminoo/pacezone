<script setup lang="ts">
import { computed } from 'vue'
import { formatPace } from '@/domain/pace'
import type { Split, Strategy } from '@/domain/splits'
import { formatDuration } from '@/domain/time'

const props = defineProps<{
  splits: readonly Split[]
  strategy: Strategy
}>()

const last = computed(() => props.splits.at(-1) ?? null)

/** Kilometer mark as shown in the table: whole km as `5`, partial ones as `21.0975`. */
function formatKm(km: number): string {
  return Number.isInteger(km) ? String(km) : String(Number(km.toFixed(4)))
}

const HALF_LABELS: Record<Split['half'], string> = {
  first: 'first half',
  second: 'second half',
  mixed: 'midpoint',
}

/** The final partial km is highlighted in amber; that takes precedence over the half tint. */
function rowClass(split: Split): string {
  const partial = split.distanceKm < 1
  if (partial) return 'bg-amber-50'
  if (props.strategy !== 'negative') return ''
  if (split.half === 'first') return 'bg-sky-50/60'
  if (split.half === 'second') return 'bg-emerald-50/60'
  return 'bg-gradient-to-r from-sky-50/60 to-emerald-50/60'
}
</script>

<template>
  <section aria-labelledby="splits-title">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="splits-title" class="text-sm font-semibold uppercase tracking-wide text-slate-500">Split breakdown</h2>
      <div v-if="strategy === 'negative' && splits.length" class="flex gap-3 text-xs text-slate-500">
        <span class="flex items-center gap-1"><span class="size-2.5 rounded-sm bg-sky-200" aria-hidden="true" />First half</span>
        <span class="flex items-center gap-1"><span class="size-2.5 rounded-sm bg-gradient-to-r from-sky-200 to-emerald-200" aria-hidden="true" />Midpoint</span>
        <span class="flex items-center gap-1"><span class="size-2.5 rounded-sm bg-emerald-200" aria-hidden="true" />Second half</span>
      </div>
    </div>

    <p v-if="!splits.length" class="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400" data-testid="splits-empty">
      Your kilometer-by-kilometer plan will appear here.
    </p>

    <div v-else class="mt-4 max-h-[32rem] overflow-auto rounded-xl ring-1 ring-slate-200">
      <table class="w-full min-w-[18rem] text-sm tabular-nums" data-testid="split-table">
        <caption class="sr-only">
          {{ strategy === 'negative' ? 'Negative split' : 'Even split' }} plan, kilometer by kilometer
        </caption>
        <thead class="sticky top-0 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" class="px-3 py-3 sm:px-4">Km</th>
            <th scope="col" class="px-3 py-3 text-right sm:px-4">Split pace</th>
            <th scope="col" class="px-3 py-3 text-right sm:px-4">Split time</th>
            <th scope="col" class="px-3 py-3 text-right sm:px-4">Cumulative</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="split in splits" :key="split.index" :class="rowClass(split)" data-testid="split-row">
            <th scope="row" class="px-3 py-2 sm:px-4 text-left font-semibold text-slate-700">
              {{ formatKm(split.endKm) }}
              <span v-if="strategy === 'negative'" class="sr-only">({{ HALF_LABELS[split.half] }})</span>
              <span v-if="split.distanceKm < 1" class="ml-1 text-xs font-normal text-amber-700">
                (+{{ formatKm(split.distanceKm) }} km)
              </span>
            </th>
            <td class="whitespace-nowrap px-3 py-2 sm:px-4 text-right">{{ formatPace(split.paceSecondsPerKm) }} <span class="text-slate-400">/km</span></td>
            <td class="whitespace-nowrap px-3 py-2 sm:px-4 text-right">{{ formatDuration(split.durationSeconds, 'compact') }}</td>
            <td class="whitespace-nowrap px-3 py-2 sm:px-4 text-right font-semibold text-slate-900">{{ formatDuration(split.cumulativeSeconds) }}</td>
          </tr>
        </tbody>
        <tfoot v-if="last" class="sticky bottom-0 bg-slate-900 text-white">
          <tr>
            <th scope="row" class="px-3 py-3 text-left sm:px-4">Finish · {{ formatKm(last.endKm) }} km</th>
            <td colspan="2" />
            <td class="px-3 py-3 text-right font-bold sm:px-4" data-testid="split-finish">{{ formatDuration(last.cumulativeSeconds) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p v-if="splits.length" class="mt-2 text-xs text-slate-400" data-testid="splits-footnote">
      Split times are rounded to whole seconds and always add up exactly to your finish time, so a
      split can differ by 1 s from its pace.
    </p>
  </section>
</template>
