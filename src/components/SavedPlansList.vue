<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { describePlan, type PlanStats, type SavedPlan } from '@/domain/plans'

const props = defineProps<{
  plans: readonly SavedPlan[]
}>()

const emit = defineEmits<{
  load: [plan: SavedPlan]
  remove: [id: string]
}>()

/** Id of the plan whose delete is waiting for confirmation. */
const confirmingId = ref<string | null>(null)
const root = ref<HTMLElement | null>(null)

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

/** Stats computed once per plan instead of on every render of every field. */
const stats = computed(() => new Map<string, PlanStats>(props.plans.map((p) => [p.id, describePlan(p)])))

/** Focuses `selector` inside the card of plan `id`, after the DOM has updated. */
async function focusInCard(id: string, selector: string): Promise<void> {
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-plan-id="${CSS.escape(id)}"] ${selector}`)?.focus()
}

function askRemove(id: string): void {
  confirmingId.value = id
  void focusInCard(id, '[data-testid="cancel-delete"]')
}

function cancelRemove(id: string): void {
  confirmingId.value = null
  void focusInCard(id, '[data-testid="delete-plan"]')
}

async function confirmRemove(id: string): Promise<void> {
  const index = props.plans.findIndex((p) => p.id === id)
  confirmingId.value = null
  emit('remove', id)
  await nextTick()
  // Keep keyboard users in place: focus the next plan's Load button, the previous one, or the list.
  const neighbour = props.plans[index] ?? props.plans[index - 1]
  if (neighbour) await focusInCard(neighbour.id, '[data-testid="load-plan"]')
  else root.value?.focus()
}
</script>

<template>
  <div ref="root" tabindex="-1" class="focus:outline-none">
    <p
      v-if="!plans.length"
      class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400"
      data-testid="plans-empty"
    >
      No saved plans yet. Name your race and save it to compare goals later.
    </p>

    <ul v-else class="grid gap-3 sm:grid-cols-2" data-testid="plans-list">
      <li
        v-for="plan in plans"
        :key="plan.id"
        class="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4"
        data-testid="plan-card"
        :data-plan-id="plan.id"
      >
        <div>
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="truncate font-semibold text-slate-900" data-testid="plan-name-label">{{ plan.name }}</h3>
            <time :datetime="plan.savedAt" class="shrink-0 text-xs text-slate-400">
              {{ dateFormat.format(new Date(plan.savedAt)) }}
            </time>
          </div>
          <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm" data-testid="plan-stats">
            <dt class="sr-only">Distance</dt>
            <dd class="col-span-2 text-slate-600">{{ stats.get(plan.id)?.distance }}</dd>
            <dt class="text-slate-400">Target</dt>
            <dd class="text-right font-semibold tabular-nums">{{ stats.get(plan.id)?.targetTime }}</dd>
            <dt class="text-slate-400">Pace</dt>
            <dd class="text-right font-semibold tabular-nums">{{ stats.get(plan.id)?.pace }}</dd>
            <dt class="text-slate-400">Strategy</dt>
            <dd class="text-right">{{ stats.get(plan.id)?.strategy }}</dd>
          </dl>
        </div>

        <div v-if="confirmingId === plan.id" class="flex items-center justify-end gap-2 text-sm" role="group" :aria-label="`Delete ${plan.name}?`">
          <span class="mr-auto text-slate-600">Delete this plan?</span>
          <button
            type="button"
            data-testid="confirm-delete"
            class="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            @click="confirmRemove(plan.id)"
          >
            Yes, delete
          </button>
          <button
            type="button"
            data-testid="cancel-delete"
            class="rounded-lg px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            @click="cancelRemove(plan.id)"
          >
            No
          </button>
        </div>
        <div v-else class="flex justify-end gap-2 text-sm">
          <button
            type="button"
            data-testid="load-plan"
            :aria-label="`Load ${plan.name}`"
            class="rounded-lg border border-orange-500 px-3 py-1.5 font-medium text-orange-700 hover:bg-orange-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            @click="emit('load', plan)"
          >
            Load
          </button>
          <button
            type="button"
            data-testid="delete-plan"
            :aria-label="`Delete ${plan.name}`"
            class="rounded-lg px-3 py-1.5 font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            @click="askRemove(plan.id)"
          >
            Delete
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
