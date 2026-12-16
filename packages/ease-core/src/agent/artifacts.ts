export type TaskState = 'todo' | 'inprogress' | 'done' | 'failed';

export interface TaskItem { indent: number; text: string; state: TaskState; children: TaskItem[] }

export interface PlanChange { file: string; type: 'NEW' | 'MODIFY' | 'DELETE'; description: string }
export interface PlanModel { goal: string; changes: PlanChange[]; openQuestions: string[]; verification: string[] }

const STATE_MARK: Record<TaskState, string> = { todo: '[ ]', inprogress: '[/]', done: '[x]', failed: '[!]' };
const MARK_STATE: Record<string, TaskState> = { '[ ]': 'todo', '[/]': 'inprogress', '[x]': 'done', '[!]': 'failed' };

/** Parses task.md checkbox items (states preserved). */
export function parseTaskList(markdown: string): TaskItem[] {
  const roots: TaskItem[] = [];
  const stack: Array<{ item: TaskItem; indent: number }> = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = /^(\s*)-\s+(\[[ /x!]\])\s+(.*)$/.exec(line);
    if (!m) continue;
    const indent = Math.floor((m[1] ?? '').replace(/\t/g, '  ').length / 2);
    const state = MARK_STATE[m[2] ?? ''] ?? 'todo';
    const item: TaskItem = { indent, text: m[3] ?? '', state, children: [] };
    while (stack.length && stack[stack.length - 1]!.indent >= indent) stack.pop();
    const parent = stack[stack.length - 1]?.item;
    if (parent) parent.children.push(item); else roots.push(item);
    stack.push({ item, indent });
  }
  return roots;
}

/** Serializes TaskItems back to canonical markdown. Inverse of parseTaskList. */
export function serializeTaskList(items: TaskItem[]): string {
  const lines = ['# Task List'];
  const walk = (list: TaskItem[], depth: number): void => {
    for (const it of list) {
      lines.push(`${'  '.repeat(depth)}- ${STATE_MARK[it.state]} ${it.text}`);
      walk(it.children, depth + 1);
    }
  };
  walk(items, 0);
  return lines.join('\n');
}

/** Flattens tasks for live-ticking updates by predicate. */
export function updateTaskState(markdown: string, match: (text: string) => boolean, state: TaskState): string {
  const roots = parseTaskList(markdown);
  const walk = (items: TaskItem[]): boolean => {
    for (const it of items) {
      if (match(it.text)) { it.state = state; return true; }
      if (walk(it.children)) return true;
    }
    return false;
  };
  walk(roots);
  return serializeTaskList(roots);
}

/** Parses implementation_plan.md into its semantic model. */
export function parsePlan(markdown: string): PlanModel {
  const goalRaw = /##\s*Goal\s*\n+([\s\S]*?)(?=\n\*\*Proposed Changes\*\*|\n##\s|\n\||$)/i.exec(markdown)?.[1] ?? '';
  const goal = goalRaw.trim();
  const changes: PlanChange[] = [];
  const table = /\|\s*([^\n|]+)\|\s*\[(NEW|MODIFY|DELETE)\]\s*\|\s*([^\n|]+)\|/g;
  let m: RegExpExecArray | null;
  while ((m = table.exec(markdown)) !== null) {
    changes.push({ file: (m[1] ?? '').trim(), type: (m[2] ?? 'MODIFY') as PlanChange['type'], description: (m[3] ?? '').trim() });  }
  const openQuestions = section(markdown, 'Open Questions');
  const verification = section(markdown, 'Verification Plan');
  return { goal, changes, openQuestions, verification };
}

function section(markdown: string, heading: string): string[] {
  const re = new RegExp(`(?:##\\s*${heading}\\s*|\\*\\*${heading}\\*\\*\\s*)\\n+([\\s\\S]*?)(?=\\n##\\s|\\n\\*\\*[^*]+\\*\\*|$)`, 'i');
  const body = re.exec(markdown)?.[1] ?? '';
  return body.split(/\r?\n/).map((l) => l.replace(/^[-*]\s+/, '').trim()).filter(Boolean);
}

export function serializePlan(model: PlanModel): string {
  const lines = ['# Implementation Plan', '', '## Goal', model.goal || '(none)', '', '**Proposed Changes**'];
  lines.push('| File | Type | Description |', '|------|------|-------------|');
  for (const c of model.changes) lines.push(`| ${c.file} | [${c.type}] | ${c.description} |`);
  lines.push('', '**Open Questions**');
  for (const q of model.openQuestions) lines.push(`- ${q}`);
  if (!model.openQuestions.length) lines.push('- none');
  lines.push('', '**Verification Plan**');
  for (const v of model.verification) lines.push(`- ${v}`);
  if (!model.verification.length) lines.push('- run available tests');
  return lines.join('\n');
}

/** Renders walkthrough.md from structured inputs. */
export function renderWalkthrough(input: { changedFiles: Array<{ path: string; summary: string }>; verification: string[]; screenshots?: string[]; recordingPath?: string }): string {
  const lines = ['# Walkthrough', '', '**What Changed**'];
  for (const f of input.changedFiles) lines.push(`- [${f.path}](${f.path}) — ${f.summary}`);
  lines.push('', '**How Verified**');
  for (const v of input.verification) lines.push(`- ${v}`);
  if (input.screenshots?.length) {
    lines.push('', '**Screenshots**');
    for (const s of input.screenshots) lines.push(`![${s}](${s})`);
  }
  if (input.recordingPath) lines.push('', `Recording: [${input.recordingPath}](${input.recordingPath})`);
  return lines.join('\n');
}

/** Re-anchors a comment to the revised artifact when its text still occurs. */
export interface AnchorInput { anchorText: string }
export function reAnchor(anchorText: string, revisedArtifact: string): { start: number; end: number } | null {
  const idx = revisedArtifact.indexOf(anchorText);
  if (idx < 0) return null;
  return { start: idx, end: idx + anchorText.length };
}

/** Counts plan riskiness to drive the Agent-Decides policy. */
export function planRequiresReview(model: PlanModel, fileThreshold = 10): boolean {
  const risky = JSON.stringify(model).includes('[RISKY]') || JSON.stringify(model).includes('[AMBIGUOUS]');
  return risky || model.changes.length > fileThreshold;
}
