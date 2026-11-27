import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useClipboard } from '@/composables/useClipboard'

describe('useClipboard', () => {
  const originalExecCommand = document.execCommand

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    // Plain assignments aren't undone by restoreAllMocks; reset so tests stay independent.
    document.execCommand = originalExecCommand
    document.body.innerHTML = ''
  })

  it('restores focus to the previously focused element after the fallback copy', async () => {
    document.execCommand = vi.fn().mockReturnValue(true)
    const button = document.createElement('button')
    document.body.appendChild(button)
    button.focus()
    await useClipboard({ clipboard: null }).copy('text')
    expect(document.activeElement).toBe(button)
  })

  it('selects the whole text explicitly for iOS Safari', async () => {
    let selection: [number | null, number | null] = [null, null]
    document.execCommand = vi.fn(() => {
      const textarea = document.querySelector('textarea')!
      selection = [textarea.selectionStart, textarea.selectionEnd]
      return true
    })
    await useClipboard({ clipboard: null }).copy('race plan')
    expect(selection).toEqual([0, 9])
  })

  it('ignores a copy that finishes after the owning scope is disposed', async () => {
    let resolve!: () => void
    const writeText = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    const scope = effectScope()
    const clip = scope.run(() => useClipboard({ clipboard: { writeText } }))!
    const pending = clip.copy('late')
    scope.stop()
    resolve()
    await pending
    expect(clip.status.value).toBe('idle')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('starts idle', () => {
    expect(useClipboard({ clipboard: null }).status.value).toBe('idle')
  })

  it('copies with the Clipboard API, shows "copied" and resets after 2 s', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const { status, copy } = useClipboard({ clipboard: { writeText } })
    await expect(copy('race plan')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith('race plan')
    expect(status.value).toBe('copied')
    vi.advanceTimersByTime(1999)
    expect(status.value).toBe('copied')
    vi.advanceTimersByTime(1)
    expect(status.value).toBe('idle')
  })

  it('restarts the timer when copying again', async () => {
    const { status, copy } = useClipboard({ clipboard: { writeText: vi.fn().mockResolvedValue(undefined) }, resetMs: 1000 })
    await copy('a')
    vi.advanceTimersByTime(800)
    await copy('b')
    vi.advanceTimersByTime(800)
    expect(status.value).toBe('copied')
    vi.advanceTimersByTime(200)
    expect(status.value).toBe('idle')
  })

  it('falls back to execCommand when the Clipboard API rejects', async () => {
    const execCommand = vi.fn().mockReturnValue(true)
    document.execCommand = execCommand
    const { status, copy } = useClipboard({ clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    await expect(copy('text')).resolves.toBe(true)
    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(status.value).toBe('copied')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('uses execCommand when there is no Clipboard API', async () => {
    document.execCommand = vi.fn().mockReturnValue(true)
    await expect(useClipboard({ clipboard: null }).copy('text')).resolves.toBe(true)
  })

  it('shows an error when every method fails', async () => {
    document.execCommand = vi.fn().mockReturnValue(false)
    const { status, copy } = useClipboard({ clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    await expect(copy('text')).resolves.toBe(false)
    expect(status.value).toBe('error')
    vi.advanceTimersByTime(2000)
    expect(status.value).toBe('idle')
  })

  it('shows an error when execCommand throws', async () => {
    document.execCommand = vi.fn(() => {
      throw new Error('not allowed')
    })
    const { status, copy } = useClipboard({ clipboard: null })
    await expect(copy('text')).resolves.toBe(false)
    expect(status.value).toBe('error')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('shows an error when execCommand does not exist', async () => {
    // @ts-expect-error simulating an environment without execCommand
    document.execCommand = undefined
    const { status, copy } = useClipboard({ clipboard: null })
    await expect(copy('text')).resolves.toBe(false)
    expect(status.value).toBe('error')
  })

  it('uses navigator.clipboard by default', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await useClipboard().copy('default')
    expect(writeText).toHaveBeenCalledWith('default')
  })

  it('clears its timer when the owning scope is disposed', async () => {
    const scope = effectScope()
    const clip = scope.run(() => useClipboard({ clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } }))!
    await clip.copy('x')
    scope.stop()
    vi.advanceTimersByTime(5000)
    expect(clip.status.value).toBe('copied')
  })
})
