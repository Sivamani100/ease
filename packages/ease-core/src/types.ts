export type Role = 'system' | 'user' | 'assistant' | 'tool';

export interface ChatMessage {
  role: Role;
  content: string;
  images?: string[] | undefined;
  toolCallId?: string;
  toolCalls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type FinishReason = 'stop' | 'tool_calls' | 'length' | 'error';

export interface ChatChunk {
  delta?: string;
  toolCall?: ToolCall;
  finishReason?: FinishReason;
  error?: string;
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  tools?: ToolSpec[] | undefined;
  numCtx: number;
  keepAlive?: string;
  temperature?: number;
}

export interface PullProgress {
  status: string;
  totalBytes?: number | undefined;
  receivedBytes?: number | undefined;
  done: boolean;
}

export interface ModelDetails {
  contextLength: number;
  capabilities: string[];
  parameterSize: string;
  quantization?: string | undefined;
}

export interface RunningModel {
  name: string;
  expiresAt?: string | undefined;
  sizeVram?: number | undefined;
}

export type Badge = 'tools' | 'vision' | 'thinking' | 'limited';

export type ModelRole = 'agent' | 'autocomplete' | 'embeddings' | 'vision';

export interface ModelEntry {
  id: string;
  name: string;
  provider: string;
  contextLength: number;
  estimatedVramGb: number;
  badges: Badge[];
  role: ModelRole;
}

export interface EmbedRequest {
  model: string;
  input: string[];
}

export interface Provider {
  readonly id: string;
  listModels(): Promise<ModelEntry[]>;
  chat(req: ChatRequest): AsyncIterable<ChatChunk>;
  embed(req: EmbedRequest): Promise<number[][]>;
  pull(model: string): AsyncIterable<PullProgress>;
  showModel(model: string): Promise<ModelDetails>;
  listRunning(): Promise<RunningModel[]>;
  health(): Promise<'connected' | 'disconnected'>;
}

export type PermissionDecision = 'allow' | 'deny' | 'require_approval';

export interface PermissionContext {
  workspaceRoot: string;
  allowOutsideWorkspace: boolean;
  terminalPolicy: 'request' | 'auto' | 'turbo';
  mcpPermissions: Record<string, PermissionDecision>;
  grants: Record<string, 'once' | 'conversation' | 'always'>;
}

export type StepType = 'thinking' | 'search' | 'read' | 'edit' | 'command' | 'browser';

export interface StepRecord {
  id: string;
  messageId: string;
  type: StepType;
  summary: string;
  detail?: string | undefined;
  status: 'running' | 'done' | 'failed';
  durationMs?: number | undefined;
}

export interface ConversationRecord {
  id: string;
  workspace: string;
  title: string;
  mode: 'planning' | 'fast';
  model: string;
  status: 'idle' | 'running' | 'waiting' | 'queued' | 'done' | 'failed';
  createdAt: number;
  updatedAt: number;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  createdAt: number;
}

export interface ArtifactRecord {
  id: string;
  conversationId: string;
  name: string;
  path: string;
  version: number;
  updatedAt: number;
}

export interface ArtifactCommentRecord {
  id: string;
  artifactId: string;
  anchorText: string;
  anchorStart: number;
  anchorEnd: number;
  comment: string;
  status: 'pending' | 'resolved';
  createdAt: number;
}

export interface CheckpointRow {
  id: string;
  messageId: string;
  filePath: string;
  originalContent: string;
  createdAt: number;
}

export interface ApprovalRow {
  id: string;
  tool: string;
  argsJson: string;
  grant: 'once' | 'conversation' | 'always';
  conversationId: string;
  createdAt: number;
}

export interface KnowledgeRow {
  id: string;
  key: string;
  value: string;
  embedding?: number[] | undefined;
  createdAt: number;
}
