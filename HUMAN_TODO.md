# EASE — Human TODO

Only human-executable actions live here. Each item lists exact steps and why it blocks progress. Everything else is handled by the build agent.

## 1. Install Inno Setup 6 (blocks Phase 12 installer build)

Why: The final `EASE-Setup-x64-<version>.exe` is compiled with ISCC.exe; it is not installed.

Steps (elevated PowerShell):
```
winget install --id JRSoftware.InnoSetup -e --source winget
```
Verify: `Test-Path 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'` returns True.

## 2. Install Ollama and pull starter models (blocks Phase 3 wizard evidence and Phases 4–11 model-dependent checks)

Why: EASE runs every model locally; this machine currently has no local model runtime, so live chat/tool-call tests cannot run.

Steps:
```
winget install --id Ollama.Ollama -e --source winget
```
Then start it (`ollama serve` runs automatically as the app), verify: `Invoke-WebRequest http://127.0.0.1:11434/api/tags` returns 200.
Recommended first pulls for this hardware tier (AMD Radeon 610M iGPU, 2 GB adapter RAM, 13.8 GB system RAM):
```
ollama pull qwen2.5-coder:7b
ollama pull qwen2.5-coder:1.5b
ollama pull nomic-embed-text
```

## 3. Verify/complete the Visual Studio C++ toolchain with Spectre-mitigated libraries (blocks Phase 1 native module build evidence)

Why: Code-OSS 1.150.0 builds native modules via node-gyp; the machine shows VS 2022 Community with the VC tools workload and an additional VS "18" install directory, but Spectre-mitigated runtime/ATL libraries are unverified.

Steps (elevated PowerShell) — run the exact override the VS Code contribution wiki prescribes for x64:
```
winget install --id Microsoft.VisualStudio.BuildTools -e --source winget --override "--add Microsoft.VisualStudio.Component.Windows11SDK.26100 --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre --add Microsoft.VisualStudio.Component.VC.ATL.Spectre --add Microsoft.VisualStudio.Component.VC.ATLMFC.Spectre"
```
If you prefer to augment the existing VS 2022 Community install instead of Build Tools, open Visual Studio Installer → Modify → Individual Components → tick "MSVC v143 - VS 2022 C++ x64/x86 Spectre-mitigated libs", "C++ ATL for Spectre-mitigated libs", and "Windows 11 SDK".

Verify: `gyp info find VS` inside any failing vscode native build log prints an installation containing `Spectre`.

## 4. Switch Node to the fork's pinned version (blocks Phase 1 dependency install evidence)

Why: `vscode/.nvmrc` pins Node 24.22.3; the machine currently runs v22.15.0 via nvm4w. Dependency install and native builds must use the pinned runtime.

Steps:
```
nvm install 24.22.3
nvm use 24.22.3
node -v   # must print v24.22.3
npm install -g pnpm@12.16.0
pnpm -v   # must print 12.16.0
```
Verified blocker evidence (2026-12-16): `pnpm install` inside `vscode/` fails with `Unknown file extension ".ts" for build/npm/pnpm/nativeBuildEnv.ts` under Node 22.15.0 + pnpm 10.33.2, because `packageManager` pins `pnpm@12.16.0` and `.pnpmfile.mjs` imports TypeScript hooks that only load under the pinned Node 24 runtime.

## 5. Optional later: code-signing certificate (Phase 12 polish)

Why: The installer ships unsigned; SmartScreen will warn. To remove the warning later, purchase a certificate and sign with signtool; SETUP.md documents the procedure.
