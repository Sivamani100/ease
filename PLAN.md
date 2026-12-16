# EASE — Build Plan

Product: EASE — "Code with ease." Windows-native, agent-first IDE forked from Code-OSS 1.150.0 with fully local AI (Ollama / LM Studio). Zero telemetry; Open VSX gallery.

## Phase Checklist

| Phase | Scope | Status | Date |
|---|---|---|---|
| 0 | Machine audit, repo skeleton, planning docs, initial commit | IN PROGRESS | 2026-12-16 |
| 1 | Fork tag 1.150.0, product.json rebrand, Open VSX, patches, build | NOT STARTED | — |
| 2 | EASE Dark/Light themes, fonts, layout defaults, @ease/ui (20 components), status items | NOT STARTED | — |
| 3 | OllamaProvider, OpenAICompatProvider, ModelRegistry, HardwareDetector, Setup Wizard | NOT STARTED | — |
| 4 | Agent host, AgentLoop, PlanningLoop, ContextManager, 18 tools, PermissionEngine, store, prompts, IPC | NOT STARTED | — |
| 5 | Agent Panel webview: stream, steps timeline, mentions, slash commands, approvals, diffs, history | NOT STARTED | — |
| 6 | Artifacts: task/plan/walkthrough cards, review pane, anchored comments, policies, live ticking | NOT STARTED | — |
| 7 | Manager window: Inbox, workspaces tree, scheduler, Playground, Ctrl+E round-trip | NOT STARTED | — |
| 8 | Inline AI: FIM autocomplete, Ctrl+I editor/terminal, code actions, Ctrl+L | NOT STARTED | — |
| 9 | Rules, workflows, skills, knowledge, MCP, codebase index, semantic_search | NOT STARTED | — |
| 10 | Browser subagent: Playwright session, 10 tools, allow-list, recordings | NOT STARTED | — |
| 11 | Settings (10 tabs), all states, accessibility, performance measurements | NOT STARTED | — |
| 12 | Brand assets, icon pipeline, Inno installer, portable zip, checksums, notices | NOT STARTED | — |
| 13 | Smoke script, docs (README/SETUP/USER_GUIDE/ARCHITECTURE/TROUBLESHOOTING), final STATUS | NOT STARTED | — |

## Machine Audit (2026-12-16)

- OS: Microsoft Windows 11 Home Single Language, 10.0.26300 (x64)
- RAM: 13.8 GB
- GPU: AMD Radeon 610M (integrated), AdapterRAM 2 GB; nvidia-smi absent
- Hardware tier: le6gb (CPU/iGPU class) — recommended defaults: agent qwen2.5-coder:7b, autocomplete qwen2.5-coder:1.5b, embeddings nomic-embed-text
- Free disk (C:): 179.4 GB
- git 2.49.0.windows.1 (present)
- node v22.15.0 via nvm4w (present; meets >=22 requirement)
- npm 10.9.2 (present)
- pnpm 10.33.2 (present; repo may pin 11 — corepack/packageManager will govern)
- Python 3.13.14 via py launcher (present)
- Visual Studio 2022 Community at C:\Program Files\Microsoft Visual Studio\2022\Community (VC tools workload present per vswhere; Spectre libraries unverified) plus an "18" (VS 2026 generation) install directory
- Inno Setup (iscc): MISSING
- Ollama: MISSING (endpoint 127.0.0.1:11434 unreachable)

## Operating Rules

- Never mark a phase DONE while any acceptance criterion fails; record evidence in STATUS.md.
- Commit after every phase; update PLAN.md, STATUS.md, CHANGELOG.md together.
- Human-only blockers go to HUMAN_TODO.md; work continues on unblocked tasks.
