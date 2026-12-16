import type {
  ChatChunk, ChatRequest, EmbedRequest, ModelEntry, ModelDetails,
  PullProgress, Provider, RunningModel
} from '../types.js';

interface FetchLike { (url: string, init?: RequestInit): Promise<Response> }

export interface OllamaOptions {
  baseUrl?: string | undefined;
  fetchImpl?: FetchLike | undefined;
  keepAlive?: string | undefined;
}

/** Parses <PRE>…<SUF>…<MID> style text is not needed here; this provider speaks JSON APIs. */
export class OllamaProvider implements Provider {
  readonly id = 'ollama';
  private readonly base: string;
  private readonly doFetch: FetchLike;
  private readonly keepAlive: string;

  constructor(opts: OllamaOptions = {}) {
    this.base = (opts.baseUrl ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
    this.doFetch = opts.fetchImpl ?? ((u, i) => fetch(u, i));
    this.keepAlive = opts.keepAlive ?? '10m';
  }

  private async json(path: string, init?: RequestInit): Promise<unknown> {
    const res = await this.doFetch(this.base + path, init);
    if (!res.ok) throw new Error(`ollama ${path} -> HTTP ${res.status}`);
    return res.json() as Promise<unknown>;
  }

  private async post(path: string, body: unknown): Promise<Response> {
    return this.doFetch(this.base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  async health(): Promise<'connected' | 'disconnected'> {
    try {
      const res = await this.doFetch(this.base + '/api/tags', { method: 'GET' });
      return res.ok ? 'connected' : 'disconnected';
    } catch {
      return 'disconnected';
    }
  }

  async listModels(): Promise<ModelEntry[]> {
    const data = await this.json('/api/tags', { method: 'GET' }) as { models?: Array<{ name?: string; size?: number; details?: { parameter_size?: string; quantization_level?: string } }> };
    const out: ModelEntry[] = [];
    for (const m of data.models ?? []) {
      if (!m.name) continue;
      const details = await this.showModel(m.name).catch(() => null);
      out.push({
        id: `${this.id}:${m.name}`,
        name: m.name,
        provider: this.id,
        contextLength: details?.contextLength ?? 8192,
        estimatedVramGb: Math.round(((m.size ?? 0) / 1e9) * 10) / 10,
        badges: badgesFor(m.name, details),
        role: roleFor(m.name)
      });
    }
    return out;
  }

  async showModel(model: string): Promise<ModelDetails> {
    const data = await this.json('/api/show', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model }) }) as {
      model_info?: Record<string, unknown>; capabilities?: string[]; details?: { parameter_size?: string; quantization_level?: string };
    };
    const info = data.model_info ?? {};
    const ctxKeys = Object.keys(info).filter((k) => k.endsWith('context_length'));
    const ctx = ctxKeys.length ? Number(info[ctxKeys[0] ?? ''] ?? 8192) : 8192;
    return {
      contextLength: Number.isFinite(ctx) && ctx > 0 ? ctx : 8192,
      capabilities: Array.isArray(data.capabilities) ? data.capabilities : [],
      parameterSize: data.details?.parameter_size ?? 'unknown',
      quantization: data.details?.quantization_level
    };
  }

  async listRunning(): Promise<RunningModel[]> {
    const data = await this.json('/api/ps', { method: 'GET' }) as { models?: Array<{ name?: string; expires_at?: string; size_vram?: number }> };
    return (data.models ?? [])
      .filter((m): m is { name: string; expires_at?: string; size_vram?: number } => typeof m.name === 'string')
      .map((m) => ({ name: m.name, expiresAt: m.expires_at, sizeVram: m.size_vram }));
  }

  async *pull(model: string): AsyncIterable<PullProgress> {
    const res = await this.post('/api/pull', { model, stream: true });
    if (!res.ok || !res.body) throw new Error(`ollama pull -> HTTP ${res.status}`);
    for await (const o of readNdjson(res.body)) {
      yield {
        status: String(o['status'] ?? ''),
        totalBytes: numOrUndef(o['total']),
        receivedBytes: numOrUndef(o['completed']),
        done: o['status'] === 'success'
      };
    }
  }

  async embed(req: EmbedRequest): Promise<number[][]> {
    const res = await this.post('/api/embed', { model: req.model, input: req.input });
    if (!res.ok) throw new Error(`ollama embed -> HTTP ${res.status}`);
    const data = await res.json() as { embeddings?: number[][] };
    return data.embeddings ?? [];
  }

  async *chat(req: ChatRequest): AsyncIterable<ChatChunk> {
    const body = {
      model: req.model,
      messages: req.messages.map((m) => ({
        role: m.role === 'tool' ? 'tool' : m.role,
        content: m.content,
        ...(m.images && m.images.length ? { images: m.images } : {})
      })),
      stream: true,
      keep_alive: req.keepAlive ?? this.keepAlive,
      options: { num_ctx: req.numCtx, temperature: req.temperature ?? 0.2 },
      ...(req.tools && req.tools.length
        ? { tools: req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } })) }
        : {})
    };
    const res = await this.post('/api/chat', body);
    if (!res.ok || !res.body) {
      yield { finishReason: 'error', error: `ollama chat -> HTTP ${res.status}` };
      return;
    }
    let sawToolCall = false;
    for await (const o of readNdjson(res.body)) {
      const msg = (o['message'] ?? {}) as {
        content?: string;
        tool_calls?: Array<{ function?: { name?: string; arguments?: unknown } }>;
      };
      if (typeof msg.content === 'string' && msg.content.length) yield { delta: msg.content };
      for (const tc of msg.tool_calls ?? []) {
        const fn = tc.function;
        if (!fn || typeof fn.name !== 'string') continue;
        sawToolCall = true;
        yield { toolCall: { id: `call-${counter()}`, name: fn.name, arguments: normalizeToolArgs(fn.arguments) } };
      }
      if (o['done'] === true) yield sawToolCall ? { finishReason: 'tool_calls' } : { finishReason: 'stop' };
    }
    yield sawToolCall ? { finishReason: 'tool_calls' } : { finishReason: 'stop' };
  }
}

let callCounter = 0;
function counter(): number { callCounter += 1; return callCounter; }

function normalizeToolArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === 'string' && raw.trim()) {
    try { return JSON.parse(raw) as Record<string, unknown>; } catch { return { _raw: raw }; }
  }
  return {};
}

function numOrUndef(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncIterable<Record<string, unknown>> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      let obj: Record<string, unknown>;
      try { obj = JSON.parse(line) as Record<string, unknown>; } catch { continue; }
      yield obj;
    }
  }
}

function badgesFor(name: string, details: ModelDetails | null): ModelEntry['badges'] {
  const badges: ModelEntry['badges'] = [];
  const caps = details?.capabilities ?? [];
  if (caps.includes('tools')) badges.push('tools');
  if (caps.includes('vision') || name.includes('vision') || name.includes('llava')) badges.push('vision');
  if (name.includes('thinking') || name.includes('r1')) badges.push('thinking');
  if (!caps.includes('tools')) badges.push('limited');
  return badges;
}

function roleFor(name: string): ModelEntry['role'] {
  if (name.includes('embed')) return 'embeddings';
  if (name.includes('vision') || name.includes('llava')) return 'vision';
  if (name.includes('1.5b') || name.includes('0.5b') || name.includes('3b')) return 'autocomplete';
  return 'agent';
}
