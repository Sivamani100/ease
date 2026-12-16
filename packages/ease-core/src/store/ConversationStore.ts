import {
  ApprovalRow, ArtifactCommentRecord, ArtifactRecord, CheckpointRow,
  ConversationRecord, KnowledgeRow, MessageRecord, StepRecord
} from '../types.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';

export interface StoreDriver {
  upsertConversation(c: ConversationRecord): void;
  listConversations(workspace?: string): ConversationRecord[];
  getConversation(id: string): ConversationRecord | undefined;
  updateConversationStatus(id: string, status: ConversationRecord['status']): void;

  appendMessage(m: MessageRecord): void;
  listMessages(conversationId: string): MessageRecord[];

  appendStep(s: StepRecord): void;
  lastCompletedStep(conversationId: string): StepRecord | undefined;

  upsertArtifact(a: ArtifactRecord): void;
  listArtifacts(conversationId: string): ArtifactRecord[];

  addComment(c: ArtifactCommentRecord): void;
  listComments(artifactId: string): ArtifactCommentRecord[];
  resolveComment(id: string): void;

  addCheckpoint(c: CheckpointRow): void;
  checkpointsForMessage(messageId: string): CheckpointRow[];

  addApproval(a: ApprovalRow): void;
  listApprovals(conversationId: string): ApprovalRow[];

  upsertKnowledge(k: KnowledgeRow): void;
  listKnowledge(): KnowledgeRow[];
  flush(): void;
  close(): void;
}

class MemoryTables {
  readonly conversations = new Map<string, ConversationRecord>();
  readonly messages: MessageRecord[] = [];
  readonly steps: StepRecord[] = [];
  readonly artifacts = new Map<string, ArtifactRecord>();
  readonly comments: ArtifactCommentRecord[] = [];
  readonly checkpoints: CheckpointRow[] = [];
  readonly approvals: ApprovalRow[] = [];
  readonly knowledge = new Map<string, KnowledgeRow>();
}

export class InMemoryStore implements StoreDriver {
  protected readonly t = new MemoryTables();

  upsertConversation(c: ConversationRecord): void { this.t.conversations.set(c.id, { ...c }); }
  listConversations(workspace?: string): ConversationRecord[] {
    return [...this.t.conversations.values()]
      .filter((c) => !workspace || c.workspace === workspace)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }
  getConversation(id: string): ConversationRecord | undefined { return this.t.conversations.get(id); }
  updateConversationStatus(id: string, status: ConversationRecord['status']): void {
    const c = this.t.conversations.get(id);
    if (c) { c.status = status; c.updatedAt = Date.now(); }
  }

  appendMessage(m: MessageRecord): void { this.t.messages.push({ ...m }); }
  listMessages(conversationId: string): MessageRecord[] {
    return this.t.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  appendStep(s: StepRecord): void { this.t.steps.push({ ...s }); }
  lastCompletedStep(conversationId: string): StepRecord | undefined {
    const msgIds = new Set(this.listMessages(conversationId).map((m) => m.id));
    const done = this.t.steps.filter((s) => msgIds.has(s.messageId) && s.status === 'done');
    return done.length ? done[done.length - 1] : undefined;
  }

  upsertArtifact(a: ArtifactRecord): void { this.t.artifacts.set(a.id, { ...a }); }
  listArtifacts(conversationId: string): ArtifactRecord[] {
    return [...this.t.artifacts.values()].filter((a) => a.conversationId === conversationId);
  }

  addComment(c: ArtifactCommentRecord): void { this.t.comments.push({ ...c }); }
  listComments(artifactId: string): ArtifactCommentRecord[] { return this.t.comments.filter((c) => c.artifactId === artifactId); }
  resolveComment(id: string): void { const c = this.t.comments.find((x) => x.id === id); if (c) c.status = 'resolved'; }

  addCheckpoint(c: CheckpointRow): void { this.t.checkpoints.push({ ...c }); }
  checkpointsForMessage(messageId: string): CheckpointRow[] { return this.t.checkpoints.filter((c) => c.messageId === messageId); }

  addApproval(a: ApprovalRow): void { this.t.approvals.push({ ...a }); }
  listApprovals(conversationId: string): ApprovalRow[] { return this.t.approvals.filter((a) => a.conversationId === conversationId); }

  upsertKnowledge(k: KnowledgeRow): void { this.t.knowledge.set(k.id, { ...k }); }
  listKnowledge(): KnowledgeRow[] { return [...this.t.knowledge.values()]; }

  flush(): void { /* memory-only */ }
  close(): void { /* memory-only */ }
}

/** Durable JSON-file driver used when better-sqlite3 is unavailable; same contract. */
export class JsonFileStore extends InMemoryStore {
  constructor(file: string = join(homedir(), '.ease', 'ease.db.json')) {
    super();
    this.file = file;
    if (existsSync(file)) {
      try { this.hydrate(JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>); }
      catch { /* corrupted store starts empty rather than crashing the host */ }
    }
  }
  private readonly file: string | undefined;

  private hydrate(parsed: Record<string, unknown>): void {
    const conv = parsed['conversations'];
    if (Array.isArray(conv)) this.t.conversations = new Map(conv as [string, ConversationRecord][]);
    const arts = parsed['artifacts'];
    if (Array.isArray(arts)) this.t.artifacts = new Map(arts as [string, ArtifactRecord][]);
    const kn = parsed['knowledge'];
    if (Array.isArray(kn)) this.t.knowledge = new Map(kn as [string, KnowledgeRow][]);
    const msgs = parsed['messages'];
    if (Array.isArray(msgs)) this.t.messages.push(...(msgs as MessageRecord[]));
    const steps = parsed['steps'];
    if (Array.isArray(steps)) this.t.steps.push(...(steps as StepRecord[]));
    const comments = parsed['comments'];
    if (Array.isArray(comments)) this.t.comments.push(...(comments as ArtifactCommentRecord[]));
    const cps = parsed['checkpoints'];
    if (Array.isArray(cps)) this.t.checkpoints.push(...(cps as CheckpointRow[]));
    const apr = parsed['approvals'];
    if (Array.isArray(apr)) this.t.approvals.push(...(apr as ApprovalRow[]));
  }

  flush(): void {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    writeFileSync(tmp, JSON.stringify({
      conversations: [...this.t.conversations.entries()],
      messages: this.t.messages, steps: this.t.steps,
      artifacts: [...this.t.artifacts.entries()],
      comments: this.t.comments, checkpoints: this.t.checkpoints,
      approvals: this.t.approvals, knowledge: [...this.t.knowledge.entries()]
    }));
    renameSync(tmp, this.file);
  }
}

/**
 * Opens the SQLite driver when better-sqlite3 is importable, otherwise the durable
 * JSON driver. Callers flush after mutation batches; both satisfy StoreDriver.
 */
export async function openStore(file?: string): Promise<StoreDriver> {
  const dbPath = file ?? join(homedir(), '.ease', 'ease.db');
  try {
    const mod = (await import('better-sqlite3')) as unknown as {
      default?: new (path: string) => SqliteDatabase;
    };
    const ctor = mod.default;
    if (!ctor) throw new Error('better-sqlite3 default export missing');
    const { SqliteStore } = await import('./SqliteStore.js');
    return new SqliteStore(new ctor(dbPath));
  } catch {
    const jsonPath = dbPath.endsWith('.json') ? dbPath : dbPath + '.json';
    return new JsonFileStore(jsonPath);
  }
}

export interface SqliteDatabase {
  prepare(sql: string): { run(...args: unknown[]): unknown; all(...args: unknown[]): unknown[] };
  exec(sql: string): void;
  pragma(src: string): unknown;
}
