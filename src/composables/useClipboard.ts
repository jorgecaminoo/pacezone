import { getCurrentScope, onScopeDispose, readonly, ref, type DeepReadonly, type Ref } from 'vue'

export type CopyStatus = 'idle' | 'copied' | 'error'

export interface ClipboardOptions {
  /** How long the copied/error state stays visible, in ms. */
  resetMs?: number
  /** Clipboard API to use. Defaults to `navigator.clipboard` when available. */
  clipboard?: Pick<Clipboard, 'writeText'> | null
}

export interface ClipboardState {
  status: DeepReadonly<Ref<CopyStatus>>
  /** Copies `text`. Resolves to `true` on success; never throws. */
  copy: (text: string) => Promise<boolean>
}

function defaultClipboard(): Pick<Clipboard, 'writeText'> | null {
  return typeof navigator !== 'undefined' && navigator.clipboard ? navigator.clipboard : null
}

/** Fallback for browsers or contexts without the async Clipboard API (e.g. plain http). */
function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false
  // Selecting the textarea moves focus; remember it so the user's place isn't lost.
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  // iOS Safari ignores select() on a readonly textarea; an explicit range works there.
  textarea.setSelectionRange(0, text.length)
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    textarea.remove()
    previousFocus?.focus()
  }
}

/** Copies text to the clipboard and exposes a short-lived `copied` / `error` status for feedback. */
export function useClipboard(options: ClipboardOptions = {}): ClipboardState {
  const resetMs = options.resetMs ?? 2000
  const clipboard = options.clipboard === undefined ? defaultClipboard() : options.clipboard
  const status = ref<CopyStatus>('idle')
  let timer: ReturnType<typeof setTimeout> | undefined
  let disposed = false

  function show(next: CopyStatus): void {
    if (disposed) return // a copy that resolves after unmount must not start a new timer
    clearTimeout(timer)
    status.value = next
    timer = setTimeout(() => (status.value = 'idle'), resetMs)
  }

  async function copy(text: string): Promise<boolean> {
    let ok = false
    if (clipboard) {
      try {
        await clipboard.writeText(text)
        ok = true
      } catch {
        ok = legacyCopy(text)
      }
    } else {
      ok = legacyCopy(text)
    }
    show(ok ? 'copied' : 'error')
    return ok
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      clearTimeout(timer)
    })
  }

  return { status: readonly(status), copy }
}
