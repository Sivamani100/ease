# EASE — Changelog

## 2026-12-16 — Phase 0 (skeleton + planning)

- Audited machine: Windows 11 Home 10.0.26300, 13.8 GB RAM, AMD Radeon 610M (2 GB adapter RAM), 179.4 GB free on C:, git 2.49.0, node v22.15.0 (nvm4w), npm 10.9.2, pnpm 10.33.2, Python 3.13.14, VS 2022 Community (+ VC tools workload; Spectre libs unverified), Inno Setup MISSING, Ollama MISSING.
- Classified hardware tier: le6gb → default models qwen2.5-coder:7b (agent), qwen2.5-coder:1.5b (autocomplete), nomic-embed-text (embeddings).
- Created repository skeleton: vscode/, patches/, packages/ease-core (src trees for agent, context, tools, permissions, providers, hardware, store, scheduler, index, rules, workflows, skills, knowledge, mcp, ipc; prompts; tests), extensions/{ease-agent,ease-theme,ease-setup}, webviews/packages/{ui,agent-panel,manager,setup-wizard,settings}, assets/{brand,fonts}, installer/, scripts/, tests/{unit,integration,e2e}, docs/{screens,brand}, reference/screens.
- Wrote PLAN.md (phase checklist + audit), STATUS.md (requirement table with blocked-on-human register), HUMAN_TODO.md (Inno Setup, Ollama + model pulls, VS Spectre libs, node pin note, signing later), docs/UI_SPEC.md (layout regions/spacing/interactions), CHANGELOG.md.
- Initialized git repository with the Phase 0 commit.
