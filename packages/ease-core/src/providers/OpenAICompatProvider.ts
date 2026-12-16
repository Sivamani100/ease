import type {
  ChatChunk, ChatRequest, EmbedRequest, ModelEntry, ModelDetails,
  PullProgress, Provider, RunningModel
} from '../types.js';

interface FetchLike { (url: string, init?: RequestInit): Promise<Response> }

export interface OpenAICompatOptions {
  baseUrl?: string | undefined;      // e.g. http://127.0.0.1:1234/v1
  providerId?: string | undefined;   // 'lmstudio' | 'llamacpp' | custom
  fetchImpl?: FetchLike | undefined;
}

/** OpenAI-compatible local endpoints (LM Studio, llama.cpp server). */
export class OpenAICompatProvider implements Provider {
  readonly id: string;
  private readonly base: string;
  private readonly doFetch: FetchLike;

  constructor(opts: OpenAICompatOptions = {}) {
    this.id = opts.providerId ?? 'openai-compat';
    this.base = (opts.baseUrl ?? 'http://127.0.0.1:1234/v1').replace(/\/$/, '');
    this.doFetch = opts.fetchImpl ?? ((u, i) => fetch(u, i));
  }

  private async post(path: string, body: unknown): Promise<Response> {
    return this.doFetch(this.base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  private async get(path: string): Promise<Response> {
    return this.doFetch(this.base + path, { method: 'GET' });
  }

  async health(): Promise<'connected' | 'disconnected'> {
    try {
      const res = await this.get('/models');
      return res.ok ? 'connected' : 'disconnected';
    } catch { return 'disconnected'; }
  }

  async listModels(): Promise<ModelEntry[]> {
    const res = await this.get('/models');
    if (!res.ok) return [];
    const data = await res.json() as { data?: Array<{ id?: string }> };
    return (data.data ?? [])
      .filter((m): m is { id: string } => typeof m.id === 'string')
      .map((m) => ({
        id: `${this.id}:${m.id}`,
        name: m.id,
        provider: this.id,
        contextLength: 8192,
        estimatedVramGb: 0,
        badges: ['limited'] as ModelEntry['badges'],
        role: 'agent' as const
      }));
  }

  async showModel(model: string): Promise<ModelDetails> {
    return { contextLength: 8192, capabilities: [], parameterSize: 'unknown' };
  }

  async listRunning(): Promise<RunningModel[]> { return []; }

  async *pull(): AsyncIterable<PullProgress> {
    yield { status: 'managed externally by the local server UI', done: true };
  }

  async embed(req: EmbedRequest): Promise<number[][]> {
    const res = await this.post('/embeddings', { model: req.model, input: req.input });
    if (!res.ok) throw new Error(`openai-compat embed -> HTTP ${res.status}`);
    const data = await res.json() as { data?: Array<{ embedding?: number[] }> };
    return (data.data ?? []).map((d) => d.embedding ?? []);
  }

  async *chat(req: ChatRequest): AsyncIterable<ChatChunk> {
    const body = {
      model: req.model,
      stream: true,
      temperature: req.temperature ?? 0.2,
      max_tokens: undefined as unknown,
      messages: req.messages.map((m) => ({
        role: m.role === 'tool' ? 'tool' : m.role,
        content: m.content,
        ...(m.images && m.images.length ? { images: m.images } : {})
      })),
      ...(req.tools && req.tools.length
        ? { tools: req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } })) }
        : {})
    };
    const res = await this.post('/chat/completions', body);
    if (!res.ok || !res.body) {
      yield { finishReason: 'error', error: `openai-compat chat -> HTTP ${res.status}` };
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let sawToolCall = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') { yield sawToolCall ? { finishReason: 'tool_calls' } : { finishReason: 'stop' }; return; }
        let obj: Record<string, unknown>;
        try { obj = JSON.parse(payload) as Record<string, unknown>; } catch { continue; }
        const choices = (obj['choices'] ?? []) as Array<Record<string, unknown>>;
        const choice = choices[0];
        if (!choice) continue;
        const delta = (choice['delta'] ?? {}) as {
          content?: string;
          tool_calls?: Array<{ function?: { name?: string; arguments?: string } }>;
        };
        if (typeof delta.content === 'string' && delta.content.length) yield { delta: delta.content };
        for (const tc of delta.tool_calls ?? []) {
          const fn = tc.function;
          if (!fn || typeof fn.name !== 'string') continue;
          sawToolCall = true;
          let args: Record<string, unknown> = {};
          if (typeof fn.arguments === 'string' && fn.arguments.trim()) {
            try { args = JSON.parse(fn.arguments) as Record<string, unknown>; } catch { args = { _raw: fn.arguments }; }
          } else if (fn.arguments && typeof fn.arguments === 'object') {
            args = fn.arguments as Record<string, unknown>;
          }
          yield { toolCall: { id: `call-${fn.name}`, name: fn.name, arguments: args } };
        }
      }
    }
    yield sawToolCall ? { finishReason: 'tool_calls' } : { finishReason: 'stop' };
  }
}
