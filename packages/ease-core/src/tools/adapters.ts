export interface FsAdapter {
  listDir(path: string, depth: number): Promise<string>;
  readFile(path: string, offset?: number, limit?: number): Promise<string>;
  findFiles(pattern: string): Promise<string>;
  grep(query: string, includePattern?: string, caseSensitive?: boolean): Promise<string>;
  writeFile(path: string, content: string): Promise<string>;
  deleteFile(path: string): Promise<string>;
  writeArtifact(conversationId: string, name: string, content: string): Promise<void>;
  readArtifact(conversationId: string, name: string): Promise<string | null>;
}

export interface GitAdapter {
  status(): Promise<string>;
  diff(staged: boolean, path?: string): Promise<string>;
  log(limit: number): Promise<string>;
}

export interface TerminalAdapter {
  run(command: string, cwd: string | undefined, timeoutMs: number, background: boolean): Promise<string>;
  readOutput(commandId: string): Promise<string>;
}

export interface DiagnosticsAdapter {
  get(path: string | undefined): Promise<string>;
}

export interface HostBridge {
  requestApproval(req: { tool: string; args: Record<string, unknown> }): Promise<boolean>;
  askUser(question: string): Promise<string>;
  notify(message: string): Promise<string>;
  saveKnowledge(key: string, value: string): Promise<string>;
  loadSkill(name: string): Promise<string>;
  browserTool(name: string, args: Record<string, unknown>): Promise<string>;
  mcpTool(name: string, args: Record<string, unknown>): Promise<string>;
}

export interface SemanticIndex {
  search(query: string, topK: number): Promise<string>;
  ensureReady(): Promise<void>;
}
