import type { PermissionContext, ToolSpec } from '../types.js';
import { checkPermission } from '../permissions/PermissionEngine.js';
import { applyReplacement } from './editMatcher.js';
import { truncateToolOutput } from '../context/ContextManager.js';
import type { FsAdapter, GitAdapter, TerminalAdapter, DiagnosticsAdapter, HostBridge, SemanticIndex } from './adapters.js';

export interface ToolResult { ok: boolean; output: string; error?: string }

export class ToolExecutionError extends Error {}

export const TOOL_SPECS: ToolSpec[] = [
  { name: 'list_dir', description: 'List a directory relative to the workspace root.', parameters: { type: 'object', properties: { path: { type: 'string' }, depth: { type: 'number' } }, required: ['path'] } },
  { name: 'read_file', description: 'Read a file with optional 0-based line offset and limit.', parameters: { type: 'object', properties: { path: { type: 'string' }, offset: { type: 'number' }, limit: { type: 'number' } }, required: ['path'] } },
  { name: 'find_files', description: 'Find files by glob-ish substring pattern.', parameters: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] } },
  { name: 'grep_search', description: 'Regex search across workspace files.', parameters: { type: 'object', properties: { query: { type: 'string' }, includePattern: { type: 'string' }, caseSensitive: { type: 'boolean' } }, required: ['query'] } },
  { name: 'semantic_search', description: 'Hybrid semantic search over the workspace index.', parameters: { type: 'object', properties: { query: { type: 'string' }, topK: { type: 'number' } }, required: ['query'] } },
  { name: 'write_file', description: 'Create or overwrite a file with full content.', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
  { name: 'replace_in_file', description: 'Replace an exact search block; whitespace-fuzzy fallback.', parameters: { type: 'object', properties: { path: { type: 'string' }, search: { type: 'string' }, replace: { type: 'string' } }, required: ['path', 'search', 'replace'] } },
  { name: 'delete_file', description: 'Delete a file inside the workspace.', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'run_command', description: 'Run a terminal command; streams output; timeout kills.', parameters: { type: 'object', properties: { command: { type: 'string' }, cwd: { type: 'string' }, timeoutMs: { type: 'number' }, background: { type: 'boolean' } }, required: ['command'] } },
  { name: 'read_terminal', description: 'Read output of a background command by id.', parameters: { type: 'object', properties: { commandId: { type: 'string' } }, required: ['commandId'] } },
  { name: 'get_diagnostics', description: 'Language-server diagnostics for a path or the workspace.', parameters: { type: 'object', properties: { path: { type: 'string' } } } },
  { name: 'git_status', description: 'Working tree status.', parameters: { type: 'object', properties: {} } },
  { name: 'git_diff', description: 'Diff of the working tree or a path.', parameters: { type: 'object', properties: { path: { type: 'string' }, staged: { type: 'boolean' } } } },
  { name: 'git_log', description: 'Recent commit log.', parameters: { type: 'object', properties: { limit: { type: 'number' } } } },
  { name: 'ask_user', description: 'Ask the user a clarifying question.', parameters: { type: 'object', properties: { question: { type: 'string' }, options: { type: 'array', items: { type: 'string' } } }, required: ['question'] } },
  { name: 'update_artifact', description: 'Create or update a conversation artifact file.', parameters: { type: 'object', properties: { name: { type: 'string' }, content: { type: 'string' } }, required: ['name', 'content'] } },
  { name: 'notify_user', description: 'Post a toast/status message to the user.', parameters: { type: 'object', properties: { message: { type: 'string' }, level: { type: 'string' } }, required: ['message'] } },
  { name: 'save_knowledge', description: 'Persist a durable fact with key and value.', parameters: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' } }, required: ['key', 'value'] } },
  { name: 'load_skill', description: 'Load the full text of a discovered skill.', parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } }
];

export interface ToolDeps {
  fs: FsAdapter;
  git: GitAdapter;
  terminal: TerminalAdapter;
  diagnostics: DiagnosticsAdapter;
  bridge: HostBridge;
  index: SemanticIndex;
  conversationId: string;
  permissions: PermissionContext;
  checkpointWriter: (filePath: string) => void;
}

export class Toolset {
  constructor(private readonly deps: ToolDeps) {}

  specs(): ToolSpec[] { return TOOL_SPECS; }

  /** Single entrypoint used by the agent loop: permission gate + execute + truncate. */
  async execute(name: string, args: Record<string, unknown>): Promise<ToolResult> {
    const decision = checkPermission(name, args, this.deps.permissions);
    if (decision === 'deny') {
      return { ok: false, output: '', error: `permission denied: ${name} blocked by policy` };
    }
    if (decision === 'require_approval') {
      const approved = await this.deps.bridge.requestApproval({ tool: name, args });
      if (!approved) return { ok: false, output: '', error: `user skipped approval for ${name}` };
    }
    try {
      const out = await this.run(name, args);
      return { ok: true, output: truncateToolOutput(out) };
    } catch (err) {
      return { ok: false, output: '', error: err instanceof Error ? err.message : String(err) };
    }
  }

  private str(args: Record<string, unknown>, key: string): string {
    const v = args[key];
    if (typeof v !== 'string') throw new ToolExecutionError(`${name2(key)} expects a string`);
    return v;
  }

  private async run(name: string, args: Record<string, unknown>): Promise<string> {
    switch (name) {
      case 'list_dir': {
        const depth = typeof args['depth'] === 'number' ? args['depth'] : 1;
        return this.deps.fs.listDir(this.str(args, 'path'), depth);
      }
      case 'read_file': {
        const offset = typeof args['offset'] === 'number' ? args['offset'] : undefined;
        const limit = typeof args['limit'] === 'number' ? args['limit'] : undefined;
        return this.deps.fs.readFile(this.str(args, 'path'), offset, limit);
      }
      case 'find_files': return this.deps.fs.findFiles(this.str(args, 'pattern'));
      case 'grep_search': {
        const include = typeof args['includePattern'] === 'string' ? args['includePattern'] : undefined;
        const cs = args['caseSensitive'] === true;
        return this.deps.fs.grep(this.str(args, 'query'), include, cs);
      }
      case 'semantic_search': {
        const topK = typeof args['topK'] === 'number' ? args['topK'] : 5;
        return this.deps.index.search(this.str(args, 'query'), topK);
      }
      case 'write_file': {
        const p = this.str(args, 'path');
        this.deps.checkpointWriter(p);
        return this.deps.fs.writeFile(p, this.str(args, 'content'));
      }
      case 'replace_in_file': {
        const p = this.str(args, 'path');
        this.deps.checkpointWriter(p);
        const original = await this.deps.fs.readFile(p);
        const res = applyReplacement(original, this.str(args, 'search'), this.str(args, 'replace'));
        if (!res.applied || !res.content) {
          throw new ToolExecutionError(`${res.error?.message ?? 'replacement failed'}\nnearby:\n${res.error?.nearby ?? ''}`);
        }
        await this.deps.fs.writeFile(p, res.content);
        return `replaced (${res.mode}) in ${p}`;
      }
      case 'delete_file': {
        const p = this.str(args, 'path');
        this.deps.checkpointWriter(p);
        return this.deps.fs.deleteFile(p);
      }
      case 'run_command': {
        const timeout = typeof args['timeoutMs'] === 'number' ? args['timeoutMs'] : 300000;
        return this.deps.terminal.run(
          this.str(args, 'command'),
          typeof args['cwd'] === 'string' ? args['cwd'] : undefined,
          timeout,
          args['background'] === true
        );
      }
      case 'read_terminal': return this.deps.terminal.readOutput(this.str(args, 'commandId'));
      case 'get_diagnostics': return this.deps.diagnostics.get(typeof args['path'] === 'string' ? args['path'] : undefined);
      case 'git_status': return this.deps.git.status();
      case 'git_diff': {
        const staged = args['staged'] === true;
        const path = typeof args['path'] === 'string' ? args['path'] : undefined;
        return this.deps.git.diff(staged, path);
      }
      case 'git_log': {
        const limit = typeof args['limit'] === 'number' ? args['limit'] : 10;
        return this.deps.git.log(limit);
      }
      case 'ask_user': return this.deps.bridge.askUser(this.str(args, 'question'));
      case 'update_artifact': {
        await this.deps.fs.writeArtifact(this.deps.conversationId, this.str(args, 'name'), this.str(args, 'content'));
        return `artifact ${this.str(args, 'name')} updated`;
      }
      case 'notify_user': return this.deps.bridge.notify(this.str(args, 'message'));
      case 'save_knowledge': return this.deps.bridge.saveKnowledge(this.str(args, 'key'), this.str(args, 'value'));
      case 'load_skill': return this.deps.bridge.loadSkill(this.str(args, 'name'));
      default:
        if (name.startsWith('browser_')) return this.deps.bridge.browserTool(name, args);
        if (name.startsWith('mcp_')) return this.deps.bridge.mcpTool(name, args);
        throw new ToolExecutionError(`unknown tool: ${name}`);
    }
  }
}

function name2(k: string): string { return k; }
