import { createInterface } from 'node:readline';

export type RpcMethod = 'agent.start' | 'agent.stop' | 'agent.resume' | 'agent.revert'
  | 'conversation.list' | 'conversation.get' | 'artifact.get' | 'approval.respond';
export type RpcNotification = 'agent.chunk' | 'agent.step' | 'agent.artifact'
  | 'agent.approval' | 'agent.done' | 'agent.error' | 'recovery.available';

export interface RpcRequest { jsonrpc: '2.0'; id?: number | string; method: RpcMethod; params?: Record<string, unknown> | undefined }
export interface RpcResponse { jsonrpc: '2.0'; id?: number | string; result?: unknown; error?: { code: number; message: string } }
export interface RpcPush { jsonrpc: '2.0'; method: RpcNotification; params?: Record<string, unknown> | undefined }

export type MethodHandler = (params: Record<string, unknown>) => Promise<unknown> | unknown;

/** JSON-RPC 2.0 over stdio: newline-delimited frames, server-push notifications. */
export class JsonRpcServer {
  private handlers = new Map<string, MethodHandler>();
  private writer = (frame: string) => { process.stdout.write(frame + '\n'); };

  constructor(
    input: NodeJS.ReadableStream = process.stdin,
    writer?: (frame: string) => void
  ) {
    if (writer) this.writer = writer;
    const rl = createInterface({ input });
    rl.on('line', (line) => { void this.handleLine(line.trim()); });
  }

  register(method: string, handler: MethodHandler): void { this.handlers.set(method, handler); }

  /** Local (in-process) request path used by the CLI: invokes the handler directly. */
  async request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const handler = this.handlers.get(method);
    if (!handler) throw new Error(`no handler for ${method}`);
    return handler(params);
  }

  notify(method: RpcNotification, params?: Record<string, unknown> | undefined): void {
    this.writer(JSON.stringify({ jsonrpc: '2.0', method, params } satisfies RpcPush));
  }

  private async handleLine(line: string): Promise<void> {
    if (!line) return;
    let msg: RpcRequest;
    try { msg = JSON.parse(line) as RpcRequest; } catch { return; }
    const handler = this.handlers.get(msg.method);
    if (!handler) return;
    try {
      const result = await handler(msg.params ?? {});
      if (msg.id !== undefined) this.writer(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result } satisfies RpcResponse));
    } catch (err) {
      if (msg.id !== undefined) {
        this.writer(JSON.stringify({
          jsonrpc: '2.0', id: msg.id,
          error: { code: -32000, message: err instanceof Error ? err.message : String(err) }
        } satisfies RpcResponse));
      }
    }
  }
}

/** Client counterpart used by tests and the extension supervisor. */
export class JsonRpcClient {
  private pending = new Map<string, (value: unknown) => void>();
  private listeners = new Map<string, Array<(params: Record<string, unknown>) => void>>();
  private counter = 0;
  private nextId: () => string;

  constructor(
    private readonly send: (frame: string) => void
  ) {
    this.nextId = (() => { let n = 0; return () => String(++n); })();
    // id alias kept for clarity
    void this.counter;
  }

  onRequestFrame(frame: RpcRequest, reply: (response: RpcResponse) => void): void {
    const handler = this.pending.get(String(frame.id));
    void handler; void reply;
  }

  handleFrame(raw: string): void {
    let msg: RpcResponse | RpcPush;
    try { msg = JSON.parse(raw) as RpcResponse | RpcPush; } catch { return; }
    if ('method' in msg && msg.method) {
      const list = this.listeners.get(msg.method);
      if (list) for (const fn of list) fn((msg as RpcPush).params ?? {});
      return;
    }
    const resp = msg as RpcResponse;
    if (resp.id !== undefined) {
      const key = String(resp.id);
      const resolve = this.clientPending.get(key);
      if (resolve) { this.clientPending.delete(key); resolve(resp); }
    }
  }

  private clientPending = new Map<string, (r: RpcResponse) => void>();

  request(method: RpcMethod, params: Record<string, unknown> = {}): Promise<RpcResponse> {
    const id = this.nextId();
    const frame: RpcRequest = { jsonrpc: '2.0', id, method, params };
    return new Promise((resolve) => {
      this.clientPending.set(id, resolve);
      this.send(JSON.stringify(frame));
    });
  }

  on(method: RpcNotification, fn: (params: Record<string, unknown>) => void): void {
    const list = this.listeners.get(method) ?? [];
    list.push(fn);
    this.listeners.set(method, list);
  }
}
