/** In-memory `Storage` for tests. `failOn` makes reads and/or writes throw, like a blocked or full localStorage. */
export class MemoryStorage implements Storage {
  private data = new Map<string, string>()

  constructor(private readonly failOn: { read?: boolean; write?: boolean } = {}) {}

  get length(): number {
    return this.data.size
  }

  clear(): void {
    this.data.clear()
  }

  getItem(key: string): string | null {
    if (this.failOn.read) throw new DOMException('Access denied', 'SecurityError')
    return this.data.get(key) ?? null
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }

  setItem(key: string, value: string): void {
    if (this.failOn.write) throw new DOMException('Quota exceeded', 'QuotaExceededError')
    this.data.set(key, value)
  }
}
