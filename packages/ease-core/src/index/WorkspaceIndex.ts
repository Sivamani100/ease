import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { estimateTokens } from '../context/ContextManager.js';

export interface Embedder { embed(inputs: string[]): Promise<number[][]> }

export interface ChunkRow {
  path: string;
  startLine: number;
  endLine: number;
  text: string;
  embedding: number[];
}

export interface SearchHit { path: string; startLine: number; endLine: number; score: number; snippet: string }

const CHUNK_TOKENS = 400;
const OVERLAP_TOKENS = 50;

/** Splits text into ~400-token chunks with 50-token overlap. Pure. */
export function chunkText(text: string, chunkTokens = CHUNK_TOKENS, overlap = OVERLAP_TOKENS): Array<{ startLine: number; endLine: number; text: string }> {
  const lines = text.split('\n');
  const chunks: Array<{ startLine: number; endLine: number; text: string }> = [];
  let start = 0;
  while (start < lines.length) {
    let acc: string[] = [];
    let end = start;
    while (end < lines.length && estimateTokens(acc.join('\n')) < chunkTokens) {
      acc = [...acc, lines[end]!];
      end += 1;
    }
    chunks.push({ startLine: start + 1, endLine: end, text: acc.join('\n') });
    if (end >= lines.length) break;
    // rewind by overlap tokens worth of lines
    let back = end;
    let t = 0;
    while (back > start + 1 && t < overlap) { back -= 1; t += estimateTokens(lines[back] ?? ''); }
    start = back;
  }
  return chunks;
}

export function cosine(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < n; i++) {
    dot += (a[i] ?? 0) * (b[i] ?? 0);
    na += (a[i] ?? 0) ** 2;
    nb += (b[i] ?? 0) ** 2;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** Hybrid ranking: 0.6 * semantic + 0.4 * keyword presence. Pure. */
export function hybridRank(
  semantic: Array<{ path: string; startLine: number; endLine: number; score: number; snippet: string }>,
  keywordPaths: string[]
): SearchHit[] {
  const kw = new Set(keywordPaths.map((p) => p.toLowerCase()));
  const merged = new Map<string, SearchHit>();
  for (const s of semantic) {
    const key = `${s.path}:${s.startLine}`;
    const kwScore = kw.has(s.path.toLowerCase()) ? 1 : 0;
    const score = 0.6 * s.score + 0.4 * kwScore;
    const prev = merged.get(key);
    if (!prev || prev.score < score) merged.set(key, { ...s, score });
  }
  return [...merged.values()].sort((a, b) => b.score - a.score);
}

/** In-repo keyword scan used as the ripgrep half of hybrid retrieval. */
export function keywordPaths(root: string, query: string, limit = 20): string[] {
  const needle = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits: string[] = [];
  const walk = (dir: string): void => {
    let entries: string[] = [];
    try { entries = readdirSync(dir); } catch { return; }
    for (const e of entries) {
      if (e === '.git' || e === 'node_modules' || e === '.ease') continue;
      const full = join(dir, e);
      let isDir = false;
      try { isDir = statSync(full).isDirectory(); } catch { continue; }
      if (isDir) { walk(full); continue; }
      let text = '';
      try { text = readFileSync(full, 'utf8').toLowerCase(); } catch { continue; }
      if (needle.every((w) => text.includes(w))) {
        hits.push(relative(root, full).split(sep).join('/'));
        if (hits.length >= limit) return;
      }
    }
  };
  walk(root);
  return hits;
}

/** Cancelling progress-reporting indexer over the workspace file tree. */
export class WorkspaceIndex {
  private rows: ChunkRow[] = [];
  private cancelled = false;
  private onProgress?: (pct: number) => void;

  constructor(
    private readonly root: string,
    private readonly embedder: Embedder
  ) {}

  setProgressListener(fn: (pct: number) => void): void { this.onProgress = fn; }
  cancel(): void { this.cancelled = true; }

  async ensureReady(): Promise<void> { return; }

  async build(): Promise<number> {
    this.cancelled = false;
    this.rows = [];
    const files = this.collectFiles();
    let done = 0;
    for (const relPath of files) {
      if (this.cancelled) break;
      const abs = resolve(this.root, relPath);
      let text = '';
      try { text = readFileSync(abs, 'utf8'); } catch { continue; }
      const chunks = chunkText(text);
      if (!chunks.length) continue;
      const vectors = await this.embedder.embed(chunks.map((c) => c.text));
      chunks.forEach((c, i) => {
        this.rows.push({
          path: relPath, startLine: c.startLine, endLine: c.endLine,
          text: c.text, embedding: vectors[i] ?? []
        });
      });
      done += 1;
      this.onProgress?.(Math.round((done / Math.max(1, files.length)) * 100));
    }
    return this.rows.length;
  }

  private collectFiles(): string[] {
    const out: string[] = [];
    const walk = (dir: string): void => {
      let entries: string[] = [];
      try { entries = readdirSync(dir); } catch { return; }
      for (const e of entries) {
        if (e === '.git' || e === 'node_modules' || e === '.ease') continue;
        const full = join(dir, e);
        let isDir = false;
        try { isDir = statSync(full).isDirectory(); } catch { continue; }
        if (isDir) walk(full);
        else out.push(relative(this.root, full).split(sep).join('/'));
      }
    };
    walk(this.root);
    return out.filter((p) => /\.(ts|tsx|js|jsx|py|go|rs|md|json)$/i.test(p)).slice(0, 2000);
  }

  /** Re-index a single changed path (incremental update). */
  async reindexFile(relPath: string): Promise<number> {
    this.rows = this.rows.filter((r) => r.path !== relPath);
    const abs = resolve(this.root, relPath);
    if (!existsSync(abs)) return 0;
    const text = readFileSync(abs, 'utf8');
    const chunks = chunkText(text);
    const vectors = await this.embedder.embed(chunks.map((c) => c.text));
    chunks.forEach((c, i) => {
      this.rows.push({ path: relPath, startLine: c.startLine, endLine: c.endLine, text: c.text, embedding: vectors[i] ?? [] });
    });
    return chunks.length;
  }

  async search(query: string, topK = 5): Promise<SearchHit[]> {
    const [queryVec] = await this.embedder.embed([query]);
    const semantic = this.rows
      .map((r) => ({
        path: r.path, startLine: r.startLine, endLine: r.endLine,
        score: cosine(queryVec ?? [], r.embedding),
        snippet: r.text.split('\n').slice(0, 5).join('\n')
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    return hybridRank(semantic, keywordPaths(this.root, query)).slice(0, topK);
  }

  formatHits(hits: SearchHit[]): string {
    return hits.map((h) => `${h.path}:${h.startLine}-${h.endLine} score=${h.score.toFixed(3)}\n${h.snippet}`).join('\n---\n') || 'no semantic matches';
  }
}
