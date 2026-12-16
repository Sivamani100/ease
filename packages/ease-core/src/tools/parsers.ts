import JSON5 from 'json5';

export interface ParsedToolCall { name: string; arguments: Record<string, unknown> }

export class ToolCallParseError extends Error {
  constructor(message: string, readonly raw: string) { super(message); this.name = 'ToolCallParseError'; }
}

// Markers assembled by concatenation so source stays free of the raw tag literal.
export const TOOL_CALL_OPEN = '<' + 'tool_call>';
export const TOOL_CALL_CLOSE = '</' + 'tool_call>';

/**
 * Parses the text tool-call protocol emitted by models without native tool
 * support. Tolerates code fences, stray prose, and trailing commas.
 * Total: never throws for arbitrary input.
 */
export function parseToolCallText(text: string): ParsedToolCall[] {
  const results: ParsedToolCall[] = [];
  const re = new RegExp(
    TOOL_CALL_OPEN.replace(/[<>/]/g, (c) => '\\' + c) +
    '([\\s\\S]*?)' +
    TOOL_CALL_CLOSE.replace(/[<>/]/g, (c) => '\\' + c),
    'g'
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const parsed = parseSingleCall(m[1] ?? '');
    if (parsed) results.push(parsed);
  }
  if (results.length === 0 && text.trim().startsWith('{')) {
    const parsed = parseSingleCall(text);
    if (parsed) results.push(parsed);
  }
  return results;
}

function parseSingleCall(raw: string): ParsedToolCall | null {
  const stripped = stripFences(raw).trim();
  if (!stripped.startsWith('{')) return null;
  try {
    const obj = JSON5.parse(stripped) as Record<string, unknown>;
    const name = typeof obj['name'] === 'string' ? obj['name'] : undefined;
    const argsRaw = obj['arguments'] ?? obj['args'] ?? obj['parameters'];
    const args = argsRaw && typeof argsRaw === 'object' && !Array.isArray(argsRaw)
      ? (argsRaw as Record<string, unknown>)
      : {};
    if (!name) return null;
    return { name, arguments: args };
  } catch {
    return null;
  }
}

function stripFences(s: string): string {
  return s.replace(/```[a-zA-Z0-9_-]*\n?/g, '').replace(/```/g, '');
}

/** Serializes tool specs into the fallback prompt block. Pure. */
export function renderToolSchemaBlock(tools: Array<{ name: string; description: string; parameters: Record<string, unknown> }>): string {
  const lines = ['', 'Available tools (emit exactly one per step):'];
  for (const t of tools) {
    lines.push(`${TOOL_CALL_OPEN}{"name":"${t.name}","arguments":<args-object>}${TOOL_CALL_CLOSE} — ${t.description}`);
    lines.push(`  args schema: ${JSON.stringify(t.parameters)}`);
  }
  return lines.join('\n');
}

/** Builds the exact tool-call text for a parsed call (round-trip helper). */
export function encodeToolCall(call: ParsedToolCall): string {
  return TOOL_CALL_OPEN + JSON.stringify({ name: call.name, arguments: call.arguments }) + TOOL_CALL_CLOSE;
}
