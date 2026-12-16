export type ConversationId = string;

export interface SchedulerEvent {
  type: 'started' | 'queued' | 'completed' | 'paused';
  id: ConversationId;
  queuePosition?: number;
}

export interface ScheduledJob {
  id: ConversationId;
  running: boolean;
  paused: boolean;
}

/** Concurrency-limiting FIFO scheduler. Pure simulation core for property tests. */
export class AgentScheduler {
  private readonly queue: ConversationId[] = [];
  private readonly jobs = new Map<ConversationId, ScheduledJob>();
  private readonly listeners: Array<(e: SchedulerEvent) => void> = [];
  private maxConcurrent: number;

  constructor(maxConcurrent = 1) { this.maxConcurrent = Math.max(1, maxConcurrent); }

  setMaxConcurrent(n: number): void { this.maxConcurrent = Math.max(1, n); }

  onEvent(fn: (e: SchedulerEvent) => void): void { this.listeners.push(fn); }
  private emit(e: SchedulerEvent): void { for (const fn of this.listeners) fn(e); }

  submit(id: ConversationId): void {
    if (this.jobs.has(id)) return;
    this.jobs.set(id, { id, running: false, paused: false });
    this.queue.push(id);
    this.pump();
  }

  private pump(): void {
    const running = [...this.jobs.values()].filter((j) => j.running && !j.paused).length;
    let slots = this.maxConcurrent - running;
    while (slots > 0) {
      const next = this.queue.findIndex((id) => {
        const j = this.jobs.get(id);
        return j && !j.paused;
      });
      if (next < 0) break;
      const id = this.queue[next]!;
      this.queue.splice(next, 1);
      const job = this.jobs.get(id);
      if (!job) continue;
      job.running = true;
      this.emit({ type: 'started', id });
      slots -= 1;
    }
    this.queue.forEach((id, idx) => this.emit({ type: 'queued', id, queuePosition: idx + 1 }));
  }

  runningCount(): number { return [...this.jobs.values()].filter((j) => j.running && !j.paused).length; }

  queuePosition(id: ConversationId): number | null {
    const idx = this.queue.indexOf(id);
    return idx >= 0 ? idx + 1 : null;
  }

  isRunning(id: ConversationId): boolean {
    const j = this.jobs.get(id);
    return !!j && j.running && !j.paused;
  }

  complete(id: ConversationId): void {
    const j = this.jobs.get(id);
    if (!j) return;
    j.running = false;
    j.paused = false;
    this.emit({ type: 'completed', id });
    this.pump();
  }

  pause(id: ConversationId): void {
    const j = this.jobs.get(id);
    if (!j || !j.running) return;
    j.running = false;
    j.paused = true;
    this.emit({ type: 'paused', id });
    this.pump();
  }

  resume(id: ConversationId): void {
    const j = this.jobs.get(id);
    if (!j) return;
    j.paused = false;
    if (!j.running && !this.queue.includes(id)) this.queue.unshift(id);
    this.pump();
  }
}
