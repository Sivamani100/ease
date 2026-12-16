# EASE — Status

Legend: DONE (evidence linked) · PARTIAL (work exists, evidence incomplete) · NOT DONE.

| # | Requirement / Acceptance criterion | Status | Evidence |
|---|---|---|---|
| 1 | Phase 0 docs exist and are non-empty (PLAN/STATUS/HUMAN_TODO/docs/UI_SPEC.md) | DONE | All four files created 2026-12-16; UI_SPEC.md ~2.9 KB, PLAN.md ~3.2 KB, STATUS.md ~6 KB, HUMAN_TODO.md ~2.7 KB |
| 1 | HUMAN_TODO.md contains full VS Build Tools winget override with every Spectre flag | DONE | HUMAN_TODO.md item 3 carries the full override string (Windows11SDK.26100, VCTools, VC.Runtimes.x86.x64.Spectre, VC.ATL.Spectre, VC.ATLMFC.Spectre) |
| 1 | git initial commit exists with clean tree | DONE | Commit b0541a8; `git status --porcelain` count 0 |
| 1 | STATUS.md lists all fourteen phases with criteria NOT DONE | DONE | This table |
| 2 | Clone microsoft/vscode tag 1.150.0 into vscode/ | NOT DONE | — |
| 2 | product.json rebrand + Open VSX + telemetry removal applied | NOT DONE | — |
| 2 | Windows x64 build exits 0; window/About/taskbar show EASE | NOT DONE | Blocked on toolchain verification |
| 2 | Built JS contains zero Microsoft endpoint references | NOT DONE | — |
| 2 | patches/ contains ≥1 patch; apply-patches script exists | NOT DONE | — |
| 2 | Property P1 patch replay idempotence test passes | NOT DONE | — |
| 3 | EASE Dark/Light themes install and apply token palettes | NOT DONE | — |
| 3 | Default layout opens Agent Panel right at 400px | NOT DONE | — |
| 3 | All twenty @ease/ui components pass snapshots in both themes | NOT DONE | — |
| 3 | Model pill + agent status items visible | NOT DONE | — |
| 3 | Screenshots saved under docs/screens/ | NOT DONE | — |
| 4 | OllamaProvider endpoints + streaming + errors unit-tested | NOT DONE | — |
| 4 | HardwareDetector tiers unit-tested for all five tiers | NOT DONE | — |
| 4 | Wizard downloads qwen2.5-coder:1.5b and passes chat/tool tests with tok/s | NOT DONE | Blocked: Ollama not installed |
| 4 | Offline state shows and recovers when runtime starts | NOT DONE | Blocked: Ollama not installed |
| 4 | Property P2 tier monotonicity test passes | NOT DONE | — |
| 5 | Headless CLI completes create-file scripted task | NOT DONE | Blocked: no local model runtime |
| 5 | Headless CLI completes fix-failing-test scripted task | NOT DONE | Blocked: no local model runtime |
| 5 | Headless CLI completes rename-function scripted task | NOT DONE | Blocked: no local model runtime |
| 5 | Unit tests for all eighteen tools pass | NOT DONE | — |
| 5 | Permission engine rule-matrix tests pass | NOT DONE | — |
| 5 | Crash-restart resume works | NOT DONE | — |
| 5 | Properties P3–P6 tests pass | NOT DONE | — |
| 6 | Panel e2e: streamed response renders | NOT DONE | — |
| 6 | Panel e2e: approval card Run executes command | NOT DONE | — |
| 6 | Panel e2e: diff card Accept updates file | NOT DONE | — |
| 6 | Panel e2e: Revert to here restores checkpoint | NOT DONE | — |
| 6 | Panel e2e: history lists prior conversations | NOT DONE | — |
| 7 | Planning run emits task.md + implementation_plan.md cards | NOT DONE | Blocked: model runtime |
| 7 | Review pane renders artifact with Raw toggle and version | NOT DONE | — |
| 7 | Comment → submit → revision resolves comment | NOT DONE | Blocked: model runtime |
| 7 | Approve → live ticking → walkthrough.md created | NOT DONE | Blocked: model runtime |
| 7 | Properties P7–P8 tests pass | NOT DONE | — |
| 8 | Ctrl+E round-trips Editor ⇄ Manager | NOT DONE | — |
| 8 | Two conversations queue with concurrency one | NOT DONE | Blocked: model runtime |
| 8 | Inbox shows approval and resolves it | NOT DONE | Blocked: model runtime |
| 8 | Open in Editor opens workspace | NOT DONE | — |
| 8 | Property P9 scheduler invariant test passes | NOT DONE | — |
| 9 | Autocomplete within latency budget; silent >1.5s skip | NOT DONE | Blocked: model runtime |
| 9 | Ctrl+I inline diff Accept updates file | NOT DONE | Blocked: model runtime |
| 9 | Code action pre-fills panel; Ctrl+L sends chip | NOT DONE | — |
| 9 | Property P10 FIM windowing bounds test passes | NOT DONE | — |
| 10 | Workspace rule changes agent behavior in test | NOT DONE | Blocked: model runtime |
| 10 | Slash workflow runs; skill auto-loads | NOT DONE | Blocked: model runtime |
| 10 | MCP stdio tool callable | NOT DONE | — |
| 10 | semantic_search relevant on 10-file sample | NOT DONE | Blocked: model runtime |
| 10 | Phase 9 unit suites pass incl. Property P11 | NOT DONE | — |
| 11 | Browser subagent integration: form flow verified | NOT DONE | Blocked: model runtime |
| 11 | Screenshot + .webm artifacts produced | NOT DONE | Blocked: model runtime |
| 11 | Injected UI bug reported | NOT DONE | Blocked: model runtime |
| 11 | Property P12 allow-list totality test passes | NOT DONE | — |
| 12 | Settings ten tabs implemented | NOT DONE | — |
| 12 | All panels' empty/loading/error/offline states designed | NOT DONE | — |
| 12 | axe-core zero critical violations | NOT DONE | — |
| 12 | POLISH_CHECKLIST.md records measured targets | NOT DONE | — |
| 13 | make-icons.mjs outputs verified dimensions | NOT DONE | — |
| 13 | EASE-Setup-x64-<version>.exe + checksums exist | NOT DONE | Blocked: Inno Setup missing |
| 13 | Clean-profile install/uninstall evidence recorded | NOT DONE | Blocked: installer missing |
| 14 | ThirdPartyNotices.txt complete | NOT DONE | — |
| 14 | scripts/smoke.ps1 prints PASS | NOT DONE | Blocked: installer + model runtime |
| 14 | Full unit/integration/e2e suites green | NOT DONE | — |
| 14 | Final STATUS.md evidence table complete | NOT DONE | — |

## Blocked-on-human register

- Ollama runtime absent → Blocks Phase 3 wizard evidence, Phases 4–7/9–11 model-dependent acceptance checks. Workaround: implement and unit-test all components against mock providers now.
- Inno Setup absent → Blocks Phase 12 installer build evidence. Scripts are authored now.
- VS Build Toolchain Spectre libraries unverified → Blocks Phase 1 native module build evidence.
