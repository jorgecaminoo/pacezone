<script setup lang="ts">
import type { CopyStatus } from '@/composables/useClipboard'

defineProps<{
  status: CopyStatus
  disabled: boolean
}>()

const emit = defineEmits<{
  copy: []
}>()
</script>

<template>
  <div>
    <button
      type="button"
      data-testid="copy-plan"
      :disabled="disabled"
      :class="[
        'flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400',
        status === 'copied'
          ? 'bg-emerald-500 text-white focus-visible:ring-emerald-400'
          : status === 'error'
            ? 'bg-red-500 text-white focus-visible:ring-red-400'
            : 'bg-white text-slate-900 hover:bg-orange-50 focus-visible:ring-orange-400',
      ]"
      @click="emit('copy')"
    >
      <svg v-if="status === 'copied'" class="size-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path fill-rule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" clip-rule="evenodd" />
      </svg>
      <svg v-else class="size-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h7A1.5 1.5 0 0 1 17 3.5v9a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 12.5v-9Z" />
        <path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5V16H8.5A2.5 2.5 0 0 1 6 13.5V6H4.5Z" />
      </svg>
      <span data-testid="copy-plan-label">
        {{ status === 'copied' ? 'Copied!' : status === 'error' ? "Couldn't copy" : 'Copy race plan' }}
      </span>
    </button>
    <p class="sr-only" aria-live="polite" data-testid="copy-plan-status">
      {{ status === 'copied' ? 'Race plan copied to the clipboard.' : status === 'error' ? 'Could not copy the race plan.' : '' }}
    </p>
  </div>
</template>
