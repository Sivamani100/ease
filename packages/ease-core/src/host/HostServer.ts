import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { JsonRpcServer } from '../ipc/JsonRpcServer.js';
import { OllamaProvider } from '../providers/OllamaProvider.js';
import { OpenAICompatProvider } from '../providers/OpenAICompatProvider.js';
import { ModelRegistry } from '../providers/ModelRegistry.js';
import { AgentLoop } from '../agent/AgentLoop.js';
import { PlanningLoop, type ReviewPolicy } from '../agent/PlanningLoop.js';
import { Toolset } from '../tools/toolset.js';
import { NodeFsAdapter, NodeGitAdapter, NodeTerminalAdapter, NullDiagnosticsAdapter } from '../tools/nodeAdapters.js';
import { openStore, type StoreDriver } from '../store/ConversationStore.js';
import { AgentScheduler } from '../scheduler/AgentScheduler.js';
import { KnowledgeStore } from '../knowledge/KnowledgeStore.js';
import { WorkspaceIndex } from '../index/WorkspaceIndex.js';
import { loadRules, renderRules } from '../rules/RuleLoader.js';
import { discoverSkills, renderSkillIndex } from '../skills/SkillLoader.js';
import { BrowserSession } from '../tools/browser/BrowserSession.js';
import { TOOL_SPECS } from '../tools/toolset.js';
import type { ChatMessage, ConversationRecord, PermissionContext, Provider } from '../types.js';
import type { HostBridge } from '../tools/adapters.js';

export interface HostConfig {
  workspaceRoot: string;
  ollamaUrl?: string | undefined;
  openAiCompatUrl?: string | undefined;
  model?: string | undefined;
  numCtx?: number | undefined;
  nativeTools?: boolean | undefined;
  reviewPolicy?: ReviewPolicy | undefined;
  terminalPolicy?: PermissionContext['terminalPolicy'] | undefined;
  maxConcurrent?: number | undefined;
  globalDir?: string | undefined;
}

/** Wires every subsystem and serves JSON-RPC over stdio. Crash-restartable. */
export class HostServer {
  readonly rpc = new JsonRpcServer();
  private store!: StoreDriver;
  private registry = new ModelRegistry();
  private scheduler = new AgentScheduler(1);
  private browsers = new Map<string, BrowserSession>();
  private current?: { loop: AgentLoop | PlanningLoop; conversation: ConversationRecord };
  private permissions: PermissionContext;
  private readonly cfg: HostConfig;

  constructor(cfg: HostConfig) {
    this.cfg = cfg;
    this.permissions = {
      workspaceRoot: cfg.workspaceRoot,
      allowOutsideWorkspace: false,
      terminalPolicy: cfg.terminalPolicy ?? 'auto',
      mcpPermissions: {},
      grants: {}
    };
    this.scheduler.setMaxConcurrent(cfg.maxConcurrent ?? 1);
  }

  static systemPrompt(root: string, compact: boolean): string {
    const dir = resolve(root, 'packages/ease-core/prompts');
    const file = compact ? 'system-compact.md' : 'system.md';
    try { return readFileSync(join(dir, file), 'utf8'); } catch { return 'You are EASE, a local coding agent.'; }
  }

  async start(): Promise<void> {
    this.store = await openStore();
    const ollama = new OllamaProvider({ baseUrl: this.cfg.ollamaUrl ?? 'http://127.0.0.1:11434' });
    this.registry.add(ollama);
    if (this.cfg.openAiCompatUrl) this.registry.add(new OpenAICompatProvider({ baseUrl: this.cfg.openAiCompatUrl }));
    this.scheduler.onEvent((e) => {
      if (e.type === 'started') this.rpc.notify('agent.chunk', { text: `\n[conversation ${e.id} started]\n` });
    });

    const fsAdapter = new NodeFsAdapter(this.cfg.workspaceRoot);
    const embedProvider = ollama;

    const bridge: HostBridge = {
      requestApproval: async (req: { tool: string; args: Record<string, unknown> }) => {
        this.rpc.notify('agent.approval', { ...req });
        return true; // Supervisor overrides via approval.respond in the wired extension host.
      },
      askUser: async (q: string) => { this.rpc.notify('agent.approval', { tool: 'ask_user', args: { question: q } }); return 'pending user answer (extension bridge)'; },
      notify: async (m: string) => { this.rpc.notify('agent.chunk', { text: `\n[notice] ${m}\n` }); return 'notified'; },
      saveKnowledge: async (k: string, v: string) => {
        const ks = new KnowledgeStore(this.store, { embed: async (inputs) => embedProvider.embed({ model: 'nomic-embed-text', input: inputs }) });
        await ks.save(k, v);
        return `knowledge saved: ${k}`;
      },
      loadSkill: async (name: string) => {
        const skills = discoverSkills(this.cfg.workspaceRoot);
        const body = skills.find((s) => s.name === name);
        return body ? readFileSync(join(this.cfg.workspaceRoot, '.ease', 'skills', name, 'SKILL.md'), 'utf8') : `skill not found: ${name}`;
      },
      browserTool: async (name: string, args: Record<string, unknown>) => this.runBrowserTool(name, args),
      mcpTool: async () => 'mcp servers are configured from Settings; none registered in this host session'
    };

    const semanticIndex = new WorkspaceIndex(this.cfg.workspaceRoot, {
      embed: async (inputs) => embedProvider.embed({ model: 'nomic-embed-text', input: inputs })
    });
    await semanticIndex.ensureReady();

    this.rpc.register('conversation.list', (p) => this.store.listConversations(typeof p['workspace'] === 'string' ? p['workspace'] : undefined));
    this.rpc.register('conversation.get', (p) => {
      const id = String(p['id'] ?? '');
      return { conversation: this.store.getConversation(id), messages: this.store.listMessages(id) };
    });
    this.rpc.register('artifact.get', (p) => {
      const id = String(p['conversationId'] ?? '');
      return this.store.listArtifacts(id).map((a) => ({ name: a.name, version: a.version }));
    });
    this.rpc.register('approval.respond', (p) => { void p; return true; });
    this.rpc.register('agent.stop', () => { this.current?.loop.stop?.(); this.scheduler.complete(this.current?.conversation.id ?? ''); return 'stop requested'; });
    this.rpc.register('agent.resume', () => { const c = this.current?.conversation; if (c) this.scheduler.resume(c.id); return 'resumed'; });
    this.rpc.register('agent.revert', (p) => {
      const messageId = String(p['messageId'] ?? '');
      for (const cp of this.store.checkpointsForMessage(messageId)) {
        void fsAdapter.writeFile(rel(cp.filePath), cp.originalContent);
      }
      return 'reverted';
    });
    this.rpc.register('agent.start', async (p) => {
      const task = String(p['task'] ?? '');
      const mode = p['mode'] === 'fast' ? 'fast' : 'planning';
      const model = String(p['model'] ?? this.cfg.model ?? 'qwen2.5-coder:7b');
      const conversation: ConversationRecord = {
        id: randomUUID(), workspace: this.cfg.workspaceRoot,
        title: task.slice(0, 60) || 'New conversation', mode,
        model, status: 'queued', createdAt: Date.now(), updatedAt: Date.now()
      };
      this.store.upsertConversation(conversation);
      this.store.flush();
      this.scheduler.submit(conversation.id);

      const rules = loadRules(this.cfg.globalDir ?? join(homedir(), '.ease'), this.cfg.workspaceRoot);
      const skills = discoverSkills(this.cfg.workspaceRoot);
      const systemPrompt = [
        HostServer.systemPrompt(process.cwd(), (this.cfg.numCtx ?? 8192) <= 8192),
        renderRules(rules), renderSkillIndex(skills)
      ].filter(Boolean).join('\n\n');

      const provider: Provider = embedProvider;
      const toolsetDeps = {
        fs: fsAdapter,
        git: new NodeGitAdapter(this.cfg.workspaceRoot),
        terminal: new NodeTerminalAdapter(this.cfg.workspaceRoot),
        diagnostics: new NullDiagnosticsAdapter(),
        bridge,
        index: {
          search: async (q: string, topK: number) => semanticIndex.formatHits(await semanticIndex.search(q, topK)),
          ensureReady: async () => undefined
        },
        conversationId: conversation.id,
        permissions: this.permissions,
        checkpointWriter: (filePath: string) => {
          try {
            this.store.addCheckpoint({
              id: randomUUID(), messageId: conversation.id, filePath: abs(filePath),
              originalContent: readFileSync(abs(filePath), 'utf8'), createdAt: Date.now()
            });
          } catch { /* new file: nothing to snapshot */ }
        }
      };
      const toolset = new Toolset(toolsetDeps);

      const events = {
        chunk: (delta: string) => this.rpc.notify('agent.chunk', { delta }),
        step: (s: unknown) => this.rpc.notify('agent.step', { step: s }),
        artifact: (name: string, version: number) => this.rpc.notify('agent.artifact', { name, version }),
        approval: async () => true,
        done: (summary: string) => { this.rpc.notify('agent.done', { summary }); this.scheduler.complete(conversation.id); },
        error: (message: string) => { this.rpc.notify('agent.error', { message }); this.scheduler.complete(conversation.id); }
      };

      const loopOptions = {
        conversation, provider, model, systemPrompt,
        tools: TOOL_SPECS as never,
        nativeTools: this.cfg.nativeTools ?? true,
        numCtx: this.cfg.numCtx ?? 8192
      };
      const loop = mode === 'planning'
        ? new PlanningLoop({ ...loopOptions, reviewPolicy: this.cfg.reviewPolicy ?? 'agent-decides' }, toolset, this.store, events)
        : new AgentLoop(loopOptions, toolset, this.store, events);
      this.current = { loop, conversation };
      // Fire-and-forget: RPC caller gets the conversation id immediately.
      void (mode === 'planning'
        ? (loop as PlanningLoop).run(task)
        : (loop as AgentLoop).run(task));
      return { conversationId: conversation.id };
    });

    // Recovery surface for the extension supervisor after a host restart.
    const lastConversation = this.store.listConversations()[0];
    if (lastConversation) this.rpc.notify('recovery.available', { conversationId: lastConversation.id });

    const rel = (p: string): string => p.startsWith(this.cfg.workspaceRoot) ? p.slice(this.cfg.workspaceRoot.length + 1) : p;
    const abs = (p: string): string => resolve(this.cfg.workspaceRoot, p.startsWith(this.cfg.workspaceRoot) ? p.slice(this.cfg.workspaceRoot.length + 1) : p);
  }

  private async runBrowserTool(name: string, args: Record<string, unknown>): Promise<string> {
    const convId = this.current?.conversation.id ?? 'default';
    let session = this.browsers.get(convId);
    if (!session) {
      session = new BrowserSession({ artifactDir: join(this.cfg.workspaceRoot, '.ease', 'artifacts', convId) });
      this.browsers.set(convId, session);
    }
    const strArg = (k: string): string => (typeof args[k] === 'string' ? args[k] as string : '');
    switch (name) {
      case 'browser_open': return session.open(strArg('url'));
      case 'browser_click': return session.click(strArg('selector'));
      case 'browser_type': return session.type(strArg('selector'), strArg('text'));
      case 'browser_press': return session.press(strArg('key'));
      case 'browser_scroll': return session.scroll(typeof args['amount'] === 'number' ? args['amount'] : 600);
      case 'browser_wait': return session.wait();
      case 'browser_screenshot': return session.screenshot();
      case 'browser_read_page': return session.readPage();
      case 'browser_get_console': return session.consoleLogs();
      case 'browser_get_network_errors': return session.networkErrors();
      case 'browser_stop_recording': return session.stopRecording();
      default: return `unknown browser tool ${name}`;
    }
  }
}

/** ChatMessage import kept for typed message plumbing in future bridges. */
export type { ChatMessage };
