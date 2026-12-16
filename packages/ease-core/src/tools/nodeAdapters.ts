import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { DiagnosticsAdapter, FsAdapter, GitAdapter, TerminalAdapter } from './adapters.js';

/** Real filesystem adapter scoped to a workspace root. */
export class NodeFsAdapter implements FsAdapter {
  constructor(private readonly root: string) {}

  private abs(relPath: string): string {
    const p = resolve(this.root, relPath.replace(/^[/\\]+/, ''));
    const normRoot = resolve(this.root);
    if (p !== normRoot && !p.startsWith(normRoot + sep)) throw new Error(`path escapes workspace: ${relPath}`);
    return p;
  }

  async listDir(path: string, depth: number): Promise<string> {
    const start = this.abs(path);
    const lines: string[] = [];
    const walk = (dir: string, d: number): void => {
      let entries: string[] = [];
      try { entries = readdirSync(dir); } catch { return; }
      for (const e of entries) {
        if (e === '.git' || e === 'node_modules' || e === '.ease') continue;
        const full = join(dir, e);
        let isDir = false;
        try { isDir = statSync(full).isDirectory(); } catch { continue; }
        lines.push((relative(this.root, full).split(sep).join('/')) + (isDir ? '/' : ''));
        if (isDir && d > 1) walk(full, d - 1);
      }
    };
    walk(start, Math.max(1, depth));
    return lines.join('\n');
  }

  async readFile(path: string, offset?: number, limit?: number): Promise<string> {
    const content = readFileSync(this.abs(path), 'utf8');
    const lines = content.split('\n');
    const from = offset ?? 0;
    const to = limit !== undefined ? Math.min(lines.length, from + limit) : lines.length;
    const sliced = lines.slice(from, to);
    const header = `[${path} lines ${from}-${to - 1} of ${lines.length}]`;
    return header + '\n' + sliced.map((l, i) => `${from + i + 1}: ${l}`).join('\n');
  }

  async findFiles(pattern: string): Promise<string> {
    const needle = pattern.replace(/\*/g, '').toLowerCase();
    const hits: string[] = [];
    const walk = (dir: string): void => {
      let entries: string[] = [];
      try { entries = readdirSync(dir); } catch { return; }
      for (const e of entries) {
        if (e === '.git' || e === 'node_modules') continue;
        const full = join(dir, e);
        let isDir = false;
        try { isDir = statSync(full).isDirectory(); } catch { continue; }
        if (isDir) walk(full);
        else if (e.toLowerCase().includes(needle) || relative(this.root, full).toLowerCase().includes(needle)) {
          hits.push(relative(this.root, full).split(sep).join('/'));
        }
      }
    };
    walk(this.root);
    return hits.slice(0, 200).join('\n');
  }

  async grep(query: string, includePattern?: string, caseSensitive?: boolean): Promise<string> {
    const re = new RegExp(query, caseSensitive ? '' : 'i');
    const include = includePattern ? includePattern.replace(/\*/g, '').toLowerCase() : undefined;
    const out: string[] = [];
    const walk = (dir: string): void => {
      let entries: string[] = [];
      try { entries = readdirSync(dir); } catch { return; }
      for (const e of entries) {
        if (e === '.git' || e === 'node_modules' || e === '.ease') continue;
        const full = join(dir, e);
        let isDir = false;
        try { isDir = statSync(full).isDirectory(); } catch { continue; }
        if (isDir) { walk(full); continue; }
        if (include && !full.toLowerCase().includes(include)) continue;
        let text = '';
        try { text = readFileSync(full, 'utf8'); } catch { continue; }
        text.split('\n').forEach((line, i) => {
          if (re.test(line)) out.push(`${relative(this.root, full).split(sep).join('/')}:${i + 1}: ${line.trim().slice(0, 240)}`);
        });
      }
    };
    walk(this.root);
    return out.slice(0, 200).join('\n') || 'no matches';
  }

  async writeFile(path: string, content: string): Promise<string> {
    const abs = this.abs(path);
    mkdirSync(resolve(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
    return `wrote ${content.length} chars to ${path}`;
  }

  async deleteFile(path: string): Promise<string> {
    rmSync(this.abs(path));
    return `deleted ${path}`;
  }

  async writeArtifact(conversationId: string, name: string, content: string): Promise<void> {
    const dir = resolve(this.root, '.ease', 'artifacts', conversationId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), content);
  }

  async readArtifact(conversationId: string, name: string): Promise<string | null> {
    const p = join(this.root, '.ease', 'artifacts', conversationId, name);
    return existsSync(p) ? readFileSync(p, 'utf8') : null;
  }
}

/** Git adapter delegating to the git CLI in the workspace root. */
export class NodeGitAdapter implements GitAdapter {
  constructor(private readonly root: string) {}
  private git(args: string[]): Promise<string> {
    return new Promise((res, rej) => {
      const p = spawn('git', ['-C', this.root, ...args], { shell: false });
      let out = '', err = '';
      p.stdout.on('data', (d) => { out += d; });
      p.stderr.on('data', (d) => { err += d; });
      p.on('close', (code) => (code === 0 ? res(out || '(clean)') : rej(new Error(err || `git exited ${code}`))));
    });
  }
  status(): Promise<string> { return this.git(['status', '--short']); }
  diff(staged: boolean, path?: string): Promise<string> {
    return this.git(['diff', staged ? '--cached' : '', path ?? ''].filter(Boolean));
  }
  log(limit: number): Promise<string> { return this.git(['log', `-n${limit}`, '--oneline']); }
}

/** Terminal adapter with timeout kill and background jobs with readable output. */
export class NodeTerminalAdapter implements TerminalAdapter {
  private readonly background = new Map<string, { output: string; done: boolean }>();
  private counter = 0;

  constructor(private readonly root: string) {}

  run(command: string, cwd: string | undefined, timeoutMs: number, background: boolean): Promise<string> {
    const id = `cmd-${++this.counter}`;
    const state = { output: '', done: false };
    if (background) this.background.set(id, state);
    return new Promise((resolveRun) => {
      const child = spawn(command, { shell: true, cwd: cwd ? resolve(this.root, cwd) : this.root });
      const timer = setTimeout(() => {
        try { child.kill(); } catch { /* already gone */ }
      }, Math.max(1000, timeoutMs));
      const push = (chunk: Buffer | string): void => { state.output += chunk.toString(); };
      child.stdout?.on('data', push);
      child.stderr?.on('data', push);
      child.on('close', (code) => {
        clearTimeout(timer);
        state.done = true;
        resolveRun(`[${id}] exit=${code ?? 'killed'}\n${state.output || '(no output)'}`);
      });
      if (background) resolveRun(`[${id}] started in background`);
    });
  }

  async readOutput(commandId: string): Promise<string> {
    const s = this.background.get(commandId);
    if (!s) return `unknown commandId ${commandId}`;
    return `${s.done ? '[done]' : '[running]'}\n${s.output}`;
  }
}

export class NullDiagnosticsAdapter implements DiagnosticsAdapter {
  async get(path?: string): Promise<string> { return path ? `diagnostics unavailable for ${path}` : 'diagnostics unavailable'; }
}
