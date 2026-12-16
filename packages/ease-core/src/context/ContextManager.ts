export interface ContextLimits {
  numCtx: number;
  headLines: number;
  tailLines: number;
  compactAtRatio: number;   // 0.75
}

export const DEFAULT_LIMITS: ContextLimits = { numCtx: 8192, headLines: 50, tailLines: 50, compactAtRatio: 0.75 };

/** Cheap token estimator: cl100k-ish approximation. Pure. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const words = text.split(/\s+/).filter(Boolean).length;
  const chars = text.length;
  return Math.max(Math.ceil(chars / 4), Math.ceil(words * 1.3));
}

/** Head+tail truncation with an explicit removed-line marker. Pure. */
export function truncateToolOutput(text: string, limits: ContextLimits = DEFAULT_LIMITS): string {
  const lines = text.split('\n');
  if (lines.length <= limits.headLines + limits.tailLines) return text;
  const removed = lines.length - limits.headLines - limits.tailLines;
  const head = lines.slice(0, limits.headLines);
  const tail = lines.slice(lines.length - limits.tailLines);
  return [...head, `[truncated ${removed} lines]`, ...tail].join('\n');
}

/** Conversation record summarization contract for compaction. Pure planner. */
export interface TurnRecord { role: 'user' | 'assistant' | 'tool' | 'system'; content: string }

export interface CompactionPlan {
  compact: boolean;
  summarizeCount: number;       // leading turns to replace with the summary
  retainedFromIndex: number;    // first retained turn index
  marker: string;
}

export function planCompaction(turns: TurnRecord[], limits: ContextLimits = DEFAULT_LIMITS): CompactionPlan {
  const total = turns.reduce((sum, t) => sum + estimateTokens(t.content), 0);
  const budget = limits.numCtx * limits.compactAtRatio;
  if (total <= budget) return { compact: false, summarizeCount: 0, retainedFromIndex: 0, marker: '' };
  let kept = 0;
  let retainedFrom = turns.length;
  let acc = total;
  for (let i = 0; i < turns.length; i++) {
    acc -= estimateTokens(turns[i]!.content);
    kept += 1;
    retainedFrom = i + 1;
    if (acc <= budget * 0.6) break;
  }
  const summarizeCount = turns.length - kept;
  return {
    compact: summarizeCount > 0,
    summarizeCount,
    retainedFromIndex: Math.max(retainedFrom, 0),
    marker: `[Compacted: ${summarizeCount} turns summarized]`
  };
}

export class ContextManager {
  private serializedSystemPrompt: string | null = null;
  private serializedToolSchema: string | null = null;

  constructor(private limits: ContextLimits = DEFAULT_LIMITS) {}

  /** KV-cache stability: the system prompt and tool schema serialize once per session. */
  stabilizeSystemPrompt(prompt: string): string {
    this.serializedSystemPrompt ??= JSON.stringify(prompt);
    return this.serializedSystemPrompt;
  }

  stabilizeToolSchema(tools: unknown[]): string {
    this.serializedToolSchema ??= JSON.stringify(tools);
    return this.serializedToolSchema;
  }

  shouldCompact(turns: TurnRecord[]): boolean {
    return planCompaction(turns, this.limits).compact;
  }

  truncate(text: string): string {
    return truncateToolOutput(text, this.limits);
  }
}
