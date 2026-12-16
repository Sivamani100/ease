# EASE — Setup Guide

Step-by-step from a bare Windows 10/11 machine to a working EASE installation.

## 1. Install prerequisites

Run each command in an elevated PowerShell (`Win+X → Windows Terminal (Admin)`):

### Git
```
winget install --id Git.Git -e --source winget
```

### Node.js — via nvm-windows
Download and install [nvm-windows](https://github.com/coreybutler/nvm-windows/releases) (nvm-setup.exe), then:
```
nvm install 24.22.3
nvm use 24.22.3
node -v     # must print v24.22.3
```

### pnpm 12 (required by the VS Code 1.150.0 build)
```
npm install -g pnpm@12.16.0
pnpm -v     # must print 12.16.0
```

### Python 3.11
```
winget install --id Python.Python.3.11 -e --source winget
pip install setuptools
```

### Visual Studio 2026 Build Tools (Spectre-mitigated C++ toolchain)
This exact command installs every component the VS Code native module build requires:
```
winget install --id Microsoft.VisualStudio.BuildTools -e --source winget --override "--add Microsoft.VisualStudio.Component.Windows11SDK.26100 --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre --add Microsoft.VisualStudio.Component.VC.ATL.Spectre --add Microsoft.VisualStudio.Component.VC.ATLMFC.Spectre"
```
If you already have VS 2022 Community, open Visual Studio Installer → Modify → Individual Components and tick the matching Spectre items instead.

### Inno Setup 6 (for building the installer from source)
```
winget install --id JRSoftware.InnoSetup -e --source winget
```

### Ollama (local model runtime)
```
winget install --id Ollama.Ollama -e --source winget
```
Or download from [ollama.com/download](https://ollama.com/download).

Verify it is running:
```
Invoke-WebRequest http://127.0.0.1:11434/api/tags | Select-Object -ExpandProperty StatusCode
# Should print 200
```

## 2. Build EASE from source

```
git clone https://github.com/ease-ide/ease.git
cd ease
# Apply rebranding patch and generate placeholder icons
node scripts/rebrand-product.mjs
node scripts/make-placeholder-ico.mjs
# Install Code-OSS dependencies (takes 5–15 min)
# Requires Node 24 and pnpm 12 on PATH — set by the commands above
cd vscode && pnpm install --frozen-lockfile && cd ..
# Build the agent-core package
cd packages/ease-core && npm install && npm run build && cd ../..
# Full packaging (30–90 min)
powershell -File scripts/build.ps1
```

The installer is at `dist/EASE-Setup-x64-1.150.0.exe`.

## 3. Install the pre-built binary (once available)

Download `EASE-Setup-x64-1.150.0.exe` from [Releases](https://github.com/ease-ide/ease/releases).  
Run it — no admin rights needed.  
If Windows SmartScreen warns, click **More info → Run anyway**.

## 4. First run — Setup Wizard

EASE opens the Setup Wizard automatically. It will:

1. Detect your hardware (RAM, GPU, VRAM, free disk) and recommend models.
2. Check whether Ollama is running on `127.0.0.1:11434`. If not, it offers to open the download page or run `winget install Ollama.Ollama`.
3. Let you choose which models to download (pre-ticked by hardware tier).
4. Download them with live progress bars (you can pause/resume).
5. Test each model — chat, tool calling, tokens/second.
6. Let you pick a theme, optionally import VS Code/VSCodium settings, and set default policies.

You can re-run the wizard any time from **Settings → Models → Run setup wizard**.

## 5. Recommended first models

For this machine (AMD Radeon 610M iGPU, 13.8 GB RAM):

```
ollama pull qwen2.5-coder:7b
ollama pull qwen2.5-coder:1.5b
ollama pull nomic-embed-text
```

## 6. Code-signing note

The installer is currently unsigned. To sign it later with a purchased certificate:
```
signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /a dist\EASE-Setup-x64-1.150.0.exe
```
