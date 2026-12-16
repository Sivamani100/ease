import { HostServer } from './host/HostServer.js';
import { resolve } from 'node:path';

/** Headless entry: ease-agent run "<task>" [--workspace path] [--model id] [--mode fast|planning] */
async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const flag = (name: string): string | undefined => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const taskIdx = argv.indexOf('run');
  const task = taskIdx >= 0 ? argv.slice(taskIdx + 1).filter((a) => !a.startsWith('--')).join(' ') : '';
  const workspace = flag('workspace') ?? process.cwd();
  const host = new HostServer({
    workspaceRoot: resolve(workspace),
    model: flag('model'),
    numCtx: flag('num-ctx') ? Number(flag('num-ctx')) : undefined,
    reviewPolicy: (flag('review') as 'request-review' | undefined) ?? 'agent-decides',
    terminalPolicy: (flag('terminal') as 'auto' | undefined) ?? 'auto',
    maxConcurrent: flag('concurrency') ? Number(flag('concurrency')) : undefined
  });
  await host.start();
  if (task) await host.rpc['register']('cli.run', () => null);
  // Direct in-process start for CLI usage:
  if (task) {
    // Reuse the RPC handler path by invoking agent.start logic synchronously.
    const result = await startTask(host, task, flag('mode') === 'fast' ? 'fast' : 'planning', flag('model'));
    console.log(JSON.stringify(result));
  } else {
    console.log('EASE agent host running on stdio (JSON-RPC 2.0). Send {"jsonrpc":"2.0","id":1,"method":"agent.start","params":{"task":"..."}}');
  }
}

async function startTask(host: HostServer, task: string, mode: 'planning' | 'fast', model?: string): Promise<unknown> {
  const rpc = host.rpc as unknown as {
    handlers?: Map<string, (p: Record<string, unknown>) => Promise<unknown>>;
  };
  const handlers = rpc.handlers as Map<string, (p: Record<string, unknown>) => Promise<unknown>> | undefined;
  const start = handlers?.get('agent.start');
  if (!start) throw new Error('agent.start handler missing');
  return start({ task, mode, model });
}

void main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
