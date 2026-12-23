export class TypingTracker {
  private entries = new Map<string, { name: string; timer: ReturnType<typeof setTimeout> }>();

  constructor(
    private readonly onChange: (names: string[]) => void,
    private readonly ttlMs = 4000,
  ) {}

  touch(userId: string, name: string): void {
    const existing = this.entries.get(userId);
    if (existing) clearTimeout(existing.timer);

    const timer = setTimeout(() => this.clear(userId), this.ttlMs);
    this.entries.set(userId, { name, timer });

    if (!existing) this.emit(); // nur bei neuem Tipper neu rendern
  }

  clear(userId: string): void {
    const entry = this.entries.get(userId);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.entries.delete(userId);
    this.emit();
  }

  dispose(): void {
    for (const { timer } of this.entries.values()) clearTimeout(timer);
    this.entries.clear();
  }

  private emit(): void {
    this.onChange([...this.entries.values()].map((e) => e.name));
  }
}
