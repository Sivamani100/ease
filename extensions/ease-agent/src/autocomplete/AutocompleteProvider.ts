import * as vscode from 'vscode';
import type { AgentHostSupervisor } from '../host/AgentHostSupervisor';

const PREFIX_TOKENS = 2000;
const SUFFIX_TOKENS = 500;
const DEBOUNCE_MS   = 200;
const TIMEOUT_MS    = 1500;

/** InlineCompletionItemProvider using FIM prompting against the autocomplete model. */
export class AutocompleteProvider implements vscode.InlineCompletionItemProvider, vscode.Disposable {
  private timer?: ReturnType<typeof setTimeout>;
  private abortController?: AbortController;

  constructor(
    private readonly supervisor: AgentHostSupervisor,
    private readonly model: string,
    private readonly numCtx: number
  ) {}

  provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken
  ): vscode.ProviderResult<vscode.InlineCompletionList> {
    if (context.triggerKind === vscode.InlineCompletionTriggerKind.Invoke) return;
    return new Promise<vscode.InlineCompletionList>((resolve) => {
      clearTimeout(this.timer);
      this.abortController?.abort();
      this.timer = setTimeout(async () => {
        if (token.isCancellationRequested) { resolve({ items: [] }); return; }
        const ctrl = new AbortController();
        this.abortController = ctrl;
        const prefix = getPrefix(document, position, PREFIX_TOKENS);
        const suffix = getSuffix(document, position, SUFFIX_TOKENS);
        const prompt = `<PRE>${prefix}<SUF>${suffix}<MID>`;
        const start = Date.now();
        try {
          const res = await this.supervisor.request('agent.autocomplete', { prompt, model: this.model, numCtx: this.numCtx }) as { text?: string } | null;
          if (token.isCancellationRequested || ctrl.signal.aborted || !res?.text || Date.now() - start > TIMEOUT_MS) {
            resolve({ items: [] }); return;
          }
          resolve({ items: [{ insertText: res.text, range: new vscode.Range(position, position) }] });
        } catch {
          resolve({ items: [] });
        }
      }, DEBOUNCE_MS);
      token.onCancellationRequested(() => { clearTimeout(this.timer); resolve({ items: [] }); });
    });
  }

  dispose(): void { clearTimeout(this.timer); this.abortController?.abort(); }
}

function approxTokens(s: string): number { return Math.ceil(s.length / 4); }

function getPrefix(doc: vscode.TextDocument, pos: vscode.Position, budget: number): string {
  const lines: string[] = [];
  let cost = 0;
  for (let i = pos.line; i >= 0; i--) {
    const line = i === pos.line ? doc.getText(new vscode.Range(new vscode.Position(i, 0), pos)) : doc.lineAt(i).text;
    cost += approxTokens(line + '\n');
    if (cost > budget) break;
    lines.unshift(line);
  }
  return lines.join('\n');
}

function getSuffix(doc: vscode.TextDocument, pos: vscode.Position, budget: number): string {
  const lines: string[] = [];
  let cost = 0;
  const lineCount = doc.lineCount;
  for (let i = pos.line; i < lineCount; i++) {
    const line = i === pos.line ? doc.lineAt(i).text.slice(pos.character) : doc.lineAt(i).text;
    cost += approxTokens(line + '\n');
    if (cost > budget) break;
    lines.push(line);
  }
  return lines.join('\n');
}
