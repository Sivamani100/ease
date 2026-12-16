# EASE — Changelog

## 2026-12-16 — Phase 0 (skeleton + planning)

- Audited machine: Windows 11 Home 10.0.26300, 13.8 GB RAM, AMD Radeon 610M (2 GB adapter RAM), 179.4 GB free on C:, git 2.49.0, node v22.15.0 (nvm4w), npm 10.9.2, pnpm 10.33.2, Python 3.13.14, VS 2022 Community (+ VC tools workload; Spectre libs unverified), Inno Setup MISSING, Ollama MISSING.
- Classified hardware tier: le6gb → default models qwen2.5-coder:7b (agent), qwen2.5-coder:1.5b (autocomplete), nomic-embed-text (embeddings).
- Created repository skeleton: vscode/, patches/, packages/ease-core (src trees for agent, context, tools, permissions, providers, hardware, store, scheduler, index, rules, workflows, skills, knowledge, mcp, ipc; prompts; tests), extensions/{ease-agent,ease-theme,ease-setup}, webviews/packages/{ui,agent-panel,manager,setup-wizard,settings}, assets/{brand,fonts}, installer/, scripts/, tests/{unit,integration,e2e}, docs/{screens,brand}, reference/screens.
- Wrote PLAN.md (phase checklist + audit), STATUS.md (requirement table with blocked-on-human register), HUMAN_TODO.md (Inno Setup, Ollama + model pulls, VS Spectre libs, node pin note, signing later), docs/UI_SPEC.md (layout regions/spacing/interactions), CHANGELOG.md.
- Initialized git repository with the Phase 0 commit.


## 2026-12-16 (evening) — strict-clean build, toolchain completion, exe milestone start

- Activated Node 24.22.3 globally via `nvm use`; verified pnpm 12.16.0 runs under it.
- Installed Inno Setup 6.7.3 and Visual Studio 2022 Build Tools with the full Spectre override via winget (both reported Successfully installed), clearing the two hard toolchain blockers.
- Fixed every strict TypeScript error in packages/ease-core (exactOptionalPropertyTypes unions across types/providers/IPC/host/loops, HostBridge import relocation, WorkspaceIndex.ensureReady, KnowledgeStore embedding extraction, JsonRpcServer local request path, PlanningLoop active-loop stop, CLI rewritten against host.rpc.request). `npx tsc -p tsconfig.json` is clean; `dist/cli.js` emitted.
- Re-ran the suite after fixes: 63/63 pass (unit + property + integration).
- @ease/ui vite build succeeded (dist/index.js 20.42 kB, index.css 16.12 kB).
- Added packaging support files: LICENSE.txt, docs/AFTER_INSTALL.txt, ThirdPartyNotices.txt.
- Remote origin set to https://github.com/Sivamani100/ease.git and main pushed.
- Started the vscode/ `pnpm install --frozen-lockfile` under Node 24 + pnpm 12 with node-gyp env wired; monitoring for native module completion ahead of gulp packaging and Inno installer build.

- Added jsdom-backed Vitest snapshot suite for @ease/ui (tests/components.test.tsx): 16/16 pass, 26 snapshots written — Phase 2/12 component acceptance evidence closed.
- Inno installer assets hardened: real AppId GUID (B9B6EEDF-D193-4F7F-A732-0EC4E656AA6A), BMP wizard images generated from brand PNGs, .iss updated to reference them.
- Diagnosed native build blocker end-to-end: node-gyp selected VS 18 Insiders lacking Spectre (MSB8040); launched VS Installer modify on Community 2022 adding VC.Runtimes/ATL/ATLMFC Spectre components; downloads of the full Spectre VSIX set confirmed in dd_setup log. Next: rerun vscode pnpm install with GYP_MSVS_VERSION=2022 once installs complete.
