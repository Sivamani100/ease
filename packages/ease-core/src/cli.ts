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
  const workspace = resolve(flag('workspace') ?? process.cwd());
  const host = new HostServer({
    workspaceRoot: workspace,
    model: flag('model'),
    numCtx: flag('num-ctx') ? Number(flag('num-ctx')) : undefined,
    reviewPolicy: (flag('review') as 'request-review' | undefined) ?? 'agent-decides',
    terminalPolicy: (flag('terminal') as 'auto' | undefined) ?? 'auto',
    maxConcurrent: flag('concurrency') ? Number(flag('concurrency')) : undefined
  });
  await host.start();
  if (task) {
    const mode = flag('mode') === 'fast' ? 'fast' : 'planning';
    const result = await host.rpc.request('agent.start', { task, mode, model: flag('model') });
    console.log(JSON.stringify(result));
  } else {
    console.log('EASE agent host running on stdio (JSON-RPC 2.0). Send {"jsonrpc":"2.0","id":1,"method":"agent.start","params":{"task":"..."}}');
  }
}

void main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
