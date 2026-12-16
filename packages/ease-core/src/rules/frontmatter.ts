export type TriggerKind = 'always' | 'glob' | 'manual' | 'model-decision';

export interface FrontMatter {
  trigger: TriggerKind;
  globs: string[];
  name?: string;
  description?: string;
  steps?: string[];
}

export class FrontMatterParseError extends Error {
  constructor(message: string, readonly raw: string) { super(message); this.name = 'FrontMatterParseError'; }
}

/** Parses YAML-ish front-matter without a YAML dependency. Total; malformed input throws typed errors. */
export function parseFrontMatter(markdown: string): { front: FrontMatter; body: string } {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(markdown);
  if (!fm) return { front: { trigger: 'always', globs: [] }, body: markdown };
  const raw = fm[1] ?? '';
  const body = fm[2] ?? '';
  const front: FrontMatter = { trigger: 'always', globs: [] };
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf(':');
    if (idx <= 0) throw new FrontMatterParseError(`malformed front-matter line: ${trimmed}`, raw);
    const key = trimmed.slice(0, idx).trim();
    const valueRaw = trimmed.slice(idx + 1).trim();
const unquote = (s: string): string => s.replace(/^\s*["']?/, '').replace(/["']?\s*$/, '');

    switch (key) {
      case 'trigger': {
        const v = unquote(valueRaw);
        if (v === 'always' || v === 'glob' || v === 'manual' || v === 'model-decision') front.trigger = v;
        else throw new FrontMatterParseError(`unknown trigger: ${v}`, raw);
        break;
      }
      case 'globs': {
        const list = /^\[.*\]$/.test(valueRaw)
          ? valueRaw.slice(1, -1)
          : valueRaw;
        front.globs = list.split(',').map((s) => unquote(s)).filter(Boolean);
        break;
      }
      case 'name': front.name = unquote(valueRaw); break;
      case 'description': front.description = unquote(valueRaw); break;
      case 'steps': {
        const list = /^\[.*\]$/.test(valueRaw) ? valueRaw.slice(1, -1) : valueRaw;
        front.steps = list.split(',').map((s) => unquote(s)).filter(Boolean);
        break;
      }
      default: break; // unknown keys ignored for forward compatibility
    }
  }
  return { front, body };
}

/** Serializes front-matter in canonical form. Pure; inverse of parse for well-formed input. */
export function serializeFrontMatter(front: FrontMatter, body: string): string {
  const lines = ['---'];
  lines.push(`trigger: ${front.trigger}`);
  if (front.globs.length) lines.push(`globs: [${front.globs.map((g) => `"${g}"`).join(', ')}]`);
  if (front.name) lines.push(`name: "${front.name}"`);
  if (front.description) lines.push(`description: "${front.description}"`);
  if (front.steps && front.steps.length) lines.push(`steps: [${front.steps.map((s) => `"${s}"`).join(', ')}]`);
  lines.push('---', '');
  return lines.join('\n') + body;
}

/** Glob matcher supporting **, * and ? with the small surface rules use. */
export function globMatch(pattern: string, path: string): boolean {
  const re = new RegExp(
    '^' + pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '\u0000')
      .replace(/\*/g, '[^/]*')
      .replace(/\u0000/g, '.*')
      .replace(/\?/g, '[^/]') + '$'
  );
  return re.test(path.replace(/\\/g, '/'));
}
