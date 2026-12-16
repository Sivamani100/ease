# EASE — UI Specification

Derived from the EASE design spec (reference/screens/ currently contains no screenshots; this document is the layout source of truth until screenshots are supplied — see HUMAN_TODO.md).

## Global rules

- Spacing grid: 4 px increments (4/8/12/16/24/32).
- Radii: 8 px controls, 12 px cards, 999 px pills.
- Motion: 120–200 ms ease-out; fade-in streaming text; height animation for step groups; all motion disabled under prefers-reduced-motion.
- Typography: Inter 400/500/600 — 13 px base, 12 px secondary, 11 px captions; JetBrains Mono 13–14 px for code; Markdown heading scale 1.5/1.25/1.1/1.0 em.
- Icons: Codicons for IDE chrome; Lucide 16 px / 1.5 px stroke for EASE surfaces (agent, plan, task, browser, inbox, globe, check, x, spinner).
- Focus: 2 px accent outline, 2 px offset, always visible on keyboard focus.
- Every list/panel ships empty, loading skeleton, error-with-retry, and offline ("Local model server not running — Start Ollama") states.

## Editor view (primary surface)

Regions, clockwise from top-left:

1. Title bar — project name left; command-center search center; Manager toggle button right.
2. Activity bar (far left, 48 px) — Explorer, Search, Source Control, Run & Debug, Extensions, plus the EASE icon opening Manager/History.
3. Secondary side bar (right, default 400 px, resizable, collapsible, open at startup) — Agent Panel.
4. Editor area (center) — tabs, breadcrumbs, minimap, native diff editor.
5. Panel (bottom) — Terminal (shell integration on), Problems, Output, Debug Console.
6. Status bar — left: branch, problems; right: EASE model pill (model name + status dot green loaded/grey idle/red unreachable; click opens model picker) and agent status (idle/working/waiting for review).

## Agent Panel anatomy (right-docked)

- Header (40 px): auto-generated conversation title (double-click to rename), "+" new conversation, history dropdown (searchable; grouped Today/Yesterday/Older; virtualized), overflow menu (rename, delete, export as Markdown, open in Manager).
- Message stream (fills): virtualized; user messages right-aligned cards with context chips above text; agent messages full-width rendered Markdown streamed token-by-token with soft cursor; step groups as collapsible "Worked for Xs ▸" cards containing Thinking (collapsed by default, duration), Searched codebase, Read file path:lines, Edited file (+N −M), Ran command, Browsed page — each with icon, spinner/tick/cross, expandable detail; inline diff cards (file name, +/− counts, 5-line-context mini diff, Accept/Reject/Open diff); approval cards (command, working dir, Run/Skip/Always allow); hover-revealed "Revert to here" on each user message.
- Input box (bottom): chip row for attachments; auto-growing textarea (Enter send, Shift+Enter newline, @ mentions, / commands, + menu, image drag-drop/paste); footer row with Planning/Fast mode pill, model pill → picker modal (size, context length, tools/vision badges), context meter (tokens used / window with tooltip and Compact action), Send ⇄ Stop; Esc stops.

## Manager window (secondary surface, Ctrl+E)

Three columns:

- Left (280 px): Inbox (unread badge; items: plans awaiting review, terminal approvals, agent questions, finished tasks — title, type icon, relative time, workspace badge), Start conversation composer (workspace picker, mode, model), Workspaces tree (workspaces → conversations with status dots: running spinner/waiting amber/idle grey/done green/failed red/queued clock; shared-GPU tooltip on queued items), Playground pinned entry with Move to workspace.
- Center (flex): the active conversation — same message stream and input box as the Agent Panel, wider; header shows workspace path, model, mode, Open in Editor.
- Right (360 px): artifact review pane (rendered Markdown, Raw toggle, version indicator, anchored comment threads with Submit comments/Approve/Reject) or Changes pane (all modified files with +/− counts, Accept all/Reject all).

## Setup wizard (first-run full window)

Seven steps: Welcome (logo, tagline, privacy line "Everything runs on your computer."), Hardware check (live detection + plain-language verdict card), Model runtime (Ollama detection; download page or winget with live log; alternate LM Studio/llama.cpp URL), Choose models (tier-based pre-ticked rows: name, role, download size, speed estimate; untick freely; search box), Download (per-model progress: bytes, %, speed, ETA; pause/resume/cancel; disk guard), Test (chat probe, tool-call probe, tok/s; pass/fail checklist with fixes), Personalize (theme, import from VS Code/VSCodium, default review + terminal policies). Done → Playground with a sample prompt.

## Settings (Agent Settings page, ten tabs)

General (theme, density, fonts, reduce motion) · Models (providers, role defaults, num_ctx per model, keep-alive) · Agent (review policy, terminal policy, editable allow/deny lists, workspace-only file access toggle, concurrency) · Rules · Workflows · Skills · Knowledge · MCP (servers, per-tool permissions) · Browser (enable, headless, allowed domains) · Privacy ("All AI runs on this computer." + local log viewer).

## Token palettes

Dark: bg-0 #0B0D10, bg-1 #11141A, bg-2 #171B22, bg-3 #1E232C, border #262C36, border-strong #323A47, text-1 #E6E9EF, text-2 #A3ABB8, text-3 #6B7280, accent #6C8CFF, accent-hover #839DFF, accent-soft rgba(108,140,255,.14), success #4ADE80, warning #F5B94A, danger #F26D6D, info #60A5FA.
Light: bg-0 #F6F7F9, bg-1 #FFFFFF, bg-2 #F0F2F5, bg-3 #E8EBF0, border #DDE1E8, text-1 #14171C, text-2 #4B5563, text-3 #8A93A0, accent #4F6FFF, success #16A34A, warning #D97706, danger #DC2626.
