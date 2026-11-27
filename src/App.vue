<script setup lang="ts">
import { RACE_OPTIONS } from '@/domain/distances'

const title = import.meta.env.VITE_APP_TITLE ?? 'PaceZone'
</script>

<template>
  <main class="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
    <div class="mx-auto max-w-xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
      <h1 class="text-3xl font-bold tracking-tight text-orange-600">{{ title }}</h1>
      <p class="mt-2 text-slate-600">
        Target race pace and km-by-km pacing strategies for recreational runners.
      </p>

      <h2 class="mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Supported distances
      </h2>
      <ul class="mt-3 grid grid-cols-2 gap-3" data-testid="race-list">
        <li
          v-for="race in RACE_OPTIONS"
          :key="race.id"
          class="rounded-lg border border-slate-200 px-4 py-3"
        >
          <span class="block font-medium">{{ race.label }}</span>
          <span class="text-sm text-slate-500">{{ race.km }} km</span>
        </li>
      </ul>

      <p class="mt-8 text-sm text-slate-400">Pace calculator coming soon.</p>
    </div>
  </main>
</template>
