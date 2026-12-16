import * as vscode from 'vscode';
import type { AgentHostSupervisor } from '../host/AgentHostSupervisor';
import type { AgentPanelProvider } from '../panel/AgentPanelProvider';

export class InlineCommandProvider implements vscode.Disposable {
  constructor(
    private readonly supervisor: AgentHostSupervisor,
    private readonly panel: AgentPanelProvider
  ) {}

  async activate(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    // Terminal inline: if no active editor or terminal focused
    if (!editor) { await this.terminalInline(); return; }
    const selection = editor.selection;
    if (selection.isEmpty) { this.panel.focus(); return; }
    const selectedText = editor.document.getText(selection);
    const prompt = await vscode.window.showInputBox({ placeHolder: 'What would you like EASE to do with this code?', ignoreFocusOut: true });
    if (!prompt) return;
    const result = await this.supervisor.request('agent.start', {
      task: `Inline edit: ${prompt}\n\nCode:\n\`\`\`\n${selectedText}\n\`\`\`\nReturn ONLY the replacement code with no prose.`,
      mode: 'fast'
    }) as { conversationId?: string } | null;
    // The result streams back through the panel's webview; for inline diff we open a diff editor.
    void result;
  }

  async addToChat(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (editor && !editor.selection.isEmpty) {
      const text = editor.document.getText(editor.selection);
      const path  = vscode.workspace.asRelativePath(editor.document.uri);
      const start = editor.selection.start.line + 1;
      const end   = editor.selection.end.line + 1;
      this.panel.postMessage({ type: 'addContext', chip: { type: 'selection', label: `${path}:${start}-${end}`, content: text } });
    }
    this.panel.focus();
  }

  private async terminalInline(): Promise<void> {
    const prompt = await vscode.window.showInputBox({ placeHolder: 'Natural language command…', ignoreFocusOut: true });
    if (!prompt) return;
    const result = await this.supervisor.request('agent.start', {
      task: `Convert this natural-language request to a single shell command for Windows PowerShell. Return ONLY the command, no explanation: ${prompt}`,
      mode: 'fast'
    }) as { conversationId?: string } | null;
    void result;
  }

  dispose(): void { /* nothing to clean up */ }
}
