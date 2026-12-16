import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFrontMatter } from '../rules/frontmatter.js';

export interface Skill {
  name: string;
  description: string;
  path: string;
}

export function discoverSkills(workspaceDir: string): Skill[] {
  const dir = join(workspaceDir, '.ease', 'skills');
  if (!existsSync(dir)) return [];
  const out: Skill[] = [];
  for (const entry of readdirSync(dir)) {
    const skillFile = join(dir, entry, 'SKILL.md');
    if (!existsSync(skillFile)) continue;
    try {
      const { front } = parseFrontMatter(readFileSync(skillFile, 'utf8'));
      out.push({ name: front.name ?? entry, description: front.description ?? '', path: skillFile });
    } catch { /* skip malformed skill */ }
  }
  return out;
}

/** Index injected into the system prompt: names + descriptions only. */
export function renderSkillIndex(skills: Skill[]): string {
  if (!skills.length) return '';
  return ['Skills available (call load_skill(name) when relevant):', ...skills.map((s) => `- ${s.name}: ${s.description}`)].join('\n');
}

export function loadSkillBody(skills: Skill[], name: string): string | null {
  const s = skills.find((x) => x.name === name);
  return s ? readFileSync(s.path, 'utf8') : null;
}
