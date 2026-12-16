import { AgentLoop, type LoopEvents } from './AgentLoop.js';
import type { Provider, ToolSpec, ConversationRecord } from '../types.js';
import { Toolset } from '../tools/toolset.js';
import type { StoreDriver } from '../store/ConversationStore.js';
import { parsePlan, planRequiresReview } from './artifacts.js';

export type ReviewPolicy = 'always-proceed' | 'request-review' | 'agent-decides';

export interface PlanningLoopOptions {
  conversation: ConversationRecord;
  provider: Provider;
  model: string;
  systemPrompt: string;
  tools: ToolSpec[];
  nativeTools: boolean;
  reviewPolicy: ReviewPolicy;
  numCtx?: number | undefined;
}

/**
 * Planning-mode wrapper: research + plan artifacts, review gate, then delegates
 * execution to AgentLoop with a directive that ticks tasks live and writes the
 * walkthrough artifact on completion.
 */
export class PlanningLoop {
  private activeLoop: AgentLoop | undefined;

  stop(): void { this.activeLoop?.stop(); }

  constructor(
    private readonly opts: PlanningLoopOptions,
    private readonly toolset: Toolset,
    private readonly store: StoreDriver,
    private readonly events: LoopEvents
  ) {}

  private planDirective(task: string): string {
    return [
      `User task: ${task}`,
      '',
      'Follow PLANNING mode strictly:',
      '1) Research: use only read/search tools until you understand the change.',
      '2) Call update_artifact with name "task.md" containing a checkbox task list; states use [ ], [/], [x], [!].',
      '3) Call update_artifact with name "implementation_plan.md" containing Goal, a Proposed Changes table with [NEW]/[MODIFY]/[DELETE], Open Questions, and a Verification Plan. Tag risky rows with [RISKY] and ambiguous ones with [AMBIGUOUS].',
      '4) Wait for the user decision reported in the next user message (APPROVE or REJECT with comments). Do not edit files before that message arrives.',
      '5) After approval, execute tasks one by one, calling update_artifact("task.md", ...) after each subtask to tick items live.',
      '6) Verify with run_command when tests/build exist.',
      '7) Call update_artifact with name "walkthrough.md" summarizing what changed, how verified, and any screenshots or recordings.'
    ].join('\n');
  }

  async run(task: string): Promise<void> {
    const inner = new AgentLoop(
      { ...this.opts, systemPrompt: this.opts.systemPrompt },
      this.toolset, this.store, this.events
    );
    this.activeLoop = inner;
    await inner.run(this.planDirective(task));
    // The review gate is enforced host-side: after the plan artifact lands, pause.
    const artifacts = this.store.listArtifacts(this.opts.conversation.id);
    const plan = artifacts.find((a) => a.name === 'implementation_plan.md');
    if (!plan) return;
    let content = '';
    try {
      const fs = await import('node:fs/promises');
      content = await fs.readFile(plan.path, 'utf8');
    } catch { return; }
    const model = parsePlan(content);
    const gate = this.opts.reviewPolicy === 'request-review'
      || (this.opts.reviewPolicy === 'agent-decides' && planRequiresReview(model));
    if (gate) this.store.updateConversationStatus(this.opts.conversation.id, 'waiting');
  }
}
