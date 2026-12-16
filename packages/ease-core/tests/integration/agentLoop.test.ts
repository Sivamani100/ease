import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentLoop } from '../../src/agent/AgentLoop.js';
import { Toolset, TOOL_SPECS } from '../../src/tools/toolset.js';
import { NodeFsAdapter } from '../../src/tools/nodeAdapters.js';
import type { FsAdapter, GitAdapter, TerminalAdapter, DiagnosticsAdapter, HostBridge, SemanticIndex } from '../../src/tools/adapters.js';
import { InMemoryStore } from '../../src/store/ConversationStore.js';
import type { ChatChunk, ChatRequest, ConversationRecord, Provider } from '../../src/types.js';
import { encodeToolCall } from '../../src/tools/parsers.js';
import { updateTaskState, parseTaskList } from '../../src/agent/artifacts.js';

/**
 * Scripted-provider integration over the real toolset in a temp repo. These mirror
 * the three headless CLI acceptance tasks without needing a model runtime,
 * which HUMAN_TODO blocks on this machine until Ollama is installed.
 */

function makeDeps(root: string, fsAdapter: FsAdapter, bridge: HostBridge) {
  return {
    fs: fsAdapter,
    git: { status: async () => 'clean', diff: async () => '', log: async () => '' } as GitAdapter,
    terminal: {
      run: async (cmd: string) => `[exit=0] ${cmd}`,
      readOutput: async (id: string) => `[done] ${id}`
    } as unknown as TerminalAdapter,
    diagnostics: { get: async () => 'no diagnostics' } as DiagnosticsAdapter,
    bridge,
    index: { search: async () => '[]', ensureReady: async () => undefined } as unknown as SemanticIndex,
    conversationId: 'conv-1',
    permissions: { workspaceRoot: root, allowOutsideWorkspace: false, terminalPolicy: 'auto' as const, mcpPermissions: {}, grants: {} },
    checkpointWriter: (): void => undefined
  };
}

const bridge: HostBridge = {
  requestApproval: async () => true,
  askUser: async (q) => `user answer for ${q}`,
  notify: async (m) => `notified ${m}`,
  saveKnowledge: async (k) => `saved ${k}`,
  loadSkill: async (n) => `skill ${n}`,
  browserTool: async () => 'browser unavailable in harness',
  mcpTool: async () => 'mcp unavailable in harness'
};

function scriptedProvider(script: (toolTurns: number) => string | null): Provider {
  return {
    id: 'scripted',
    listModels: async () => [],
    embed: async () => [[]],
    pull: async function* () {},
    showModel: async () => ({ contextLength: 8192, capabilities: ['tools'], parameterSize: '1.5b' }),
    listRunning: async () => [],
    health: async () => 'connected',
    chat: async function* (req: ChatRequest): AsyncIterable<ChatChunk> {
      const toolTurns = req.messages.filter((m) => m.role === 'tool').length;
      const payload = script(toolTurns);
      if (payload === null) yield { delta: 'task complete' };
      else yield { delta: payload };
      yield { finishReason: 'stop' };
    }
  };
}

let dir: string;

beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ease-loop-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const convOf = (root: string): ConversationRecord => ({
  id: 'conv-1', workspace: root, title: 'scripted', mode: 'fast', model: 'scripted:m',
  status: 'idle', createdAt: Date.now(), updatedAt: Date.now()
});

describe('scripted agent loop integration', () => {
  it('completes the create-file task through the toolset', async () => {
    const fsAdapter = new NodeFsAdapter(dir);
    const store = new InMemoryStore();
    const conv = convOf(dir);
    store.upsertConversation(conv);
    const createCall = encodeToolCall({
      name: 'write_file',
      arguments: { path: 'hello.ts', content: 'export const greet = (n: string): string => `hello ${n}`;\n' }
    });
    const provider = scriptedProvider((turn) => (turn === 0 ? `creating file now\n${createCall}` : null));
    const events = { steps: 0, done: '', errored: '' };
    const loop = new AgentLoop(
      { conversation: conv, provider, model: 'scripted:m', systemPrompt: 'sys', tools: TOOL_SPECS, nativeTools: false },
      new Toolset(makeDeps(dir, fsAdapter, bridge)),
      store,
      {
        chunk: () => undefined,
        step: () => { events.steps += 1; },
        artifact: () => undefined,
        approval: async () => true,
        done: (s) => { events.done = s; },
        error: (m) => { events.errored = m; }
      }
    );
    await loop.run('create hello.ts exporting a greeting function');
    expect(readFileSync(join(dir, 'hello.ts'), 'utf8')).toContain('export const greet');
    expect(events.steps).toBe(1);
    expect(events.done).toContain('task complete');
    expect(store.listMessages('conv-1').length).toBe(2);
    expect(store.getConversation('conv-1')?.status).toBe('done');
    expect(events.errored).toBe('');
  });

  it('completes the fix-failing-test task through replace_in_file', async () => {
    mkdirSync(join(dir, 'tests'));
    writeFileSync(join(dir, 'tests', 'sample.test.ts'), 'export const add = (a: number, b: number): number => a - b;\n');
    const fsAdapter = new NodeFsAdapter(dir);
    const store = new InMemoryStore();
    const conv = convOf(dir);
    store.upsertConversation(conv);
    const replaceCall = encodeToolCall({
      name: 'replace_in_file',
      arguments: { path: 'tests/sample.test.ts', search: 'a - b', replace: 'a + b' }
    });
    const provider = scriptedProvider((turn) => (turn === 0 ? `fixing the operator\n${replaceCall}` : null));
    const loop = new AgentLoop(
      { conversation: conv, provider, model: 'scripted:m', systemPrompt: 'sys', tools: TOOL_SPECS, nativeTools: false },
      new Toolset(makeDeps(dir, fsAdapter, bridge)),
      store,
      { chunk: () => undefined, step: () => undefined, artifact: () => undefined, approval: async () => true, done: () => undefined, error: () => undefined }
    );
    await loop.run('fix the failing add test');
    expect(readFileSync(join(dir, 'tests', 'sample.test.ts'), 'utf8')).toContain('a + b');
  });

  it('completes the rename-function task and records a live-ticking task artifact', async () => {
    writeFileSync(join(dir, 'src-data.ts'), 'export function processData(x: number): number { return x * 2; }\n');
    const fsAdapter = new NodeFsAdapter(dir);
    const store = new InMemoryStore();
    const conv = convOf(dir);
    store.upsertConversation(conv);
    const renameCall = encodeToolCall({
      name: 'replace_in_file',
      arguments: { path: 'src-data.ts', search: 'function processData', replace: 'function transformData' }
    });
    const artifactCall = encodeToolCall({
      name: 'update_artifact',
      arguments: { name: 'task.md', content: '# Task List\n- [x] rename processData to transformData\n' }
    });
    const provider = scriptedProvider((turn) => {
      if (turn === 0) return `renaming now\n${renameCall}`;
      if (turn === 1) return `recording progress\n${artifactCall}`;
      return null;
    });
    const artifacts: string[] = [];
    const loop = new AgentLoop(
      { conversation: conv, provider, model: 'scripted:m', systemPrompt: 'sys', tools: TOOL_SPECS, nativeTools: false, maxIterations: 6 },
      new Toolset(makeDeps(dir, fsAdapter, bridge)),
      store,
      { chunk: () => undefined, step: () => undefined, artifact: (n) => { artifacts.push(n); }, approval: async () => true, done: () => undefined, error: () => undefined }
    );
    await loop.run('rename processData to transformData');
    const renamed = readFileSync(join(dir, 'src-data.ts'), 'utf8');
    expect(renamed).toContain('transformData');
    expect(renamed).not.toContain('processData');
    const artifactPath = join(dir, '.ease', 'artifacts', 'conv-1', 'task.md');
    expect(existsSync(artifactPath)).toBe(true);
    const taskMd = readFileSync(artifactPath, 'utf8');
    expect(parseTaskList(taskMd)[0]!.state).toBe('done');
    expect(updateTaskState(taskMd, () => true, 'inprogress')).toContain('[/] rename');
    expect(artifacts).toContain('task.md');
  });
});
