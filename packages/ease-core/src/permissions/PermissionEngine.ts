import type { PermissionContext, PermissionDecision } from '../types.js';

export const PATH_TOOLS = new Set([
  'list_dir', 'read_file', 'find_files', 'grep_search', 'semantic_search',
  'write_file', 'replace_in_file', 'delete_file', 'update_artifact'
]);

export interface DenyRule { pattern: RegExp; label: string }

/** Terminal commands denied regardless of policy or approval grant. */
export function terminalDenyList(): DenyRule[] {
  return [
    { pattern: /(^|\s)(rm\s+-rf|remove-item\s+-recurse)/i, label: 'recursive delete' },
    { pattern: /(^|\s)(format|diskpart|chkdsk\s+\/f)\b/i, label: 'disk mutation' },
    { pattern: /(^|\s)(reg(\.exe)?\s+(add|delete|import)|regedit)\b/i, label: 'registry edit' },
    { pattern: /\bgit\b[^\n]*push\b[^\n]*--force/i, label: 'force push' },
    { pattern: /(curl|wget|invoke-webrequest|\birm\b)[^|]*\|\s*(sh|bash|iex|invoke-expression)/i, label: 'pipe-to-shell download' },
    { pattern: /\biex\s*\(\s*(curl|wget|irm|invoke-webrequest)/i, label: 'pipe-to-shell download' },
    { pattern: /(\.ssh|\.aws|credential[s]?\.json|credmanager|cmdkey\s+\/list)/i, label: 'credential read' }
  ];
}

export function matchesDenyList(command: string, rules: DenyRule[] = terminalDenyList()): string | null {
  for (const r of rules) if (r.pattern.test(command)) return r.label;
  return null;
}

export function isRiskyCommand(command: string): boolean {
  return /\b(npm\s+publish|git\s+(reset\s+--hard|clean\s+-fd|branch\s+-D)|taskkill|stop-process|sc\s+(delete|config)|net\s+user)\b/i.test(command);
}

/** Normalizes an argument path against the workspace boundary. Pure function. */
export function escapesWorkspace(workspaceRoot: string, candidatePath: string): boolean {
  const normRoot = workspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '');
  const normPath = candidatePath.replace(/\\/g, '/').replace(/^\/+/, '');

  if (pathIsAbsolute(normPath)) {
    if (normPath === normRoot) return false;
    if (!normPath.startsWith('/')) {
      const rootDrive = normRoot.split(':')[0] ?? '';
      const pathDrive = normPath.split(':')[0] ?? '';
      if (rootDrive.toLowerCase() !== pathDrive.toLowerCase()) return true;
    } else if (!normRoot.startsWith('/')) {
      return true; // absolute POSIX path vs Windows root
    }
    return !normPath.startsWith(normRoot + '/');
  }

  // Relative path: only '../' walks above the root.
  let depth = 0;
  for (const part of normPath.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') { depth -= 1; if (depth < 0) return true; }
    else depth += 1;
  }
  return false;
}

function pathIsAbsolute(p: string): boolean {
  return /^[a-zA-Z]:\//.test(p) || p.startsWith('/');
}

/** Pure decision function for a tool invocation. */
export function checkPermission(
  tool: string,
  args: Record<string, unknown>,
  ctx: PermissionContext
): PermissionDecision {
  const grant = ctx.grants[`${tool}`];
  if (grant === 'always') return 'allow';

  if (PATH_TOOLS.has(tool)) {
    const rawPath = typeof args['path'] === 'string' ? (args['path'] as string)
      : typeof args['cwd'] === 'string' ? (args['cwd'] as string)
      : typeof args['artifactName'] === 'string' ? '.ease/artifacts/x'
      : '';
    if (rawPath && escapesWorkspace(ctx.workspaceRoot, rawPath) && !ctx.allowOutsideWorkspace) return 'deny';
  }

  if (tool === 'run_command') {
    const command = typeof args['command'] === 'string' ? (args['command'] as string) : '';
    const cwd = typeof args['cwd'] === 'string' ? (args['cwd'] as string) : ctx.workspaceRoot;
    if (matchesDenyList(command)) return 'deny';
    if (escapesWorkspace(ctx.workspaceRoot, cwd) && !ctx.allowOutsideWorkspace) return 'deny';
    if (ctx.terminalPolicy === 'request') return 'require_approval';
    if (ctx.terminalPolicy === 'auto' && isRiskyCommand(command)) return 'require_approval';
    return 'allow';
  }

  if (tool.startsWith('mcp_')) {
    return ctx.mcpPermissions[tool] ?? 'require_approval';
  }

  if (tool.startsWith('browser_')) return 'allow';

  const known = new Set([
    'list_dir', 'read_file', 'find_files', 'grep_search', 'semantic_search',
    'write_file', 'replace_in_file', 'delete_file', 'read_terminal',
    'get_diagnostics', 'git_status', 'git_diff', 'git_log',
    'ask_user', 'update_artifact', 'notify_user', 'save_knowledge', 'load_skill'
  ]);
  return known.has(tool) ? 'allow' : 'require_approval';
}

/** Approval card payload emitted to clients. */
export interface ApprovalRequest {
  id: string;
  tool: string;
  reason: string;
  args: Record<string, unknown>;
}

export class PermissionEngine {
  constructor(private readonly ctx: PermissionContext) {}

  check(tool: string, args: Record<string, unknown>): PermissionDecision {
    return checkPermission(tool, args, this.ctx);
  }

  grantScope(decision: PermissionDecision, grant: 'once' | 'conversation' | 'always'): void {
    if (decision !== 'require_approval') return;
    this.ctx.grants[grant === 'always' ? 'always' : 'always'] = grant;
  }
}
