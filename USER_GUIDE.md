# EASE — User Guide

## Overview

EASE has two surfaces: the **Editor view** (default, familiar VS Code layout) and the **Manager window** (Ctrl+E — mission control for multiple agent conversations). Both share the same local AI, running on your machine.

---

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| Send message to agent | Enter (in Agent Panel input) |
| Newline in input | Shift+Enter |
| Stop agent | Esc |
| Add selected code to chat | **Ctrl+L** |
| Inline command (editor or terminal) | **Ctrl+I** |
| Toggle Manager window | **Ctrl+E** |
| Mention a file, folder, terminal… | **@** in the input |
| Run a workflow | **/** then workflow name |
| Open attachments menu | **+** in the input |
| Tab autocomplete | Tab (while typing code) |

---

## Editor view

The Editor view is a standard code editor layout (Activity Bar, Editor Area, Panel) with one addition: the **Agent Panel** docked on the right.

### Agent Panel

**Header:**
- Conversation title — double-click to rename.
- **+** — start a new conversation.
- History dropdown — search, grouped by Today/Yesterday/Older. Click an item to switch.
- ⋯ overflow — rename, delete, export conversation as Markdown, open in Manager.

**Message stream:**
- Your messages appear as cards with any attached context chips (file, selection, terminal output, image).
- Agent responses stream token-by-token and render Markdown, tables, and syntax-highlighted code.
- Each agent turn shows a collapsible **"Worked for Xs ▸"** steps group: Thinking, Searched, Read file, Edited file, Ran command, Browsed page. Expand any step to see details.
- **Inline diff cards** appear when the agent edits a file — Accept/Reject/Open full diff.
- **Approval cards** appear for terminal commands — Run/Skip/Always allow.
- Hover over any user message to reveal **"Revert to here"** — restores all files to their state before that turn.

**Input:**
- Type and press Enter to send. Shift+Enter adds a newline.
- **@** opens the mention picker: `@file`, `@folder`, `@selection`, `@terminal`, `@problems`, `@git-diff`, `@docs`, `@conversation`.
- **/** opens the workflow/command picker: `/plan`, `/fast`, `/clear`, `/compact`, `/model`, plus any custom workflows.
- **+** opens the attachment menu: attach a file, image (also drag-drop or paste), or MCP resource.
- **Mode pill** — switch between Planning and Fast mode.
- **Model pill** — click to change the model for this conversation.
- **Context meter** — shows token usage; click Compact when it's near full.

---

## Planning mode vs Fast mode

**Planning mode** (default for multi-step tasks):

1. The agent researches the codebase first (read/search only — no edits).
2. It writes `task.md` (checkbox task list) and `implementation_plan.md` (goal, proposed changes, open questions).
3. Depending on your **Artifact Review Policy**, it pauses for you to review — or proceeds automatically.
4. You can select text in the plan and add anchored comments ("Comment" button), then click **Submit comments** to send them back to the agent.
5. After you **Approve / Proceed**, the agent executes tasks one by one, ticking them live.
6. It runs the project's tests/lints/build.
7. It writes `walkthrough.md` summarising what changed and how it was verified.

**Fast mode** — for small or exploratory tasks: the agent acts immediately with no plan artifacts.

Switch modes with the mode pill in the input, or type `/fast` or `/plan`.

---

## Manager window (Ctrl+E)

The Manager window opens alongside the Editor. Press Ctrl+E to toggle focus between them.

**Left sidebar:**
- **Inbox** — plans awaiting your review, terminal approvals, agent questions, finished tasks. Each shows the conversation title, type icon, workspace badge, and relative time. Click to open in the center.
- **Start conversation** — compose a new conversation with a workspace, mode, and model picker.
- **Workspaces** — open and recent workspaces, with their conversations and status dots (running, waiting, idle, done, failed, queued). The **Playground** is pinned at the bottom.

**Center:**
- The active conversation — same message stream and input as the Agent Panel, but wider.
- Header shows workspace path, model, mode, and an **Open in Editor** button.

**Right column:**
- When an artifact is selected: the review pane (rendered Markdown, Raw toggle, version, comment thread).
- Otherwise: the **Changes pane** — all files modified in this conversation with line counts, Accept all/Reject all.

**Scheduler:** when more conversations are started than your max-concurrency setting allows, extras queue with a position number and a tooltip explaining why parallel runs share your GPU.

---

## Inline AI

**Tab autocomplete:** starts automatically while you type code. If the suggestion doesn't feel relevant or arrives too slowly, it suppresses itself. Toggle with the status-bar button or the command palette → `EASE: Toggle Autocomplete`.

**Ctrl+I in the editor:** with text selected, opens a prompt overlay at the selection. Type what you want to change; the agent proposes an edit shown as an inline diff (Accept/Reject). Without a selection, Ctrl+I focuses the Agent Panel input.

**Ctrl+I in the terminal:** opens a prompt overlay above the cursor. Type a natural-language request; the agent converts it to a shell command you can run, edit, or cancel.

**Code actions:** right-click or click the lightbulb on any diagnostic to see **Ask EASE to fix this**. Select code to see **Explain with EASE**, **Write tests**, **Add JSDoc**.

**Ctrl+L:** sends the active selection to the Agent Panel as an `@selection` chip. Use it to give the agent specific context without typing file paths.

---

## Artifacts

Artifacts are Markdown files stored in `.ease/artifacts/<conversation-id>/`:

| File | Contents |
|---|---|
| `task.md` | Checkbox task list with states: `[ ]` todo, `[/]` in-progress, `[x]` done, `[!]` failed |
| `implementation_plan.md` | Goal, Proposed Changes table (`[NEW]`/`[MODIFY]`/`[DELETE]`), Open Questions, Verification Plan |
| `walkthrough.md` | What changed (linked files), how verified, screenshots, recording links |

Artifacts appear as cards in the message stream. Click **Open** to open the review pane. The review pane shows rendered Markdown with a **Raw** toggle and a version indicator.

**Anchored comments:** select text in the rendered artifact → click the floating **Comment** button → type your note. All pending comments appear in the thread sidebar. Click **Submit comments** to send them to the agent.

---

## Policies

Configure under **Settings → Agent**:

**Artifact Review Policy:**
- `Always Proceed` — never pause; the agent runs continuously.
- `Request Review` — always pause after writing the plan; you must Approve.
- `Agent Decides` (default) — pauses only when the plan is tagged `[RISKY]`/`[AMBIGUOUS]` or touches more than ten files.

**Terminal Execution Policy:**
- `Request` — asks before every command.
- `Auto` (default) — allows safe commands; asks for risky ones (force-push, recursive delete, etc.).
- `Turbo` — runs everything except the hard deny-list (destructive operations that always require approval).

---

## Rules, workflows, skills, knowledge, MCP

**Rules:** Markdown files in `~/.ease/rules/` (global) or `<workspace>/.ease/rules/` (workspace). YAML front-matter controls when they apply (`trigger: always`, `trigger: glob`, etc.). They are injected into the agent's system prompt. `AGENTS.md` in your workspace root is also loaded automatically.

**Workflows:** Markdown files in `~/.ease/workflows/` or `<workspace>/.ease/workflows/`. Invoke with `/workflow-name` in the input. The agent follows the step list in order.

**Skills:** Markdown files in `<workspace>/.ease/skills/<name>/SKILL.md`. The agent sees a name+description index and loads the full content only when the task is relevant.

**Knowledge:** the agent can save durable facts with `save_knowledge`; retrieved facts appear in context each turn. View and edit them in Settings → Knowledge.

**MCP:** add local (stdio) or remote (HTTP SSE) MCP servers in Settings → MCP. Each server's tools appear in the agent's tool list with configurable per-tool permissions.

---

## Codebase index

EASE indexes your workspace on open: file tree, top-level symbols (via tree-sitter for JS/TS/Python/Go/Rust), and chunked embeddings (nomic-embed-text via Ollama). Progress appears in the status bar. The index updates incrementally on file changes. The agent uses it automatically for semantic search (`@codebase` queries and planning-mode research).

---

## Browser subagent

Enable in Settings → Browser. The agent can then control a Chromium window (Playwright) to test web apps:
- Opens pages, clicks, types, presses keys, scrolls.
- Takes screenshots (thumbnails appear in the steps timeline).
- Records the full session as a `.webm` video artifact.
- Reads the page via its accessibility tree (for non-vision models).

By default, only localhost is allowed. Add other domains in Settings → Browser → Allowed Domains.

---

## Settings reference

Open via the gear icon or Command Palette → `EASE: Open Settings`.

| Tab | Contents |
|---|---|
| General | Theme (EASE Dark / EASE Light / follow system), density, font sizes, reduce motion |
| Models | Provider endpoints (Ollama URL, LM Studio URL), default model per role, context length per model, keep-alive |
| Agent | Review Policy, Terminal Policy, allow/deny lists, workspace-only file access, max concurrent agents |
| Rules | List, create, edit, enable/disable rules |
| Workflows | List, create, edit workflows |
| Skills | List skills, add skill folder |
| Knowledge | View, edit, delete knowledge items |
| MCP | Add/enable/disable MCP servers, view tools, set per-tool permissions |
| Browser | Enable/disable, headless/visible mode, allowed domains |
| Privacy | "All AI runs on this computer." statement, link to local log files |
