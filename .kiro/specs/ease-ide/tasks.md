# Implementation Plan: EASE IDE

## Overview

Sequential fourteen-phase build of EASE: rebrand Code-OSS 1.150.0, layer the local-model agent stack, ship both surfaces and the inline/browser capabilities, then brand, package, and document. Phase-to-requirement mapping: Phase 0 → Requirement 1; Phase 1 → Requirement 2; Phase 2 → Requirement 3; Phase 3 → Requirement 4; Phase 4 → Requirement 5; Phase 5 → Requirement 6; Phase 6 → Requirement 7; Phase 7 → Requirement 8; Phase 8 → Requirement 9; Phase 9 → Requirement 10; Phase 10 → Requirement 11; Phase 11 → Requirement 12; Phase 12 → Requirement 13; Phase 13 → Requirement 14. Each phase cites its requirement inline as _Requirements: N_ where N is the mapped requirement number. Property tests P1–P12 from the design map one-to-one onto the property-test tasks listed in Phases 1–10.

## Tasks

Phases run strictly in order; each depends on the previous.

## Phase 0 — Environment Recon, Repo Skeleton, Planning Docs

_Requirements: 1_

- [x] 1.1 Run machine audit: OS version, RAM, GPU name + VRAM, free disk, and installed versions of Git, Node, pnpm, Python, VS Build Tools, Inno Setup, Ollama. Record exact versions in STATUS.md.
- [x] 1.2 Create the full repository directory tree: vscode/, patches/, packages/ease-core/, extensions/ease-agent|ease-theme|ease-setup/, webviews/packages/@ease/ui|agent-panel|manager|setup-wizard|settings/, assets/brand/, assets/fonts/, installer/, scripts/, tests/unit|integration|e2e/, docs/. Add .gitkeep to empty dirs.
- [x] 1.3 Write HUMAN_TODO.md listing every missing prerequisite with exact install commands, including: `winget install --id Microsoft.VisualStudio.BuildTools -e --source winget --override "--add Microsoft.VisualStudio.Component.Windows11SDK.26100 --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre --add Microsoft.VisualStudio.Component.VC.ATL.Spectre --add Microsoft.VisualStudio.Component.VC.ATLMFC.Spectre"`, plus Git.Git, Python.Python.3.11, JRSoftware.InnoSetup, Ollama.Ollama, nvm-windows + node from .nvmrc, `npm install -g pnpm`.
- [x] 1.4 Write docs/UI_SPEC.md describing every layout region, spacing grid, typography scale, and interaction model from design sections 4 and 7.
- [x] 1.5 Write PLAN.md (14-phase checklist with status column and dates), STATUS.md (every acceptance criterion from requirements.md, all marked NOT DONE), CHANGELOG.md skeleton.
- [x] 1.6 Initialize git repo and make the initial commit containing the skeleton and all planning docs.

_Acceptance: PLAN.md, STATUS.md, HUMAN_TODO.md, docs/UI_SPEC.md exist and are non-empty; `git log` shows one commit; STATUS.md lists all 14 phases._

## Phase 1 — Fork, De-brand, Build Pipeline

_Requirements: 2_

- [ ] 2.1 Clone microsoft/vscode at tag 1.150.0 (`--branch 1.150.0 --depth 1`) into vscode/. Record the .nvmrc Node version into HUMAN_TODO.md if that Node is not installed.
- [ ] 2.2 Apply product.json overrides: nameShort/nameLong "EASE", applicationName "ease", dataFolderName ".ease", urlProtocol "ease", win32MutexName "ease", fresh win32AppId/win32x64AppId/win32UserAppId/win32x64UserAppId GUIDs, extensionsGallery → Open VSX (serviceUrl/itemUrl/resourceUrlTemplate), enableTelemetry false. Remove telemetryEndpoint, updateUrl, crashReporter, msftInternalDomains.
- [ ] 2.3 Replace placeholder icons in vscode/resources/win32/ with EASE placeholders (simple E glyph on accent tile). Replace welcome-page branding assets.
- [ ] 2.4 Capture every core change as patches/<name>.patch via git diff; write scripts/apply-patches.mjs to replay them on a fresh clone.
- [ ] 2.5 Install dependencies: pnpm install inside vscode/ (requires correct Node version and VS Build Tools with Spectre libs).
- [ ] 2.6 Run the Windows x64 build (follow repo build docs; gulp win32 tasks). Wait for completion; do not abandon slow builds.
- [ ] 2.7 Launch the dev build via scripts/code.bat equivalent. Verify window title, About dialog, and taskbar name all say EASE.
- [ ] 2.8 Verify zero Microsoft endpoints: grep built output for dc.services.visualstudio.com, marketplace.visualstudio.com, vscode.cdn.azure.com, update.code.visualstudio.com — must be zero matches. Confirm extensions install from Open VSX.

- [ ] 2.9 Add fast-check property test Property 1 (patch replay idempotence, >=100 iterations) and wire it into the Phase 1 test run. _Requirements: 2_

_Acceptance: build exits 0; launched app shows EASE branding; endpoint grep returns nothing; patches/ contains at least one .patch._

## Phase 2 — Design System and Shell

_Requirements: 3_

- [ ] 3.1 Create extensions/ease-theme/ with contributes.themes for EASE Dark and EASE Light, pointing at EASE-dark.json and EASE-light.json.
- [ ] 3.2 Write EASE-dark.json mapping every design token (bg-0..bg-3, border, border-strong, text-1..3, accent, success, warning, danger, info) to workbench color keys (editor.background=#11141A, sideBar.background=#171B22, panel.background=#171B22, statusBar.background=#0B0D10, etc.) plus full TextMate token scopes.
- [ ] 3.3 Write EASE-light.json with the light token set (#F6F7F9/#FFFFFF/#F0F2F5/#E8EBF0/#DDE1E8/#14171C/#4F6FFF/#16A34A/#D97706/#DC2626).
- [ ] 3.4 Bundle Inter and JetBrains Mono (OFL) under assets/fonts/; register via contributes.fonts in ease-theme; emit a theme.css exporting --ease-* custom properties for webviews.
- [ ] 3.5 Apply default settings patch: Agent Panel on the right at 400px open at startup, EASE Dark default theme, JetBrains Mono default editor font.
- [ ] 3.6 Scaffold webviews/packages/@ease/ui/ (Vite + React 18 + TS strict). Implement all 20 components: Button, Input, Textarea, Chip, Pill, Dropdown, ContextMenu, Tooltip, Card, Timeline, TimelineItem, Skeleton, Toast, ToastStack, MarkdownRenderer (Shiki + copy/insert/apply), InlineDiffCard, CommentThread, Modal, ProgressBar, ContextMeter. Each with CSS Modules on --ease-* vars, keyboard accessible, ARIA labeled.
- [ ] 3.7 Write Vitest snapshot tests for every component in both themes; run and pass.
- [ ] 3.8 Register status bar items in ease-agent: model pill (name + green/grey/red dot, click → model picker) and agent status item (idle/working/waiting for review).
- [ ] 3.9 Capture Editor-view screenshots in both themes into docs/screens/; note deviations vs docs/UI_SPEC.md.

_Acceptance: both themes selectable; default layout has right panel; all 20 components pass snapshots; status items visible; screenshots saved._

## Phase 3 — Model Layer and Setup Wizard

_Requirements: 4_

- [ ] 4.1 Implement packages/ease-core/src/providers/OllamaProvider.ts: listModels (GET /api/tags), chat (POST /api/chat streaming + tools), pull (POST /api/pull streaming), showModel (POST /api/show), listRunning (GET /api/ps), health polling with connected/disconnected events. Always set options.num_ctx and keep_alive.
- [ ] 4.2 Implement OpenAICompatProvider.ts: POST /v1/chat/completions with stream:true for LM Studio/llama.cpp endpoints; same capability detection.
- [ ] 4.3 Implement ModelRegistry.ts merging all providers; annotate entries with contextLength, estimatedVramGB, badges (tools/vision/thinking/limited), role.
- [ ] 4.4 Implement hardware/HardwareDetector.ts using Get-CimInstance (RAM, GPU), nvidia-smi (VRAM), Get-PSDrive (disk); map to the five tiers and recommended model sets from design section 10.2.
- [ ] 4.5 Build webviews/packages/setup-wizard/ with 7 steps: Welcome, Hardware Check, Runtime Detection (Ollama ping; offer winget install or alternate endpoint), Choose Models (tier-based pre-ticked list with sizes/roles), Download (per-model progress bars, pause/resume/cancel, disk-space guard), Test (chat ping, tool-call probe, tok/s measurement, pass/fail checklist), Personalize (theme, import from VS Code/VSCodium, default review + terminal policies).
- [ ] 4.6 Persist wizard state in ~/.ease/ease.db so the wizard is resumable and re-openable from Settings → Models.
- [ ] 4.7 Write unit tests: OllamaProvider against a mock HTTP server (all endpoints + streaming + error paths); HardwareDetector for all five tiers with mocked PowerShell output; ModelRegistry merge logic. Write one integration test with real Ollama running qwen2.5-coder:1.5b.

- [ ] 4.8 Add fast-check property test Property 2 (hardware tier monotonicity, >=100 iterations). _Requirements: 4_

_Acceptance: with Ollama up, wizard downloads qwen2.5-coder:1.5b, chat + tool tests pass, tok/s shown; with Ollama down, styled offline state appears and recovers when it starts; all unit tests pass._

## Phase 4 — Agent Core Engine

_Requirements: 5_

- [ ] 5.1 Implement ipc/JsonRpcServer.ts: JSON-RPC 2.0 over stdio with request/response and server-push notifications; define message contracts (agent.start/stop/resume/revert, conversation.list/get, artifact.get, approval.respond; notifications agent.chunk/step/artifact/approval/done/error).
- [ ] 5.2 Implement agent/AgentLoop.ts: build messages → stream provider → emit chunks → on tool_call validate schema → permission check → optional approval pause → execute → stream result → store step → loop; handle finish and error paths with typed errors.
- [ ] 5.3 Implement agent/PlanningLoop.ts: research (read/search tools only) → update_artifact task.md → update_artifact implementation_plan.md → review gate per policy → execute with live checkbox ticking → verify via run_command → walkthrough.md.
- [ ] 5.4 Implement context/ContextManager.ts: cl100k-compatible token counting, 75% auto-compaction with summary sub-prompt, tool-output truncation (head 50 + tail 50 + [truncated N lines]), byte-stable system prompt/tool schema per session.
- [ ] 5.5 Implement all 18 workspace tools in src/tools/ per the design catalog (list_dir, read_file, find_files, grep_search, semantic_search stub, write_file, replace_in_file with exact → fuzzy whitespace → descriptive error fallback, delete_file, run_command with streaming + timeout kill + background support, read_terminal, get_diagnostics, git_status, git_diff, git_log, ask_user, update_artifact, notify_user, save_knowledge). Each with JSON schema, permission class, timeout.
- [ ] 5.6 Implement permissions/PermissionEngine.ts: workspace boundary check, terminal deny-list patterns (recursive delete outside workspace, format/diskpart, registry edits, git push --force, curl|sh pipes, credential reads), terminal policy (request/auto/turbo), MCP per-tool checks; approval grant persistence (once/always_conversation/always).
- [ ] 5.7 Implement store/ConversationStore.ts on better-sqlite3 at ~/.ease/ease.db with tables conversations, messages, steps, artifacts, artifact_comments, checkpoints, knowledge, approvals; checkpoint snapshot before first edit of each turn; revert(messageId); export conversation as Markdown.
- [ ] 5.8 Implement the tool-call text fallback: schema-as-XML injection, parse ⚡-style `<tool_call>` blocks tolerating fences and trailing commas (JSON5), schema validation, corrective retry ≤2, model flagged "limited".
- [ ] 5.9 Write prompts/system.md and prompts/system-compact.md (~40% shorter) per design section 16.
- [ ] 5.10 Implement the extension-side supervisor: fork the host, auto-restart on crash, surface recovery.available with a Resume action resuming from the last completed step.
- [ ] 5.11 Tests: unit per tool (mocked fs/terminal/git), permission engine rule matrix, context manager truncation/compaction, fallback parser against 10+ malformed inputs; integration: three scripted tasks (create hello.ts, fix a failing test, rename a function) against qwen2.5-coder:1.5b in a sample repo, runnable headlessly as `ease-agent run "<task>"`.

- [ ] 5.12 Add fast-check property tests Properties 3-6 (edit-matcher round-trip, tool-call parser totality, truncation invariant, permission determinism and deny-list closure; >=100 iterations each). _Requirements: 5_

_Acceptance: all three integration tasks complete; all unit tests pass; crash-restart resume works in a unit-tested harness._

## Phase 5 — Agent Panel UI

_Requirements: 6_

- [ ] 6.1 Register the secondary-sidebar Agent Panel view in ease-agent (contributes.views, webview with retainContextWhenHidden:true) and the bidirectional bridge webview ↔ extension ↔ agent host.
- [ ] 6.2 Build webviews/packages/agent-panel/: header (auto title from first message, + new conversation, searchable history dropdown grouped Today/Yesterday/Older with virtual list, overflow menu: rename/delete/export Markdown/open in Manager).
- [ ] 6.3 Implement the virtualized message stream: user cards (right-aligned, context chips above text: file path:line, folder, selection, terminal, problems, image thumbnails) and agent messages (full width, MarkdownRenderer, token streaming with soft cursor).
- [ ] 6.4 Implement the steps timeline: collapsible "Worked for Xs ▸" group; steps for Thinking (collapsed, duration), Searched codebase, Read file, Edited file, Ran command, Browsed page; Lucide icons; spinner/tick/cross states; expandable details.
- [ ] 6.5 Implement InlineDiffCard wiring: Accept applies the edit to disk, Reject discards, Open diff launches the VS Code diff editor.
- [ ] 6.6 Implement the approval card: command, working dir, Run/Skip/Always allow; respond via approval.respond.
- [ ] 6.7 Implement the input box: auto-growing textarea (Enter send, Shift+Enter newline), @ mention picker (file/folder/selection/terminal/problems/git-diff/docs/conversation), / picker (workflows + /plan /fast /clear /compact /model), + menu (attach file/image/MCP resource, drag-drop + paste images), mode pill (Planning/Fast), model pill → picker modal with badges and sizes, context meter with tooltip and Compact action, Send ↔ Stop toggle, Esc cancels within 500ms.
- [ ] 6.8 Implement the empty state: EASE logo, three workspace-adaptive starter prompts (ease.suggestStarterPrompts), shortcut hints.
- [ ] 6.9 Register commands: ease.newConversation, ease.openHistory, ease.addToChat (Ctrl+L), ease.inlineCommand (Ctrl+I), ease.toggleManager (Ctrl+E).
- [ ] 6.10 Implement hover-revealed "Revert to here" on each user message, wired to conversation checkpoint revert.
- [ ] 6.11 Write Playwright-for-Electron e2e specs: streamed response visible; approval → Run executes; edit card → Accept updates file; revert restores pre-turn content; history lists prior conversations.

_Acceptance: all five e2e specs pass._

## Phase 6 — Artifacts and Review System

_Requirements: 7_

- [ ] 7.1 Wire PlanningLoop artifact creation and the artifact_ready notification carrying task.md + implementation_plan.md cards into the stream.
- [ ] 7.2 Enforce the artifact formats exactly (checkbox states [ ]/[/]/[x]/[!]; plan table with [NEW]/[MODIFY]/[DELETE]; walkthrough with file links, verification evidence, embedded screenshots, recording links).
- [ ] 7.3 Implement live ticking: each subtask completion triggers update_artifact(task.md) and the artifact card re-renders with animated state transitions.
- [ ] 7.4 Implement artifact cards: icon by type, title, last-updated time, Open button.
- [ ] 7.5 Implement the review pane as a custom TextDocumentContentProvider tab: rendered Markdown, Raw toggle, auto-incrementing version indicator; also openable in Manager's right column.
- [ ] 7.6 Implement text-anchored comments: selection → floating Comment button → comment stored with anchor range → thread sidebar with pending comments → Submit sends all to the agent → agent revises artifact and resolves each comment → Approve/Proceed and Reject (with optional note) controls.
- [ ] 7.7 Implement the three review policies with the Agent-Decides heuristics ([RISKY]/[AMBIGUOUS] tags or >10 files).
- [ ] 7.8 Write e2e specs: planning run produces both artifacts as cards; review pane renders; comment → submit → revision resolves it; approve → live ticking → walkthrough.md created.

- [ ] 7.9 Add fast-check property tests Properties 7-8 (artifact parse/serialize round-trip, comment re-anchoring; >=100 iterations each). _Requirements: 7_

_Acceptance: all four artifact e2e specs pass._

## Phase 7 — Agent Manager Window

_Requirements: 8_

- [ ] 8.1 Implement ease.toggleManager: auxiliary window path first (custom editor/webview in an auxiliary window, maximized, own title styling); if auxiliary windows prove unusable in this fork, fall back to a maximized WebviewPanel with custom chrome; document the final decision in ARCHITECTURE.md.
- [ ] 8.2 Build webviews/packages/manager/ three-column layout: left (Inbox, Start conversation, Workspaces tree, Playground), center (message stream + input, roomier than the panel, conversation header with workspace/model/mode and Open in Editor), right (artifact review pane or Changes list with +/− counts and Accept/Reject all).
- [ ] 8.3 Implement the Inbox: items for plans awaiting review, terminal approvals, agent questions, finished tasks; unread badge on the sidebar; item shows conversation title, type icon, relative time, workspace badge; click opens that conversation centered; OS toast + badge when unfocused.
- [ ] 8.4 Implement scheduler/AgentScheduler.ts: configurable max concurrency (default 1 if VRAM ≤12 GB else 2); FIFO queue with position display ("Queued #2"); pause/resume that frees the GPU slot; shared-GPU tooltip.
- [ ] 8.5 Implement the Playground: auto-create ~/EASE-Playground, fixed tree entry, "Move to workspace" action, sample prompt on first open.
- [ ] 8.6 Implement Ctrl+E round-trip between Editor and Manager windows with both persisting.
- [ ] 8.7 Write e2e specs: Ctrl+E round-trip; two conversations queue with concurrency 1; approval appears in Inbox and resolves; Open in Editor opens the workspace.

- [ ] 8.8 Add fast-check property test Property 9 (scheduler invariant, >=100 iterations). _Requirements: 8_

_Acceptance: all five manager e2e specs pass._

## Phase 8 — Inline AI

_Requirements: 9_

- [ ] 9.1 Implement autocomplete in extensions/ease-agent/src/autocomplete/: InlineCompletionItemProvider for all languages; FIM prompt `<PRE>{prefix}<SUF>{suffix}<MID>` with prefix ≤2000 tokens, suffix ≤500 tokens; 200ms debounce; CancellationToken cancellation; qwen2.5-coder:1.5b non-stream with stop tokens; silent skip if latency >1500ms; all work off-thread.
- [ ] 9.2 Implement the editor inline command (Ctrl+I): webview prompt overlay at the selection; agent edit via replace_in_file; inline diff presentation with Accept/Reject.
- [ ] 9.3 Implement the terminal inline command (Ctrl+I when terminal focused): overlay above the prompt; natural language → shell command ghost text with Run/Edit/Cancel.
- [ ] 9.4 Implement code actions: "Ask EASE to fix this" on diagnostics; Explain / Write tests / Add JSDoc on selections; each pre-fills the Agent Panel input.
- [ ] 9.5 Implement ease.addToChat (Ctrl+L): selection → @selection chip with path+range in the panel; no selection → focus panel input.
- [ ] 9.6 Implement the autocomplete status-bar toggle (ease.toggleAutocomplete).
- [ ] 9.7 Tests: unit (FIM windowing, cancellation, latency guard with 2s mock); e2e (suggestion appears or gracefully times out in a TS file; Ctrl+I diff accept updates the file; code action pre-fills panel; Ctrl+L sends chip). Record measured p50/p95 over 50 completions into docs/POLISH_CHECKLIST.md.

- [ ] 9.8 Add fast-check property test Property 10 (FIM windowing bounds, >=100 iterations). _Requirements: 9_

_Acceptance: unit + e2e pass; latency numbers recorded._

## Phase 9 — Rules, Workflows, Skills, Knowledge, MCP, Codebase Index

_Requirements: 10_

- [ ] 10.1 Implement rules/RuleLoader.ts: scan ~/.ease/rules and <workspace>/.ease/rules + AGENTS.md; YAML front-matter triggers (always/glob/manual/model-decision); injection within a 2000-token budget; Settings page CRUD.
- [ ] 10.2 Implement workflows/WorkflowRunner.ts: scan global and workspace workflow dirs; front-matter name/description/steps; / picker listing; step-by-step agent execution.
- [ ] 10.3 Implement skills/SkillLoader.ts: scan <workspace>/.ease/skills/<name>/SKILL.md; index (name+description) in system prompt; load_skill(name) tool returns full text; Settings page listing.
- [ ] 10.4 Implement knowledge/KnowledgeStore.ts: save_knowledge with nomic-embed-text embedding; retrieval by exact key + top-3 similarity injected per turn; Settings page view/edit/delete.
- [ ] 10.5 Implement mcp/MCPClient.ts: stdio and HTTP SSE servers; initialize → tools/list → tools/call; dynamic ToolLayer registration; Settings page add/enable/disable/view tools/per-tool permissions.
- [ ] 10.6 Implement index/WorkspaceIndex.ts: gitignore/easeignore-aware scan; tree-sitter WASM symbols (JS/TS/Python/Go/Rust); ~400-token chunks with 50-token overlap; batch embeddings; sqlite-vec storage; incremental re-index on file changes; cancellable status-bar progress.
- [ ] 10.7 Implement the semantic_search tool end-to-end (embed query → cosine top-K → ripgrep hybrid → 0.6/0.4 re-rank → [{path, startLine, endLine, score, snippet}]).
- [ ] 10.8 Tests: unit for rule parser, workflow runner, skill loader, knowledge store (mock embeddings), MCP client against a mock stdio server, indexer chunking + incremental updates; integration: semantic_search relevance on a 10-file TS sample; rule-driven behavior change; / workflow run; skill auto-load; MCP tool call.

- [ ] 10.9 Add fast-check property test Property 11 (front-matter round-trip, >=100 iterations). _Requirements: 10_

_Acceptance: all integration checks and unit tests pass._

## Phase 10 — Browser Subagent

_Requirements: 11_

- [ ] 11.1 Implement tools/browser/BrowserSession.ts: Playwright Chromium context with persistent profile at ~/.ease/browser-profile/; recordVideo into .ease/artifacts/<conv-id>/; injected fixed banner "EASE is controlling this window".
- [ ] 11.2 Implement all browser tools: browser_open (allow-list enforced), browser_click, browser_type, browser_press, browser_scroll, browser_wait (selector/network_idle/timeout), browser_screenshot, browser_read_page (AXTree + trimmed DOM), browser_get_console, browser_get_network_errors, browser_stop_recording.
- [ ] 11.3 Timeline integration: Browser steps with Globe icon; 40px screenshot thumbnails; vision models receive screenshots as image content, others get read_page output.
- [ ] 11.4 Implement domain allow-list settings (localhost + 127.0.0.1 default) with structured error cards for blocked domains.
- [ ] 11.5 Integration tests: Express sample app with a form; agent opens, fills, submits, verifies success; screenshot artifact created; .webm saved and referenced in walkthrough; an injected UI bug is reported.

- [ ] 11.6 Add fast-check property test Property 12 (browser allow-list totality, >=100 iterations). _Requirements: 11_

_Acceptance: all browser integration tests pass with artifacts produced._

## Phase 11 — Settings, Polish, Performance

_Requirements: 12_

- [ ] 12.1 Build webviews/packages/settings/ with ten tabs: General (theme/density/fonts/reduce motion), Models (providers, role defaults, num_ctx per model, keep-alive), Agent (review policy, terminal policy, editable allow/deny lists, workspace file access, concurrency), Rules, Workflows, Skills, Knowledge, MCP, Browser (enable/headless/allowed domains), Privacy ("All AI runs on this computer." + local log viewer).
- [ ] 12.2 Implement all four states for every panel: Empty (illustration + text + action), Loading (Skeletons), Error (card + Retry + Open logs), Offline ("Local model server not running — Start Ollama / Configure").
- [ ] 12.3 Accessibility pass: full Tab/Shift+Tab reachability, 2px accent focus rings with 2px offset, axe-core-clean panels, aria-labels on icon buttons, role="status" on streaming text, aria-live on agent status, tree/timeline ARIA, prefers-reduced-motion honored.
- [ ] 12.4 Measure and record in docs/POLISH_CHECKLIST.md: startup time-to-interactive (target <4s), autocomplete p50/p95, 1000-message stream render timings, heap snapshot after 30 minutes, idle CPU (<5%). Fix what misses budget.
- [ ] 12.5 Playwright + axe-core specs over Agent Panel, Manager, Settings (zero critical violations); 1000-message stress spec; screenshots of every empty/error/offline state into docs/screens/.

_Acceptance: accessibility specs pass; POLISH_CHECKLIST.md complete with measured numbers._

## Phase 12 — Brand Assets and Packaging

_Requirements: 13_

- [ ] 13.1 Create assets/brand/logo-mark.svg per the design spec: rounded-square #0B0D10 tile, S-curve cubic-bezier stroke forming a stylized E (three horizontal strokes 12/16/20px), gradient #7C9CFF→#5EE1C0, stroke-width 2.5, round caps.
- [ ] 13.2 Create logo-wordmark.svg (mark + EASE in Inter 600, 0.12em tracking), monochrome and light-background variants, favicon source, social image 1200×630.
- [ ] 13.3 Write scripts/make-icons.mjs using sharp + png-to-ico: PNGs 16–1024, multi-res EASE.ico (16–256), installer bitmaps 164×314 and 55×55, brand manifest index.json, docs/brand/ gallery with visual inspection.
- [ ] 13.4 Swap Phase-1 placeholder icons in vscode/resources/win32/ for final assets; regenerate the branding patch.
- [ ] 13.5 Write installer/ease-setup.iss: user-level default ({userpf}\EASE) with optional system-level page, "Open with EASE" file/folder context entries, ease:// protocol, PATH registration (ease command), keep-or-delete user-data uninstall dialog, wizard bitmaps, MIT license file, no-auto-update dialog, SmartScreen explainer, ThirdPartyNotices.txt inclusion.
- [ ] 13.6 Write scripts/build.ps1: run the Code-OSS win32 packaging task → iscc the installer → portable ZIP via Compress-Archive → SHA-256 checksums file.
- [ ] 13.7 Generate ThirdPartyNotices.txt via license-checker plus Inter/JetBrains Mono (OFL), Codicons (MIT), Lucide (ISC).
- [ ] 13.8 Verify: make-icons.mjs output dimensions via sharp metadata; installer build exits 0 with EASE-Setup-x64-<version>.exe present; ZIP structure correct; checksums present. Install/uninstall cleanly on a clean profile or sandbox and record evidence.

_Acceptance: installer exe + checksums exist; icon dimensions verified; clean-profile install/uninstall evidence recorded._

## Phase 13 — QA, Docs, Hand-off

_Requirements: 14_

- [ ] 14.1 Write scripts/smoke.ps1: silent install → wait for EASE.exe → open sample project via Playwright Electron driver → run agent task creating smoke-test.txt with exact content → assert file → silent uninstall → assert removal → print PASS/FAIL with evidence paths.
- [ ] 14.2 Write README.md (product story, features, install link, quick start with Ctrl+L/Ctrl+I/Ctrl+E, license).
- [ ] 14.3 Write SETUP.md (bare-Windows → working EASE: download links, winget commands including the full VS Build Tools override string, Node/pnpm setup, build steps, Ollama, wizard walkthrough, SmartScreen note).
- [ ] 14.4 Write USER_GUIDE.md (every surface, full shortcut table, both modes, artifacts and comments, Manager and Inbox, policies, rules/workflows/skills/knowledge, MCP, index, browser subagent).
- [ ] 14.5 Write ARCHITECTURE.md (Mermaid diagram, component responsibilities, IPC contract, patch strategy and upgrade path, documented deviations including the Manager-window decision).
- [ ] 14.6 Write docs/TROUBLESHOOTING.md (Ollama not found, GPU not used, slow models with quantization/num_ctx guidance, node-gyp/pnpm/Spectre build errors, SmartScreen, ease not on PATH).
- [ ] 14.7 Run the full suites: ease-core unit + integration, every webview package, all e2e specs, scripts/smoke.ps1; fix failures until green.
- [ ] 14.8 Write the final STATUS.md (all phases × acceptance criteria with DONE/PARTIAL/NOT DONE and evidence: test names, command outputs, screenshot paths) and reduce HUMAN_TODO.md to genuinely human-only actions (code signing, GPU drivers). Update CHANGELOG.md.

_Acceptance: smoke.ps1 prints PASS; all suites green; STATUS.md backs every README claim; docs complete._

## Notes

- Maintain PLAN.md, STATUS.md, HUMAN_TODO.md, and CHANGELOG.md continuously; commit after every phase.
- Builds may take 30–90 minutes; run them to completion.
- If a step needs a human-only action, record it in HUMAN_TODO.md and continue other work.
- Do not mark any phase DONE until its acceptance criteria hold with recorded evidence.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "2.9"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "3.9"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "5.8", "5.9", "5.10", "5.11", "5.12"] },
    { "id": 5, "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "6.8", "6.9", "6.10", "6.11"] },
    { "id": 6, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "7.8", "7.9"] },
    { "id": 7, "tasks": ["8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.8"] },
    { "id": 8, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7", "9.8"] },
    { "id": 9, "tasks": ["10.1", "10.2", "10.3", "10.4", "10.5", "10.6", "10.7", "10.8", "10.9"] },
    { "id": 10, "tasks": ["11.1", "11.2", "11.3", "11.4", "11.5", "11.6"] },
    { "id": 11, "tasks": ["12.1", "12.2", "12.3", "12.4", "12.5"] },
    { "id": 12, "tasks": ["13.1", "13.2", "13.3", "13.4", "13.5", "13.6", "13.7", "13.8"] },
    { "id": 13, "tasks": ["14.1", "14.2", "14.3", "14.4", "14.5", "14.6", "14.7", "14.8"] }
  ]
}
```
