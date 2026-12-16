import * as vscode from 'vscode';
import * as path from 'path';
import type { AgentHostSupervisor } from '../host/AgentHostSupervisor';

/** WebviewViewProvider for the right-side Agent Panel. */
export class AgentPanelProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  private view?: vscode.WebviewView;
  private readonly subs: vscode.Disposable[] = [];

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly supervisor: AgentHostSupervisor
  ) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.extensionUri, '..', '..', 'webviews', 'packages', 'agent-panel', 'dist')
      ]
    };
    webviewView.webview.html = this.buildHtml(webviewView.webview);

    // Extension → Webview: forward all agent host notifications.
    for (const event of ['agent.chunk', 'agent.step', 'agent.artifact', 'agent.approval', 'agent.done', 'agent.error', 'recovery.available']) {
      this.supervisor.on(event, (params) => this.postMessage({ type: event, ...params }));
    }

    // Webview → Extension: handle panel messages.
    this.subs.push(webviewView.webview.onDidReceiveMessage(async (msg: Record<string, unknown>) => {
      const type = msg['type'] as string;
      if (type === 'agent.start') {
        await this.supervisor.startAgent(msg['task'] as string, msg['mode'] as 'planning' | 'fast', msg['model'] as string | undefined);
      } else if (type === 'agent.stop') {
        await this.supervisor.stopAgent();
      } else if (type === 'agent.revert') {
        await this.supervisor.revert(msg['messageId'] as string);
      } else if (type === 'approval.respond') {
        await this.supervisor.respondApproval(msg['approved'] as boolean);
      } else if (type === 'conversation.list') {
        const result = await this.supervisor.request('conversation.list', {});
        this.postMessage({ type: 'conversation.list.result', result });
      }
    }));
  }

  postMessage(msg: Record<string, unknown>): void {
    this.view?.webview.postMessage(msg);
  }

  focus(): void {
    this.view?.show?.(true);
  }

  private buildHtml(webview: vscode.Webview): string {
    const distBase = vscode.Uri.joinPath(this.extensionUri, '..', '..', 'webviews', 'packages', 'agent-panel', 'dist');
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(distBase, 'index.js'));
    const styleUri  = webview.asWebviewUri(vscode.Uri.joinPath(distBase, 'index.css'));
    const nonce = Math.random().toString(36).slice(2);
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} data:;">
  <link rel="stylesheet" href="${styleUri}">
  <title>EASE Agent</title>
</head>
<body class="ease-dark">
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }

  dispose(): void { for (const s of this.subs) s.dispose(); }
}
