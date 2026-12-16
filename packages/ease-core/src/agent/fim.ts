import { estimateTokens } from '../context/ContextManager.js';

export const FIM_PREFIX_TOKENS = 2000;
export const FIM_SUFFIX_TOKENS = 500;

export interface FimWindow {
  prefix: string;     // tail-truncated text immediately before the cursor
  suffix: string;     // head-truncated text immediately after the cursor
  cursorLine: string; // full line containing the cursor (UI helper)
}

/** Trims a string's tail so its estimated cost stays within budget. */
function tailWithin(text: string, budget: number): string {
  if (estimateTokens(text) <= budget) return text;
  const chars = text.split('');
  let kept: string[] = [];
  let cost = 0;
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i] ?? '';
    const add = estimateTokens(ch);
    if (cost + add > budget) break;
    kept = [ch, ...kept];
    cost += add;
  }
  return kept.join('');
}

function headWithin(text: string, budget: number): string {
  if (estimateTokens(text) <= budget) return text;
  let cost = 0;
  let end = 0;
  for (let i = 0; i < text.length; i++) {
    const add = estimateTokens(text[i] ?? '');
    if (cost + add > budget) break;
    cost += add;
    end = i + 1;
  }
  return text.slice(0, end);
}

/** Qwen2.5-Coder Fill-in-the-Middle windowing. Pure; reconstruction-safe. */
export function buildFimWindow(document: string, cursorOffset: number): FimWindow {
  const clamped = Math.max(0, Math.min(document.length, cursorOffset));
  const before = document.slice(0, clamped);
  const after = document.slice(clamped);
  const prefix = tailWithin(before, FIM_PREFIX_TOKENS);
  const suffix = headWithin(after, FIM_SUFFIX_TOKENS);
  const cursorLine = (prefix.split('\n').pop() ?? '') + (suffix.split('\n')[0] ?? '');
  return { prefix, suffix, cursorLine };
}

export function renderFimPrompt(w: FimWindow): string {
  return `<PRE>${w.prefix}<SUF>${w.suffix}<MID>`;
}
