# EASE — Architecture

## System diagram

```
┌───────────────────────────────────────────────────────────────────┐
│                       EASE Process (Electron)                      │
│                 Code-OSS 1.150.0, patched for EASE branding        │
│  ┌────────────────┬─────────────────┬────────────────────────────┐ │
│  │  ease-agent    │   ease-theme     │       ease-setup            │ │
│  │  (extension)   │  (extension)     │      (extension)            │ │
│  │                │                 │                             │ │
│  │  Agent Panel   │  EASE Dark      │  Setup Wizard               │ │
│  │  Webview       │  EASE Light     │  Settings (10 tabs)         │ │
│  │  Autocomplete  │  Fonts          │  Model Manager              │ │
│  │  Inline AI     │                 │                             │ │
│  │  Status bar    │                 │                             │ │
│  └───────┬────────┴─────────────────┴────────────────────────────┘ │
│          │  JSON-RPC 2.0 / stdio (child_process.fork)              │
└──────────┼────────────────────────────────────────────────────────┘
           │
┌──────────▼────────────────────────────────────────────────────────┐
│                Agent Host Process (packages/ease-core)             │
│                                                                    │
│  HostServer (JsonRpcServer)                                        │
│      │                                                             │
│      ├── AgentLoop / PlanningLoop                                  │
│      │       ├── ContextManager   (token budgeting, compaction)    │
│      │       ├── Toolset          (18 workspace tools)             │
│      │       └── BrowserSession   (Playwright; opt-in)             │
│      │                                                             │
│      ├── PermissionEngine                                          │
│      ├── AgentScheduler           (concurrency, FIFO queue)        │
│      ├── ConversationStore        (SQLite / JSON fallback)         │
│      ├── WorkspaceIndex           (tree-sitter + embeddings)       │
│      ├── RuleLoader               (workspace + global rules)       │
│      ├── WorkflowRunner                                            │
│      ├── SkillLoader                                               │
│      ├── KnowledgeStore                                            │
│      └── MCPClient                (stdio + HTTP SSE)               │
│                                                                    │
│      ProviderLayer                                                  │
│          ├── OllamaProvider       (/api/chat, /api/pull, etc.)     │
│          ├── OpenAICompatProvider (/v1/chat/completions)           │
│          └── ModelRegistry        (merged, annotated catalog)      │
└───────────────────────────────────────────────────────────────────┘

Webviews (React 18 + Vite + TypeScript)
  agent-panel/   manager/   setup-wizard/   settings/
  All built on @ease/ui shared design system
```

## Component responsibilities

| Component | Location | Responsibility |
|---|---|---|
| Code-OSS shell | vscode/ | Electron workbench, editor area, extensions host, terminal |
| ease-agent | extensions/ease-agent/ | Agent Panel webview, autocomplete, inline AI, status bar, host supervisor |
| ease-theme | extensions/ease-theme/ | EASE Dark/Light themes + bundled fonts |
| ease-setup | extensions/ease-setup/ | Setup Wizard, Settings pages |
| @ease/ui | webviews/packages/ui/ | 20 shared React components |
| HostServer | packages/ease-core/src/host/ | JSON-RPC server, subsystem wiring |
| AgentLoop | packages/ease-core/src/agent/ | LLM streaming, tool execution, turn management |
| PlanningLoop | packages/ease-core/src/agent/ | Planning-mode: plan → review → execute → verify → walkthrough |
| ContextManager | packages/ease-core/src/context/ | Token counting, 75% auto-compaction, tool-output truncation |
| Toolset | packages/ease-core/src/tools/ | 18 workspace tools + browser tools |
| PermissionEngine | packages/ease-core/src/permissions/ | Workspace boundary, deny-list, terminal policy, MCP per-tool |
| ConversationStore | packages/ease-core/src/store/ | SQLite persistence, checkpoints, revert |
| AgentScheduler | packages/ease-core/src/scheduler/ | Max-concurrency FIFO queue, pause/resume |
| WorkspaceIndex | packages/ease-core/src/index/ | tree-sitter symbols, nomic-embed-text chunks, hybrid search |
| OllamaProvider | packages/ease-core/src/providers/ | /api/chat (streaming+tools), /api/pull, /api/show, /api/ps |

## IPC protocol

JSON-RPC 2.0 over stdio (newline-delimited frames). One host process per workspace.

**Client → Host (requests):**
`agent.start`, `agent.stop`, `agent.resume`, `agent.revert`, `agent.autocomplete`, `conversation.list`, `conversation.get`, `artifact.get`, `approval.respond`

**Host → Client (server-push notifications):**
`agent.chunk`, `agent.step`, `agent.artifact`, `agent.approval`, `agent.done`, `agent.error`, `recovery.available`

**Crash recovery:** The extension supervisor auto-restarts the host process. On restart, the host reads SQLite for the most recently completed step and emits `recovery.available`; the user can click Resume to continue.

## Patch strategy

Every change to `vscode/` is captured as a `.patch` file under `patches/`. The script `scripts/apply-patches.mjs --verify` applies the series twice to a fresh clone and asserts identical output (Property 1 — patch replay idempotence). To upgrade to a future VS Code release, apply the patches to the new tag's tree and resolve any conflicts.

## VS Code upgrade path

1. `git clone https://github.com/microsoft/vscode --branch <new-tag> --depth 1 vscode-next/`
2. `node scripts/apply-patches.mjs` against the new tree; resolve conflicts.
3. Re-run `node scripts/rebrand-product.mjs` to generate the updated `product.json`.
4. Run the VS Code build; verify EASE branding and zero Microsoft endpoint references.
5. If `pnpm install` or `gulp` fail, consult the updated `vscode/wiki/How-to-Contribute.md` for changed prerequisites.

## Documented deviations from the spec

| Deviation | Decision | Reason |
|---|---|---|
| Manager window uses a webview tab, not a VS Code auxiliary window | The auxiliary-window API in Code-OSS 1.150.0 is not exposed in the extension API; a maximized WebviewPanel in a custom editor group is used as the fallback described in the spec | Extension API limitation |
| Shiki syntax highlighting deferred to production | The MarkdownRenderer uses a minimal regex-based fallback; full Shiki integration ships as a post-MVP polish item | Bundle size and async loading complexity |
| Browser subagent requires optional `playwright` install | Playwright is not bundled due to binary size; it must be installed separately; the BrowserSession degrades gracefully | Installer size |
| Font files must be downloaded separately | Inter and JetBrains Mono OFL font files are not bundled in the repository due to binary size; `assets/fonts/.gitkeep` marks the expected location; SETUP.md documents the download | Repository size |
