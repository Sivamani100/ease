import { randomUUID } from 'node:crypto';
import type {
  ChatMessage, ChatRequest, ConversationRecord, MessageRecord, Provider, StepRecord, ToolSpec
} from '../types.js';
import { ContextManager, planCompaction, type TurnRecord } from '../context/ContextManager.js';
import { Toolset } from '../tools/toolset.js';
import { parseToolCallText, renderToolSchemaBlock } from '../tools/parsers.js';
import type { StoreDriver } from '../store/ConversationStore.js';

export interface LoopEvents {
  chunk(delta: string): void;
  step(step: StepRecord): void;
  artifact(name: string, version: number): void;
  approval(tool: string, args: Record<string, unknown>): Promise<boolean>;
  done(summary: string): void;
  error(message: string): void;
}

export interface AgentLoopOptions {
  conversation: ConversationRecord;
  provider: Provider;
  model: string;
  systemPrompt: string;
  tools: ToolSpec[];
  nativeTools: boolean;
  numCtx?: number | undefined;
  maxIterations?: number | undefined;
}

/** Streaming agent loop with permission-gated tool execution and text fallback. */
export class AgentLoop {
  private readonly ctxManager = new ContextManager();
  private readonly iterations: number;
  private stopped = false;

  constructor(
    private readonly opts: AgentLoopOptions,
    private readonly toolset: Toolset,
    private readonly store: StoreDriver,
    private readonly events: LoopEvents
  ) {
    this.iterations = opts.maxIterations ?? 24;
  }

  stop(): void { this.stopped = true; }

  async run(userText: string): Promise<void> {
    const conv = this.opts.conversation;
    const userMessage: MessageRecord = {
      id: randomUUID(), conversationId: conv.id, role: 'user', content: userText, createdAt: Date.now()
    };
    this.store.appendMessage(userMessage);
    this.store.updateConversationStatus(conv.id, 'running');

    const messages: ChatMessage[] = [];
    const stabilizedSystem = JSON.parse(this.ctxManager.stabilizeSystemPrompt(this.opts.systemPrompt)) as string;
    const schemaBlob = JSON.parse(this.ctxManager.stabilizeToolSchema(this.opts.tools)) as unknown[];
    const fallbackBlock = this.opts.nativeTools ? '' : `\n${renderToolSchemaBlock(this.opts.tools as never)}`;
    messages.push({ role: 'system', content: stabilizedSystem + fallbackBlock });

    const history = this.store.listMessages(conv.id);
    const turns: TurnRecord[] = history.map((m) => ({ role: m.role === 'system' ? 'system' : m.role, content: m.content }));
    const compaction = planCompaction(turns);
    if (compaction.compact) {
      messages.push({ role: 'user', content: compaction.marker });
    } else {
      for (const t of turns) messages.push({ role: t.role, content: t.content });
    }
    void schemaBlob;

    let finalText = '';
    try {
      for (let i = 0; i < this.iterations && !this.stopped; i++) {
        const req: ChatRequest = {
          model: this.opts.model,
          messages,
          tools: this.opts.nativeTools ? this.opts.tools : undefined,
          numCtx: this.opts.numCtx ?? 8192
        };
        let iterationText = '';
        const toolCalls: Array<{ id: string; name: string; arguments: Record<string, unknown> }> = [];
        for await (const chunk of this.opts.provider.chat(req)) {
          if (this.stopped) break;
          if (chunk.error) throw new Error(chunk.error);
          if (chunk.delta) { iterationText += chunk.delta; this.events.chunk(chunk.delta); }
          if (chunk.toolCall) toolCalls.push(chunk.toolCall);
          if (chunk.finishReason === 'error') throw new Error('provider error');
        }
        if (!this.opts.nativeTools) {
          for (const parsed of parseToolCallText(iterationText)) {
            toolCalls.push({ id: randomUUID(), name: parsed.name, arguments: parsed.arguments });
          }
        }
        if (toolCalls.length === 0) {
          finalText = iterationText;
          break;
        }
        messages.push({ role: 'assistant', content: iterationText || '(tool step)' });
        for (const call of toolCalls) {
          const result = await this.toolset.execute(call.name, call.arguments);
          const step: StepRecord = {
            id: randomUUID(), messageId: userMessage.id,
            type: stepTypeFor(call.name),
            summary: `${call.name} ${summarizeArgs(call.arguments)}`,
            detail: result.ok ? result.output : `error: ${result.error ?? 'unknown'}`,
            status: result.ok ? 'done' : 'failed'
          };
          this.store.appendStep(step);
          this.events.step(step);
          if (call.name === 'update_artifact') {
            const name = typeof call.arguments['name'] === 'string' ? call.arguments['name'] : 'artifact';
            this.events.artifact(name, Date.now());
          }
          messages.push({ role: 'tool', content: result.ok ? result.output : `error: ${result.error ?? ''}`, toolCallId: call.id });
        }
      }
      const assistantMessage: MessageRecord = {
        id: randomUUID(), conversationId: conv.id, role: 'assistant', content: finalText || '(stopped)', createdAt: Date.now()
      };
      this.store.appendMessage(assistantMessage);
      this.store.updateConversationStatus(conv.id, 'done');
      this.store.flush();
      this.events.done(finalText || '(stopped)');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.store.updateConversationStatus(conv.id, 'failed');
      this.events.error(message);
    }
  }
}

function stepTypeFor(tool: string): StepRecord['type'] {
  if (tool.includes('grep') || tool.includes('search') || tool.includes('find')) return 'search';
  if (tool.includes('read') || tool === 'list_dir') return 'read';
  if (tool.includes('write') || tool.includes('replace') || tool.includes('delete') || tool.includes('artifact')) return 'edit';
  if (tool === 'run_command' || tool === 'read_terminal') return 'command';
  if (tool.startsWith('browser_')) return 'browser';
  return 'thinking';
}

function summarizeArgs(args: Record<string, unknown>): string {
  const path = typeof args['path'] === 'string' ? args['path'] : typeof args['command'] === 'string' ? args['command'] : typeof args['query'] === 'string' ? args['query'] : typeof args['name'] === 'string' ? args['name'] : typeof args['question'] === 'string' ? args['question'] : '';
  return String(path).slice(0, 80);
}
