import * as vscode from 'vscode';
import { ChildProcess, fork } from 'child_process';
import * as path from 'path';
import { createInterface } from 'readline';

export interface HostConfig {
  workspaceRoot: string;
  model?: string;
  numCtx?: number;
  reviewPolicy?: string;
  terminalPolicy?: string;
  ollamaUrl?: string;
}

type Listener = (params: Record<string, unknown>) => void;

/** Forks packages/ease-core, streams JSON-RPC, restarts on crash. */
export class AgentHostSupervisor implements vscode.Disposable {
  private child?: ChildProcess;
  private readonly listeners = new Map<string, Listener[]>();
  private counter = 0;
  private readonly pending = new Map<string | number, (r: unknown) => void>();
  private _status: 'idle' | 'running' | 'waiting' = 'idle';
  get status(): 'idle' | 'running' | 'waiting' { return this._status; }
  readonly onStatusChange = new vscode.EventEmitter<typeof this._status>();

  constructor(private readonly cfg: HostConfig) {}

  start(): void { this.spawn(); }

  private spawn(): void {
    const hostEntry = path.join(__dirname, '..', '..', '..', '..', 'packages', 'ease-core', 'dist', 'cli.js');
    this.child = fork(hostEntry, [], {
      cwd: this.cfg.workspaceRoot,
      env: { ...process.env, EASE_WORKSPACE: this.cfg.workspaceRoot }
    });
    const rl = createInterface({ input: this.child.stdout! });
    rl.on('line', (line) => this.handleLine(line));
    this.child.on('exit', (code) => {
      if (code !== 0) {
        this.onStatusChange.fire('idle');
        setTimeout(() => this.spawn(), 2000);
      }
    });
  }

  private handleLine(raw: string): void {
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(raw) as Record<string, unknown>; } catch { return; }
    if (typeof msg['method'] === 'string') {
      const method = msg['method'] as string;
      const list = this.listeners.get(method) ?? [];
      for (const fn of list) fn((msg['params'] ?? {}) as Record<string, unknown>);
      if (method === 'agent.chunk' || method === 'agent.step' || method === 'agent.approval') {
        this._status = method === 'agent.approval' ? 'waiting' : 'running';
        this.onStatusChange.fire(this._status);
      } else if (method === 'agent.done' || method === 'agent.error') {
        this._status = 'idle';
        this.onStatusChange.fire('idle');
      }
    } else if (msg['id'] !== undefined) {
      const resolve = this.pending.get(msg['id'] as string | number);
      if (resolve) { this.pending.delete(msg['id'] as string | number); resolve(msg['result']); }
    }
  }

  send(frame: string): void { this.child?.stdin?.write(frame + '\n'); }

  request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = ++this.counter;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
      setTimeout(() => { if (this.pending.delete(id)) resolve(null); }, 30000);
    });
  }

  on(method: string, fn: Listener): void {
    const list = this.listeners.get(method) ?? [];
    list.push(fn);
    this.listeners.set(method, list);
  }

  async startAgent(task: string, mode: 'planning' | 'fast', model?: string): Promise<unknown> {
    return this.request('agent.start', { task, mode, model: model ?? this.cfg.model });
  }

  async stopAgent(): Promise<void> { await this.request('agent.stop'); }
  async revert(messageId: string): Promise<void> { await this.request('agent.revert', { messageId }); }
  async respondApproval(approved: boolean): Promise<void> { await this.request('approval.respond', { approved }); }

  toggleManager(): void { vscode.commands.executeCommand('workbench.action.openAuxiliaryWindow').then(() => undefined, () => undefined); }

  dispose(): void { this.child?.kill(); }
}
