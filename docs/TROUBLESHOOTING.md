# EASE — Troubleshooting

## Ollama not found

Symptom: The Agent Panel shows "Local model server not running" and the status dot is red.

Diagnosis:
```powershell
Invoke-WebRequest http://127.0.0.1:11434/api/tags
# Should return HTTP 200. If it times out or refuses, Ollama is not running.
```

Fixes:
1. Start Ollama: open the Ollama tray icon or run `ollama serve` in a terminal.
2. If Ollama is not installed, run `winget install --id Ollama.Ollama -e`.
3. If you use a non-default port, update `ease.agent.ollamaUrl` in EASE Settings → Models.

## GPU not used (CPU-only inference)

Symptom: Tokens/second is very slow (< 5 tok/s); `ollama ps` shows CPU backend.

Diagnosis:
```powershell
ollama run qwen2.5-coder:1.5b "say hello" --verbose
# Look for "GPU" in the backend line. If it says "cpu", the GPU is not in use.
```

Fixes for NVIDIA cards:
1. Ensure CUDA drivers are installed: `nvidia-smi` should print GPU info.
2. Update Ollama to the latest version: download from [ollama.com/download](https://ollama.com/download).
3. For AMD/Intel iGPU (like the AMD Radeon 610M on this machine): Ollama uses the CPU path for iGPUs with < 4 GB dedicated VRAM. This is expected. Set `num_ctx` to a smaller value (e.g. 4096) in Settings → Models to reduce memory pressure.

## Model too slow

Symptom: Responses stream at < 3 tok/s; timeouts in the UI.

Fixes:
1. Use a smaller model: qwen2.5-coder:1.5b for autocomplete, qwen2.5-coder:7b for the agent (instead of 14b/32b).
2. Lower the context length: in Settings → Models, set `num_ctx` to 4096 (uses less RAM and is faster on CPU).
3. Use quantized models: add `:q4_K_M` or `:q4_0` tags (e.g. `ollama pull qwen2.5-coder:7b:q4_0`).
4. Close other VRAM-heavy applications while EASE is running.

## Build errors

### `node-gyp rebuild` fails
Symptom: `pnpm install` fails with a gyp error.

Fix: Ensure VS Build Tools with Spectre-mitigated libs are installed. Run the full winget command from SETUP.md item 4. Verify: `gyp info find VS` should print the VS path.

### `pnpmfile.mjs` / `.ts` extension error
Symptom: `Unknown file extension ".ts" for build/npm/pnpm/nativeBuildEnv.ts`.

Fix: You are using an older Node or pnpm. The VS Code 1.150.0 build requires Node 24 and pnpm 12.16.0:
```powershell
nvm install 24.22.3; nvm use 24.22.3
npm install -g pnpm@12.16.0
```

### Spectre libs not found by node-gyp
Symptom: `Unable to find Spectre-mitigated libs`.

Fix: Run the full Visual Studio Build Tools override command from SETUP.md item 4 again, adding the missing Spectre packages to your existing installation.

## Windows SmartScreen warning

This is expected for unsigned installers. Click **More info → Run anyway**. The installer is open-source MIT software; you can audit the source at this repository before running it. To add a code-signing certificate to future builds, see the note in SETUP.md.

## 'ease' command not in PATH

Symptom: Running `ease .` in a terminal gives `command not found`.

Fixes:
1. During installation, enable the task "Add 'ease' command to PATH".
2. Or add it manually:
```powershell
$easePath = Join-Path $env:LOCALAPPDATA 'Programs\EASE'
[Environment]::SetEnvironmentVariable('PATH', $env:PATH + ';' + $easePath, 'User')
```
3. Restart your terminal after changing PATH.
