import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

export interface McpServerConfig {
  name: string;
  transport: 'stdio' | 'sse';
  command?: string;   // stdio
  args?: string[];
  url?: string;       // sse
  env?: Record<string, string>;
}

export interface McpTool { name: string; description?: string; inputSchema?: Record<string, unknown> }

/** Minimal MCP client: initialize -> tools/list -> tools/call over newline JSON-RPC. */
export class MCPClient {
  private proc?: ChildProcessWithoutNullStreams;
  private nextId = 0;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  constructor(private readonly cfg: McpServerConfig) {}

  async initialize(): Promise<McpTool[]> {
    if (this.cfg.transport === 'stdio') {
      if (!this.cfg.command) throw new Error(`stdio server ${this.cfg.name} needs a command`);
      this.proc = spawn(this.cfg.command, this.cfg.args ?? [], { env: { ...process.env, ...this.cfg.env } });
      this.wire();
      await this.call('initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {}, clientInfo: { name: 'ease', version: '0.1.0' }
      });
      void this.notify('notifications/initialized');
      const res = await this.call('tools/list', {}) as { tools?: McpTool[] };
      return res.tools ?? [];
    }
    // SSE transport is planned for the Settings remote-server page; stdio covers local servers now.
    throw new Error('sse transport not implemented yet');
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    return this.call('tools/call', { name, arguments: args });
  }

  toolName(tool: string): string { return `mcp_${this.cfg.name}_${tool}`; }

  private wire(): void {
    const p = this.proc;
    if (!p) return;
    let buf = '';
    p.stdout.on('data', (d) => {
      buf += d.toString();
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line) as { id?: number; result?: unknown; error?: { message: string } };
          if (typeof msg.id === 'number') {
            const entry = this.pending.get(msg.id);
            if (entry) {
              this.pending.delete(msg.id);
              if (msg.error) entry.reject(new Error(msg.error.message ?? 'mcp error'));
              else entry.resolve(msg.result ?? {});
            }
          }
        } catch { /* skip non-JSON noise */ }
      }
    });
    p.on('close', () => {
      for (const [, entry] of this.pending) entry.reject(new Error('mcp server closed'));
      this.pending.clear();
    });
  }

  private call(method: string, params: Record<string, unknown>): Promise<unknown> {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
      setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`mcp ${method} timed out`));
      }, 30000);
    });
  }

  private notify(method: string): void { this.send(JSON.stringify({ jsonrpc: '2.0', method })); }

  private send(frame: string): void {
    this.proc?.stdin.write(frame + '\n');
  }
}
