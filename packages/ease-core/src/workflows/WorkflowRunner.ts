import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFrontMatter } from '../rules/frontmatter.js';

export interface Workflow {
  name: string;
  description: string;
  steps: string[];
  body: string;
  source: 'global' | 'workspace';
}

export function loadWorkflows(globalDir: string, workspaceDir: string): Workflow[] {
  const out: Workflow[] = [];
  const push = (dir: string, source: Workflow['source']): void => {
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue;
      const raw = readFileSync(join(dir, f), 'utf8');
      try {
        const { front, body } = parseFrontMatter(raw);
        out.push({
          name: front.name ?? f.replace(/\.md$/, ''),
          description: front.description ?? '',
          steps: front.steps ?? body.split(/\r?\n/).filter((l) => /^[-*]\s+\S/.test(l)).map((l) => l.replace(/^[-*]\s+/, '')),
          body, source
        });
      } catch { /* skip malformed workflow */ }
    }
  };
  push(join(workspaceDir, '.ease', 'workflows'), 'workspace');
  push(join(globalDir, 'workflows'), 'global');
  return out;
}

export function workflowByName(workflows: Workflow[], name: string): Workflow | undefined {
  return workflows.find((w) => w.name === name);
}

/** Step-by-step execution prompt: the agent follows steps in order. */
export function renderWorkflowPrompt(wf: Workflow): string {
  const steps = wf.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  return `Execute workflow "${wf.name}" step by step, in order:\n${steps}\n\nWorkflow guidance:\n${wf.body}`;
}
