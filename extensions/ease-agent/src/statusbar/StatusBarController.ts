import * as vscode from 'vscode';
import type { AgentHostSupervisor } from '../host/AgentHostSupervisor';

export class StatusBarController implements vscode.Disposable {
  private readonly modelItem  = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  private readonly agentItem  = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
  private readonly subs: vscode.Disposable[] = [];

  constructor(private readonly supervisor: AgentHostSupervisor) {
    this.modelItem.command  = 'ease.toggleManager';
    this.modelItem.tooltip  = 'Click to open EASE Manager';
    this.agentItem.tooltip  = 'EASE agent status';
    this.updateModel('grey');
    this.updateAgent('idle');
    this.modelItem.show();
    this.agentItem.show();
    this.subs.push(supervisor.onStatusChange.event((s) => this.updateAgent(s)));
    supervisor.on('recovery.available', () => this.updateModel('grey'));
  }

  private dot(color: 'green' | 'grey' | 'red'): string {
    return color === 'green' ? '$(circle-filled)' : color === 'red' ? '$(error)' : '$(circle-outline)';
  }

  updateModel(dot: 'green' | 'grey' | 'red', name = 'EASE'): void {
    this.modelItem.text = `${this.dot(dot)} ${name}`;
    this.modelItem.color = dot === 'green' ? new vscode.ThemeColor('terminal.ansiGreen') : dot === 'red' ? new vscode.ThemeColor('terminal.ansiRed') : undefined;
  }

  private updateAgent(status: string): void {
    const labels: Record<string, string> = { idle: 'idle', running: '$(loading~spin) working', waiting: '$(bell) review' };
    this.agentItem.text = `EASE: ${labels[status] ?? status}`;
  }

  dispose(): void {
    this.modelItem.dispose();
    this.agentItem.dispose();
    for (const s of this.subs) s.dispose();
  }
}
