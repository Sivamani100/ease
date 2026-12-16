# Requirements Document

## Introduction

EASE is a production-grade, Windows-native, agent-first IDE built as a rebranded fork of Code-OSS 1.150.0 (MIT license). Every AI model runs locally via Ollama or LM Studio; nothing leaves the machine by default. The IDE provides two surfaces (an Editor view with a right-docked Agent Panel, and a Manager window for supervising agent conversations across workspaces), Planning and Fast agent modes with reviewable artifacts, inline AI, a local semantic code index, an MCP layer, and a browser subagent. This document states the testable requirements for all fourteen build phases.

## Glossary

- **EASE**: the product (executable EASE.exe, data folder .ease, URL protocol ease://).
- **Code-OSS**: the MIT-licensed source of microsoft/vscode; the fork base pinned at tag 1.150.0.
- **Agent Host**: the separate Node process (packages/ease-core) running the agent loop, tools, permissions, and providers.
- **Agent Panel**: the right-docked chat surface in the Editor view.
- **Manager**: the auxiliary window for supervising conversations across workspaces.
- **Artifact**: a Markdown file (task.md, implementation_plan.md, walkthrough.md) produced in Planning mode under .ease/artifacts/<conversation-id>/.
- **Planning mode / Fast mode**: the two agent execution modes.
- **Providers**: OllamaProvider and OpenAICompatProvider, the local model runtime adapters.
- **Model Registry**: the merged, annotated catalog of local models.
- **Conversation Store**: the SQLite database at ~/.ease/ease.db.
- **Permission Engine**: the component that allows, denies, or requests approval for each tool call.
- **Checkpoint**: a pre-edit snapshot enabling "Revert to here" per user message.
- **Codebase Index**: tree-sitter symbols plus nomic-embed-text embeddings in sqlite-vec backing semantic_search.
- **Browser subagent**: the Playwright-driven agent that tests web applications.
- **FIM**: Fill-in-the-Middle prompting used for tab autocomplete.

## Requirements

### Requirement 1: Environment, Repo Structure, and Planning Documentation

**User Story:** As a developer starting the EASE build, I want my machine audited and the repository scaffolded with honest planning documents, so that the build starts on verified ground and I know exactly what to install.

#### Functional Requirements
- FR-1-1: The system must audit the host machine and report OS version, total RAM, GPU name and VRAM, free disk space, and installed versions of Git, Node.js, pnpm, Python, Visual Studio Build Tools, Inno Setup, and Ollama.
- FR-1-2: The system must create the complete repository directory structure defined in the design document.
- FR-1-3: The system must produce HUMAN_TODO.md listing every missing prerequisite with exact install commands, including the Visual Studio Build Tools winget command carrying Windows11SDK.26100, VCTools, and every Spectre-mitigated library flag.
- FR-1-4: The system must produce docs/UI_SPEC.md describing every layout region, spacing system, and interaction model from the design document.
- FR-1-5: The system must produce PLAN.md, STATUS.md with all acceptance criteria marked NOT DONE, and CHANGELOG.md.
- FR-1-6: The repository must be initialized as a git repository with an initial commit.

#### Non-Functional Requirements
- NFR-1-1: All planning documents must be non-empty and structurally complete at the end of Phase 0.
- NFR-1-2: The git history must start from a clean initial commit with no untracked files outside .gitignore.

#### Constraints
- CON-1-1: No code outside the directory scaffold may be written in this phase.

#### Acceptance Criteria
- WHEN Phase 0 completes, THE EASE repository SHALL contain non-empty PLAN.md, STATUS.md, HUMAN_TODO.md, and docs/UI_SPEC.md.
- WHEN HUMAN_TODO.md is generated, THE EASE repository SHALL include the full Visual Studio Build Tools winget override string with every Spectre flag.
- WHEN the initial commit is made, THE EASE repository SHALL show at least one commit in git log with a clean working tree.
- WHEN STATUS.md is generated, THE EASE repository SHALL list all fourteen phases with every acceptance criterion marked NOT DONE.

### Requirement 2: Fork, De-brand, and Build Pipeline

**User Story:** As a developer using EASE, I want a fully rebranded Code-OSS build with Open VSX and no Microsoft telemetry, so that I get a clean, private IDE binary I can trust.

#### Functional Requirements
- FR-2-1: The system must clone microsoft/vscode at tag 1.150.0 with --depth 1 into vscode/.
- FR-2-2: The system must apply product.json overrides: nameShort and nameLong "EASE", applicationName "ease", dataFolderName ".ease", urlProtocol "ease", win32MutexName "ease", freshly generated win32 AppId GUIDs, extensionsGallery pointing to Open VSX, and enableTelemetry false.
- FR-2-3: The system must remove telemetryEndpoint, updateUrl, crashReporter, and msftInternalDomains from product configuration.
- FR-2-4: The system must replace placeholder icons in vscode/resources/win32/ with EASE placeholder assets.
- FR-2-5: The system must record every core change as a patch file under patches/ and provide scripts/apply-patches.mjs to replay them.
- FR-2-6: The system must install dependencies with pnpm and run the Windows x64 build to completion.

#### Non-Functional Requirements
- NFR-2-1: The built application must make zero network calls to Microsoft telemetry, marketplace, CDN, or update endpoints.
- NFR-2-2: All branding must be original; no Microsoft-distributed binaries, branding, or marketplace assets may be used.

#### Constraints
- CON-2-1: The fork base must remain pinned at tag 1.150.0.
- CON-2-2: De-branding must prefer product.json overrides over source patches wherever possible.

#### Acceptance Criteria
- WHEN the Windows x64 build runs, THE EASE build pipeline SHALL exit with code zero.
- WHEN the build launches, THE EASE window title, About dialog, and taskbar name SHALL display "EASE".
- WHEN the built JavaScript output is searched, THE EASE build SHALL contain zero references to dc.services.visualstudio.com, marketplace.visualstudio.com, vscode.cdn.azure.com, or update.code.visualstudio.com.
- WHEN extensions are installed, THE EASE build SHALL resolve them from Open VSX.
- WHEN core changes are captured, THE EASE repository SHALL contain at least one patch file under patches/.

### Requirement 3: Design System and Shell

**User Story:** As a developer using EASE, I want EASE themes, bundled fonts, a branded default layout, and a reusable component library, so that every EASE surface looks consistent and polished.

#### Functional Requirements
- FR-3-1: The system must ship "EASE Dark" and "EASE Light" color themes covering all workbench color keys and TextMate token scopes using the design tokens in the design document.
- FR-3-2: The system must bundle Inter and JetBrains Mono under OFL licenses and register them as bundled fonts.
- FR-3-3: The default layout must open with the Agent Panel docked right at a 400px default width, EASE Dark selected, and JetBrains Mono as editor font.
- FR-3-4: The system must register status bar items for the model pill (name plus green/grey/red dot, click opens the model picker) and agent status (idle/working/waiting for review).
- FR-3-5: The system must implement the @ease/ui package with exactly the twenty components listed in the design document, each keyboard-accessible with ARIA labels.
- FR-3-6: The MarkdownRenderer component must render fenced code with Shiki highlighting and copy, insert-at-cursor, and apply-to-file actions.

#### Non-Functional Requirements
- NFR-3-1: Every component must pass Vitest snapshot tests in both themes.
- NFR-3-2: Webviews must consume VS Code theme variables so user theme changes apply without reload.

#### Acceptance Criteria
- WHEN a user opens the theme picker, THE EASE workbench SHALL offer EASE Dark and EASE Light and apply their token palettes.
- WHEN EASE starts with default settings, THE EASE workbench SHALL open the Agent Panel on the right at the 400px default width.
- WHEN the @ease/ui test suite runs, THE EASE repository SHALL pass snapshot tests for all twenty components.
- WHEN the Editor view is captured, THE EASE repository SHALL store screenshots of both themes under docs/screens/.

### Requirement 4: Model Layer and Setup Wizard

**User Story:** As a developer using EASE, I want local model providers, hardware detection, and a first-run wizard, so that my machine is set up with suitable local models without manual steps.

#### Functional Requirements
- FR-4-1: OllamaProvider must implement model listing, streaming chat with tools, model pull with progress, model capability inspection, running-model listing, and health polling, always setting num_ctx and keep_alive explicitly.
- FR-4-2: OpenAICompatProvider must implement streaming chat completions for LM Studio and llama.cpp endpoints.
- FR-4-3: The Model Registry must merge providers and annotate each model with context length, estimated VRAM, badges (tools/vision/thinking/limited), and role.
- FR-4-4: The Hardware Detector must report RAM, GPU, VRAM, and free disk and map them to the five tiers with recommended model sets from the design document.
- FR-4-5: The Setup Wizard must implement the seven steps Welcome, Hardware Check, Runtime Detection, Choose Models, Download, Test, and Personalize, persisting resumable state in the conversation store.
- FR-4-6: The Download step must show per-model progress with pause/resume/cancel and a disk-space guard.
- FR-4-7: The Test step must probe chat, tool calling, and tokens-per-second and show a pass/fail checklist.

#### Non-Functional Requirements
- NFR-4-1: With the model runtime stopped, wizard and model UI SHALL display a styled offline state and recover automatically when the runtime starts.

#### Acceptance Criteria
- WHEN Ollama is running, THE EASE Setup Wizard SHALL download qwen2.5-coder:1.5b with live progress and pass chat and tool-call tests while reporting tokens per second.
- WHEN Ollama is stopped, THE EASE model UI SHALL display the offline state and SHALL recover when Ollama starts again.
- WHEN provider unit tests run against a mock HTTP server, THE EASE repository SHALL pass tests for every Ollama endpoint including streaming and error paths.
- WHEN hardware detection is tested with mocked PowerShell output for all five tiers, THE EASE Hardware Detector SHALL return the matching recommended model set each time.

### Requirement 5: Agent Core Engine

**User Story:** As a developer using EASE, I want a robust local agent engine with tools, permissions, checkpoints, and a conversation store, so that the agent can edit my codebase safely and verifiably.

#### Functional Requirements
- FR-5-1: The agent host must run as a supervised child process speaking JSON-RPC 2.0 over stdio with the documented requests and notifications.
- FR-5-2: The agent loop must stream provider output, validate tool calls against JSON schemas, gate every call through the permission engine, execute, and record steps.
- FR-5-3: The context manager must count tokens, auto-compact at seventy-five percent of num_ctx, truncate tool outputs head-plus-tail with a truncation marker, and keep the system prompt and tool schema byte-stable per session.
- FR-5-4: The system must implement the eighteen workspace tools listed in the design document with schema, permission class, and timeout.
- FR-5-5: replace_in_file must attempt exact match, then fuzzy whitespace match, then return a descriptive error showing nearby file content.
- FR-5-6: run_command must stream output, kill on timeout, and support background execution with later output retrieval.
- FR-5-7: The permission engine must enforce the workspace boundary, the terminal deny-list, terminal policy tiers, and MCP per-tool permissions with persisted approval grants.
- FR-5-8: The conversation store must persist conversations, messages, steps, artifacts, artifact comments, checkpoints, knowledge, and approvals in SQLite at ~/.ease/ease.db.
- FR-5-9: Checkpoints must snapshot files before the first edit of each turn and support revert per user message.
- FR-5-10: The tool-call text fallback must parse fenced or malformed tool-call blocks, validate schemas, retry up to twice, and mark the model "limited".
- FR-5-11: The system must ship full and compact system prompts at packages/ease-core/prompts/system.md and system-compact.md.
- FR-5-12: If the agent host crashes, the supervisor must restart it and offer resume from the last completed step.

#### Acceptance Criteria
- WHEN the headless CLI runs the create-file scripted task, THE EASE agent SHALL create hello.ts with a correct exported greeting function in the sample repo.
- WHEN the headless CLI runs the fix-test scripted task, THE EASE agent SHALL repair the deliberately failing test so the suite passes.
- WHEN the headless CLI runs the rename-function scripted task, THE EASE agent SHALL rename the target function across the sample file.
- WHEN the tool and permission unit suites run, THE EASE repository SHALL pass a test for every tool and for every permission rule combination.
- WHEN the agent host process is killed mid-run and restarted, THE EASE supervisor SHALL offer resume from the last completed step.

### Requirement 6: Agent Panel UI

**User Story:** As a developer using EASE, I want a full Agent Panel chat surface, so that I can drive the agent with mentions, commands, approvals, diffs, and history.

#### Functional Requirements
- FR-6-1: The Agent Panel must be a secondary sidebar webview with retained context, bridged bidirectionally to the agent host.
- FR-6-2: The header must provide an auto-generated title, new-conversation action, searchable history grouped by Today/Yesterday/Older, and an overflow menu with rename, delete, export as Markdown, and open in Manager.
- FR-6-3: The message stream must be virtualized and render user cards with context chips and agent messages as streamed Markdown.
- FR-6-4: The steps timeline must render collapsible step groups with Thinking collapsed by default and per-step icons, statuses, and expandable details.
- FR-6-5: Inline diff cards must offer Accept, Reject, and Open diff, applying or discarding the edit accordingly.
- FR-6-6: Approval cards must offer Run, Skip, and Always allow, responding through the permission engine.
- FR-6-7: The input box must provide an auto-growing textarea with @ mentions, slash commands, attachments, mode and model selectors, context meter, and Send/Stop with Esc cancel.
- FR-6-8: The empty state must show the EASE logo, three workspace-adaptive starter prompts, and shortcut hints.
- FR-6-9: The system must register ease.newConversation, ease.openHistory, ease.addToChat bound to Ctrl+L, ease.inlineCommand bound to Ctrl+I, and ease.toggleManager bound to Ctrl+E.
- FR-6-10: Each user message must expose a hover-revealed "Revert to here" action wired to checkpoint revert.

#### Non-Functional Requirements
- NFR-6-1: Streaming must remain smooth with at least one thousand messages in a conversation.
- NFR-6-2: Esc must cancel the in-flight provider request within five hundred milliseconds.

#### Acceptance Criteria
- WHEN a user sends a message, THE EASE Agent Panel SHALL render the streamed response.
- WHEN an agent requests a terminal command, THE EASE Agent Panel SHALL show an approval card and SHALL execute the command upon Run.
- WHEN an agent edits a file, THE EASE Agent Panel SHALL show an inline diff card and SHALL update the file upon Accept.
- WHEN a user clicks "Revert to here", THE EASE Agent Panel SHALL restore workspace files to their pre-turn checkpoint state.
- WHEN a user opens history, THE EASE Agent Panel SHALL list previous conversations grouped by recency.

### Requirement 7: Artifacts and Review System

**User Story:** As a developer using EASE, I want Planning mode artifacts with anchored review comments, so that I can steer plans before code changes and track live task progress.

#### Functional Requirements
- FR-7-1: Planning mode must produce task.md and implementation_plan.md in the prescribed formats before any file edit.
- FR-7-2: On completion the agent must produce walkthrough.md linking changed files, verification evidence, screenshots, and recordings.
- FR-7-3: Artifacts must be stored under .ease/artifacts/<conversation-id>/ with versioned metadata.
- FR-7-4: Each subtask completion must update task.md and re-render the artifact card with animated checkbox transitions.
- FR-7-5: Artifact cards must show type icon, title, last-updated time, and an Open action.
- FR-7-6: The review pane must open as a custom editor tab with rendered Markdown, Raw toggle, and version indicator.
- FR-7-7: Text-anchored comments must capture selection ranges, persist in SQLite, list pending comments, submit them to the agent, and resolve them upon artifact revision.
- FR-7-8: Approve must resume execution and Reject with an optional note must send the agent back to revision.
- FR-7-9: The three artifact review policies must gate execution as specified, with Agent-Decides pausing for risky or over-ten-file plans.

#### Acceptance Criteria
- WHEN a Planning mode task starts, THE EASE agent SHALL emit task.md and implementation_plan.md artifact cards.
- WHEN a user opens an artifact card, THE EASE workbench SHALL render the artifact Markdown in the review pane with Raw toggle and version.
- WHEN a user selects artifact text, adds a comment, and submits, THE EASE agent SHALL revise the artifact and mark the comment resolved.
- WHEN a user approves the plan, THE EASE agent SHALL tick task items live and SHALL create walkthrough.md on completion.

### Requirement 8: Agent Manager Window

**User Story:** As a developer using EASE, I want a Manager window with an Inbox, workspaces tree, and scheduling, so that I can supervise many agent conversations across projects.

#### Functional Requirements
- FR-8-1: Ctrl+E must open or focus the Manager window from the Editor and return focus to the Editor from the Manager, with both windows persisting.
- FR-8-2: The Manager must render the three-column layout with the Inbox and workspaces sidebar, the active conversation center, and the artifact-review-or-changes right pane.
- FR-8-3: The Inbox must list review requests, terminal approvals, agent questions, and finished tasks with unread badges and toast notifications when unfocused.
- FR-8-4: The workspaces tree must list open and recent workspaces with conversation children carrying status dots and relative times.
- FR-8-5: The scheduler must enforce configurable concurrency with a FIFO queue, position display, pause/resume, and a shared-GPU tooltip.
- FR-8-6: The Playground must auto-create at ~/EASE-Playground, appear in the tree, and offer Move to workspace.
- FR-8-7: The Changes pane must list modified files with added/removed counts and Accept-all/Reject-all actions.

#### Acceptance Criteria
- WHEN Ctrl+E is pressed twice from the Editor, THE EASE workbench SHALL round-trip focus between Editor and Manager windows.
- WHEN two conversations run with concurrency one, THE EASE Manager SHALL queue the second conversation with its position visible.
- WHEN an agent requests approval while the Manager is open, THE EASE Inbox SHALL show the request and SHALL continue the agent upon resolution.
- WHEN a user invokes Open in Editor, THE EASE Manager SHALL open that workspace in the Editor window.

### Requirement 9: Inline AI

**User Story:** As a developer using EASE, I want inline AI in the editor and terminal, so that I get completions, inline edits, and code actions without leaving my flow.

#### Functional Requirements
- FR-9-1: Tab autocomplete must register an inline completion provider for all languages using the Qwen2.5-Coder FIM format with a prefix window of at most 2000 tokens and a suffix window of at most 500 tokens.
- FR-9-2: Autocomplete must debounce two hundred milliseconds, cancel in-flight requests on new keystrokes, and skip silently when the model responds slower than 1.5 seconds.
- FR-9-3: A status bar toggle must enable and disable autocomplete.
- FR-9-4: Ctrl+I in the editor must open a prompt overlay at the selection, produce an agent edit, and present it as an inline diff with Accept and Reject.
- FR-9-5: Ctrl+I in a focused terminal must convert natural language into a shell command shown as ghost text with Run, Edit, and Cancel.
- FR-9-6: Code actions must offer fix-on-diagnostics plus Explain, Write tests, and Add JSDoc on selections, pre-filling the Agent Panel.
- FR-9-7: Ctrl+L must send the active selection as an @selection chip to the panel, or focus the panel input when nothing is selected.

#### Non-Functional Requirements
- NFR-9-1: Autocomplete must never block the UI thread.
- NFR-9-2: Measured p50 and p95 autocomplete latencies must be recorded in docs/POLISH_CHECKLIST.md.

#### Acceptance Criteria
- WHEN typing in a TypeScript file within the latency budget, THE EASE editor SHALL surface an inline completion sourced from the local autocomplete model.
- WHEN a completion exceeds the 1.5-second guard, THE EASE editor SHALL suppress the suggestion silently.
- WHEN Ctrl+I is invoked on a selection and its diff accepted, THE EASE editor SHALL update the file with the agent edit.
- WHEN Ctrl+L is invoked with a selection, THE EASE Agent Panel SHALL receive the selection as an @selection chip with file path and range.

### Requirement 10: Rules, Workflows, Skills, Knowledge, MCP, and Codebase Index

**User Story:** As a developer using EASE, I want rules, workflows, skills, knowledge items, MCP servers, and a semantic code index, so that the agent adapts to my project and finds code by meaning.

#### Functional Requirements
- FR-10-1: Rules must load from global and workspace rule directories plus AGENTS.md, honoring always, glob, manual, and model-decision triggers within a 2000-token budget, with settings CRUD.
- FR-10-2: Workflows must load from both workflow directories, list in the slash picker, and execute step by step.
- FR-10-3: Skills must expose a name-plus-description index in the system prompt and full content through load_skill.
- FR-10-4: Knowledge must persist key-value items with embeddings and inject exact-key plus top-three similar matches each turn.
- FR-10-5: The MCP client must support stdio and HTTP SSE servers, register their tools dynamically, and expose per-tool permissions in settings.
- FR-10-6: The codebase indexer must respect ignore files, extract symbols with tree-sitter WASM, chunk at roughly 400 tokens with 50-token overlap, embed via nomic-embed-text, store in sqlite-vec, re-index incrementally, and report cancellable progress.
- FR-10-7: semantic_search must hybrid-rank embedding similarity and ripgrep matches with weights 0.6 and 0.4, returning path, line range, score, and snippet.

#### Acceptance Criteria
- WHEN a workspace rule with trigger always is present, THE EASE agent SHALL follow that rule in a scripted conversation test.
- WHEN a workflow is invoked by slash command, THE EASE agent SHALL execute its steps in order.
- WHEN a relevant skill exists, THE EASE agent SHALL load its full content via load_skill.
- WHEN an MCP stdio server is configured, THE EASE agent SHALL call one of its tools through the permission engine.
- WHEN semantic_search runs against a ten-file TypeScript sample, THE EASE index SHALL return chunks from the relevant files.
- WHEN the Phase 9 unit suites run, THE EASE repository SHALL pass tests for the rule parser, workflow runner, skill loader, knowledge store, MCP client, and indexer chunking.

### Requirement 11: Browser Subagent

**User Story:** As a developer using EASE, I want a browser subagent, so that the agent can verify web UIs end to end with screenshots and recordings.

#### Functional Requirements
- FR-11-1: The browser session must run Playwright Chromium with a persistent profile at ~/.ease/browser-profile/, record video into the conversation artifact folder, and show the control banner on the driven window.
- FR-11-2: The system must implement the browser tools navigate, click, type, press, scroll, wait, screenshot, read page, console logs, network errors, and stop recording.
- FR-11-3: Browser domain access must enforce an allow-list defaulting to localhost and 127.0.0.1, returning a structured error for blocked domains.
- FR-11-4: Browser steps must render in the timeline with thumbnails, and vision-capable models must receive screenshots as image content while others receive the accessibility tree.

#### Acceptance Criteria
- WHEN the agent is asked to test a local web form, THE EASE browser subagent SHALL open the app, fill the form, submit it, and verify the success message.
- WHEN a browser task completes, THE EASE artifacts SHALL include the captured screenshot and the .webm recording referenced in walkthrough.md.
- WHEN a deliberate UI bug is injected in the sample app, THE EASE agent SHALL report the bug in its walkthrough.

### Requirement 12: Settings, Polish, and Performance

**User Story:** As a developer using EASE, I want complete settings, designed states, accessibility, and measured performance, so that EASE feels production-quality for daily use.

#### Functional Requirements
- FR-12-1: Settings must expose the ten documented tabs including General, Models, Agent, Rules, Workflows, Skills, Knowledge, MCP, Browser, and Privacy.
- FR-12-2: Every panel must implement empty, loading skeleton, error-with-retry, and offline states.
- FR-12-3: Interactive elements must be keyboard reachable with visible focus rings, WCAG-AA contrast, ARIA labeling, and reduced-motion support.
- FR-12-4: The shortcut table must be documented in USER_GUIDE.md.

#### Non-Functional Requirements
- NFR-12-1: Startup time to interactive must stay under four seconds on the dev machine.
- NFR-12-2: The thousand-message stream must render without dropped frames.
- NFR-12-3: Agent host idle CPU must stay below five percent.

#### Acceptance Criteria
- WHEN axe-core audits run over Agent Panel, Manager, and Settings, THE EASE UI SHALL report zero critical violations.
- WHEN performance measurements complete, THE EASE docs/POLISH_CHECKLIST.md SHALL record startup time, autocomplete percentiles, stream timings, heap growth, and idle CPU with target comparisons.

### Requirement 13: Brand Assets and Packaging

**User Story:** As a developer distributing EASE, I want an original brand and a Windows installer plus portable zip, so that I can install and distribute EASE cleanly.

#### Functional Requirements
- FR-13-1: The logo mark must be the original rounded-square ease-curve design with the specified gradient and stroke rules, accompanied by wordmark, monochrome, light-background, and social variants.
- FR-13-2: scripts/make-icons.mjs must generate the PNG ladder, the multi-resolution EASE.ico, and the installer bitmaps, reproducibly.
- FR-13-3: The installer must install user-level by default with optional system-level, shell integration, ease:// protocol, PATH registration, keep-or-delete user data uninstall, no auto-update, and the SmartScreen explainer.
- FR-13-4: The build must produce the setup executable, portable zip, and SHA-256 checksums.
- FR-13-5: ThirdPartyNotices.txt must cover all bundled dependency licenses.

#### Acceptance Criteria
- WHEN scripts/make-icons.mjs runs, THE EASE repository SHALL contain every icon export with dimensions verified by image metadata.
- WHEN the packaging pipeline runs, THE EASE repository SHALL produce EASE-Setup-x64-<version>.exe, the portable zip, and checksums.sha256.
- WHEN the installer runs on a clean profile, THE EASE installer SHALL install, launch the wizard, and uninstall cleanly with the user-data choice honored.

### Requirement 14: QA, Documentation, and Hand-off

**User Story:** As a new user of EASE, I want full QA, documentation, and an evidence-backed final status report, so that every claim about EASE is verifiable.

#### Functional Requirements
- FR-14-1: scripts/smoke.ps1 must silently install EASE, open a sample project, run an agent task creating smoke-test.txt with exact content, assert the file, silently uninstall, and assert removal.
- FR-14-2: README.md must introduce EASE with features, install link, and quick start.
- FR-14-3: SETUP.md must carry a developer from a bare Windows machine to a working EASE with exact commands.
- FR-14-4: USER_GUIDE.md must document every surface, shortcut, policy, and subsystem.
- FR-14-5: ARCHITECTURE.md must include the diagram, IPC contract, patch strategy, upgrade path, and deviations.
- FR-14-6: docs/TROUBLESHOOTING.md must cover the documented failure modes.
- FR-14-7: Final STATUS.md must tabulate every phase and criterion with DONE, PARTIAL, or NOT DONE plus evidence.

#### Acceptance Criteria
- WHEN scripts/smoke.ps1 completes, THE EASE pipeline SHALL print PASS with evidence paths for install, agent task, file assertion, and uninstall.
- WHEN the full suites run, THE EASE repository SHALL pass every unit, integration, and end-to-end test.
- WHEN STATUS.md is finalized, THE EASE repository SHALL back every README claim with a STATUS.md evidence entry.
