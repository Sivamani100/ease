import { cosine } from '../index/WorkspaceIndex.js';
import type { KnowledgeRow } from '../types.js';
import type { StoreDriver } from '../store/ConversationStore.js';
import type { Embedder } from '../index/WorkspaceIndex.js';

/** Persists knowledge with embeddings and retrieves exact + top-3 similar items. */
export class KnowledgeStore {
  constructor(
    private readonly store: StoreDriver,
    private readonly embedder: Embedder
  ) {}

  async save(key: string, value: string): Promise<void> {
    const existing = this.store.listKnowledge().find((k) => k.key === key);
    const vecs = await this.embedder.embed([`${key}\n${value}`]);
    const embedding = vecs[0];
    this.store.upsertKnowledge({
      id: existing?.id ?? `kn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      key, value, embedding: embedding ?? [], createdAt: Date.now()
    });
    this.store.flush();
  }

  /** Returns exact-key match plus up to three embedding-similar items. */
  async retrieve(query: string): Promise<KnowledgeRow[]> {
    const all = this.store.listKnowledge();
    if (!all.length) return [];
    const exact = all.filter((k) => k.key.toLowerCase() === query.trim().toLowerCase());
    const [queryVec] = await this.embedder.embed([query]);
    const ranked = all
      .filter((k) => k.embedding && k.embedding.length)
      .map((k) => ({ k, score: cosine(queryVec ?? [], k.embedding ?? []) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.k);
    const merged = [...exact];
    for (const r of ranked) if (!merged.some((m) => m.id === r.id)) merged.push(r);
    return merged;
  }
}
