import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { globMatch, parseFrontMatter } from './frontmatter.js';
import { estimateTokens } from '../context/ContextManager.js';

export interface LoadedRule {
  source: 'global' | 'workspace' | 'agents-md';
  name: string;
  body: string;
  trigger: 'always' | 'glob' | 'manual' | 'model-decision';
  globs: string[];
}

export const RULE_TOKEN_BUDGET = 2000;

/** Loads rules from global/workspace dirs plus AGENTS.md. */
export function loadRules(globalDir: string, workspaceDir: string): LoadedRule[] {
  const rules: LoadedRule[] = [];
  const pushDir = (dir: string, source: LoadedRule['source']): void => {
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue;
      const raw = readFileSync(join(dir, f), 'utf8');
      const { front, body } = safeParse(raw, join(dir, f));
      rules.push({ source, name: front.name ?? f.replace(/\.md$/, ''), body: body.trim(), trigger: front.trigger, globs: front.globs });
    }
  };
  pushDir(join(workspaceDir, '.ease', 'rules'), 'workspace');
  const agents = join(workspaceDir, 'AGENTS.md');
  if (existsSync(agents)) {
    rules.push({ source: 'agents-md', name: 'AGENTS.md', body: readFileSync(agents, 'utf8').trim(), trigger: 'always', globs: [] });
  }
  pushDir(join(globalDir, 'rules'), 'global');
  return rules;
}

function safeParse(raw: string, label: string) {
  try { return parseFrontMatter(raw); }
  catch { console.error(`ignoring malformed rule front-matter in ${label}`); return { front: { trigger: 'always' as const, globs: [] as string[] }, body: raw }; }
}

/** Renders applicable rules within the token budget; truncation is explicit. */
export function renderRules(rules: LoadedRule[], activePaths: string[] = [], budget = RULE_TOKEN_BUDGET): string {
  const active = rules.filter((r) => {
    if (r.trigger === 'always') return true;
    if (r.trigger === 'glob') return activePaths.some((p) => r.globs.some((g) => globMatch(g, p)));
    return false; // manual/model-decision load on demand
  });
  const lines: string[] = [];
  let used = 0;
  for (const r of active) {
    const header = `# rule: ${r.name} (${r.source})`;
    const block = `${header}\n${r.body}`;
    const cost = estimateTokens(block);
    if (used + cost > budget) {
      const remaining = Math.max(0, budget - used);
      lines.push(`# rule budget exhausted; ${r.name} truncated (showing first ~${remaining} tokens)`);
      lines.push(r.body.slice(0, remaining * 4));
      break;
    }
    lines.push(block);
    used += cost;
  }
  return lines.join('\n\n');
}
