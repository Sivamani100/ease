import { InMemoryStore, type SqliteDatabase } from './ConversationStore.js';
import type {
  ApprovalRow, ArtifactCommentRecord, ArtifactRecord, CheckpointRow,
  ConversationRecord, KnowledgeRow, MessageRecord, StepRecord
} from '../types.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, workspace TEXT, title TEXT, mode TEXT, model TEXT, status TEXT, created_at INTEGER, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, conversation_id TEXT, role TEXT, content TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS steps (id TEXT PRIMARY KEY, message_id TEXT, type TEXT, summary TEXT, detail TEXT, status TEXT, duration_ms INTEGER);
CREATE TABLE IF NOT EXISTS artifacts (id TEXT PRIMARY KEY, conversation_id TEXT, name TEXT, path TEXT, version INTEGER, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS artifact_comments (id TEXT PRIMARY KEY, artifact_id TEXT, anchor_text TEXT, anchor_start INTEGER, anchor_end INTEGER, comment TEXT, status TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS checkpoints (id TEXT PRIMARY KEY, message_id TEXT, file_path TEXT, original_content TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, tool TEXT, args_json TEXT, grant TEXT, conversation_id TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS knowledge (id TEXT PRIMARY KEY, key TEXT, value TEXT, embedding BLOB, created_at INTEGER);
`;

/** SQLite-backed store mirroring the in-memory contract row-for-row. */
export class SqliteStore extends InMemoryStore {
  constructor(private readonly db: SqliteDatabase) {
    super();
    db.exec(SCHEMA);
    this.loadAll();
  }

  private loadAll(): void {
    for (const row of this.db.prepare('SELECT * FROM conversations').all() as ConversationRecord[]) {
      this.upsertConversation(row);
    }
    for (const row of this.db.prepare('SELECT id, conversation_id as conversationId, role, content, created_at as createdAt FROM messages').all() as MessageRecord[]) {
      this.appendMessage(row);
    }
    for (const row of this.db.prepare('SELECT * FROM steps').all() as StepRecord[]) this.appendStep(row);
    for (const row of this.db.prepare('SELECT * FROM artifacts').all() as ArtifactRecord[]) this.upsertArtifact(row);
    for (const row of this.db.prepare('SELECT * FROM artifact_comments').all() as ArtifactCommentRecord[]) this.addComment(row);
    for (const row of this.db.prepare('SELECT * FROM checkpoints').all() as CheckpointRow[]) this.addCheckpoint(row);
    for (const row of this.db.prepare('SELECT * FROM approvals').all() as ApprovalRow[]) this.addApproval(row);
    for (const row of this.db.prepare('SELECT id, key, value, created_at as createdAt FROM knowledge').all() as KnowledgeRow[]) {
      this.upsertKnowledge(row);
    }
  }

  upsertConversation(c: ConversationRecord): void {
    super.upsertConversation(c);
    this.db.prepare('INSERT OR REPLACE INTO conversations (id, workspace, title, mode, model, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(c.id, c.workspace, c.title, c.mode, c.model, c.status, c.createdAt, c.updatedAt);
  }
  updateConversationStatus(id: string, status: ConversationRecord['status']): void {
    super.updateConversationStatus(id, status);
    this.db.prepare('UPDATE conversations SET status=?, updated_at=? WHERE id=?').run(status, Date.now(), id);
  }
  appendMessage(m: MessageRecord): void {
    super.appendMessage(m);
    this.db.prepare('INSERT OR REPLACE INTO messages (id, conversation_id, role, content, created_at) VALUES (?,?,?,?,?)')
      .run(m.id, m.conversationId, m.role, m.content, m.createdAt);
  }
  appendStep(s: StepRecord): void {
    super.appendStep(s);
    this.db.prepare('INSERT OR REPLACE INTO steps (id, message_id, type, summary, detail, status, duration_ms) VALUES (?,?,?,?,?,?,?)')
      .run(s.id, s.messageId, s.type, s.summary, s.detail ?? null, s.status, s.durationMs ?? null);
  }
  upsertArtifact(a: ArtifactRecord): void {
    super.upsertArtifact(a);
    this.db.prepare('INSERT OR REPLACE INTO artifacts (id, conversation_id, name, path, version, updated_at) VALUES (?,?,?,?,?,?)')
      .run(a.id, a.conversationId, a.name, a.path, a.version, a.updatedAt);
  }
  addComment(c: ArtifactCommentRecord): void {
    super.addComment(c);
    this.db.prepare('INSERT OR REPLACE INTO artifact_comments (id, artifact_id, anchor_text, anchor_start, anchor_end, comment, status, created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(c.id, c.artifactId, c.anchorText, c.anchorStart, c.anchorEnd, c.comment, c.status, c.createdAt);
  }
  resolveComment(id: string): void {
    super.resolveComment(id);
    this.db.prepare('UPDATE artifact_comments SET status=? WHERE id=?').run('resolved', id);
  }
  addCheckpoint(c: CheckpointRow): void {
    super.addCheckpoint(c);
    this.db.prepare('INSERT OR REPLACE INTO checkpoints (id, message_id, file_path, original_content, created_at) VALUES (?,?,?,?,?)')
      .run(c.id, c.messageId, c.filePath, c.originalContent, c.createdAt);
  }
  addApproval(a: ApprovalRow): void {
    super.addApproval(a);
    this.db.prepare('INSERT OR REPLACE INTO approvals (id, tool, args_json, grant, conversation_id, created_at) VALUES (?,?,?,?,?,?)')
      .run(a.id, a.tool, a.argsJson, a.grant, a.conversationId, a.createdAt);
  }
  upsertKnowledge(k: KnowledgeRow): void {
    super.upsertKnowledge(k);
    this.db.prepare('INSERT OR REPLACE INTO knowledge (id, key, value, embedding, created_at) VALUES (?,?,?,?,?)')
      .run(k.id, k.key, k.value, k.embedding ? Buffer.from(new Float32Array(k.embedding).buffer) : null, k.createdAt);
  }
  flush(): void { /* sqlite writes through immediately */ }
  close(): void { try { this.db.pragma('wal_checkpoint(TRUNCATE)'); } catch { /* best-effort */ } }
}
