import * as vscode from 'vscode';
import type { AgentPanelProvider } from '../panel/AgentPanelProvider';

const PROMPTS: Record<string, string> = {
  'ease.fix':       'Fix this problem: ',
  'ease.explain':   'Explain this code clearly: ',
  'ease.tests':     'Write unit tests for this code: ',
  'ease.docs':      'Add JSDoc documentation to this code: '
};

export class CodeActionsProvider implements vscode.CodeActionProvider {
  constructor(private readonly panel: AgentPanelProvider) {}

  provideCodeActions(
    document: vscode.TextDocument,
    range: vscode.Range,
    context: vscode.CodeActionContext
  ): vscode.CodeAction[] {
    const actions: vscode.CodeAction[] = [];
    if (context.diagnostics.length > 0) {
      const a = new vscode.CodeAction('Ask EASE to fix this', vscode.CodeActionKind.QuickFix);
      a.command = { command: 'ease.fixDiagnostic', title: 'Ask EASE to fix', arguments: [document, range, context.diagnostics[0]] };
      actions.push(a);
    }
    if (!range.isEmpty) {
      for (const [id, label] of [['ease.explain', 'Explain with EASE'], ['ease.tests', 'Write tests with EASE'], ['ease.docs', 'Add JSDoc with EASE']] as [string, string][]) {
        const a = new vscode.CodeAction(label, vscode.CodeActionKind.RefactorRewrite);
        a.command = { command: 'ease.selectionAction', title: label, arguments: [document, range, id] };
        actions.push(a);
      }
    }
    return actions;
  }
}

/** Called from extension.ts activations — registers the actual command handlers. */
export function registerCodeActionCommands(ctx: vscode.ExtensionContext, panel: AgentPanelProvider): void {
  ctx.subscriptions.push(
    vscode.commands.registerCommand('ease.fixDiagnostic', (doc: vscode.TextDocument, _range: vscode.Range, diag: vscode.Diagnostic) => {
      const code = doc.getText();
      const line = diag.range.start.line + 1;
      panel.postMessage({ type: 'prefill', prompt: `${PROMPTS['ease.fix']}\nFile: ${vscode.workspace.asRelativePath(doc.uri)}, line ${line}: ${diag.message}\n\n\`\`\`\n${code}\n\`\`\`` });
      panel.focus();
    }),
    vscode.commands.registerCommand('ease.selectionAction', (doc: vscode.TextDocument, range: vscode.Range, actionId: string) => {
      const text = doc.getText(range);
      panel.postMessage({ type: 'prefill', prompt: `${PROMPTS[actionId] ?? ''}\n\`\`\`\n${text}\n\`\`\`` });
      panel.focus();
    })
  );
}
