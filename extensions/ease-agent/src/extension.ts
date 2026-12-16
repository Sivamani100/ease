import * as vscode from 'vscode';
import { AgentPanelProvider } from './panel/AgentPanelProvider';
import { AgentHostSupervisor } from './host/AgentHostSupervisor';
import { StatusBarController } from './statusbar/StatusBarController';
import { AutocompleteProvider } from './autocomplete/AutocompleteProvider';
import { InlineCommandProvider } from './inline/InlineCommandProvider';
import { CodeActionsProvider } from './codeActions/CodeActionsProvider';

export function activate(ctx: vscode.ExtensionContext): void {
  const cfg = vscode.workspace.getConfiguration('ease.agent');
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';

  // Agent host supervisor — forks packages/ease-core, reconnects on crash.
  const supervisor = new AgentHostSupervisor({
    workspaceRoot,
    model: cfg.get<string>('model') ?? 'qwen2.5-coder:7b',
    numCtx: cfg.get<number>('numCtx') ?? 8192,
    reviewPolicy: cfg.get<string>('reviewPolicy') as never,
    terminalPolicy: cfg.get<string>('terminalPolicy') as never,
    ollamaUrl: cfg.get<string>('ollamaUrl') ?? 'http://127.0.0.1:11434'
  });
  ctx.subscriptions.push(supervisor);

  // Agent Panel webview (secondary side bar).
  const panel = new AgentPanelProvider(ctx.extensionUri, supervisor);
  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider('ease.agentPanel', panel, { webviewOptions: { retainContextWhenHidden: true } })
  );

  // Status bar.
  const sb = new StatusBarController(supervisor);
  ctx.subscriptions.push(sb);

  // Autocomplete provider.
  if (cfg.get<boolean>('autocompleteEnabled') !== false) {
    const ac = new AutocompleteProvider(supervisor, cfg.get<string>('autocompleteModel') ?? 'qwen2.5-coder:1.5b', cfg.get<number>('numCtx') ?? 8192);
    ctx.subscriptions.push(vscode.languages.registerInlineCompletionItemProvider({ pattern: '**' }, ac));
    ctx.subscriptions.push(ac);
  }

  // Inline command and code actions.
  const inline = new InlineCommandProvider(supervisor, panel);
  const actions = new CodeActionsProvider(panel);
  ctx.subscriptions.push(
    vscode.languages.registerCodeActionsProvider({ pattern: '**' }, actions),
    inline
  );

  // Commands.
  ctx.subscriptions.push(
    vscode.commands.registerCommand('ease.newConversation', () => panel.postMessage({ type: 'newConversation' })),
    vscode.commands.registerCommand('ease.addToChat',      () => inline.addToChat()),
    vscode.commands.registerCommand('ease.inlineCommand',  () => inline.activate()),
    vscode.commands.registerCommand('ease.toggleManager',  () => supervisor.toggleManager()),
    vscode.commands.registerCommand('ease.toggleAutocomplete', () => {
      const enabled = cfg.get<boolean>('autocompleteEnabled') !== false;
      cfg.update('autocompleteEnabled', !enabled, true);
      vscode.window.showInformationMessage(`EASE autocomplete ${!enabled ? 'enabled' : 'disabled'}`);
    })
  );

  supervisor.start();
}

export function deactivate(): void { /* supervisor.dispose() handles cleanup */ }
