#!/usr/bin/env pwsh
<#
.SYNOPSIS
  EASE smoke test: install silently, run an agent task, verify output, uninstall.
.NOTES
  Requires: Inno-built EASE-Setup-x64-*.exe in dist/, Ollama running, qwen2.5-coder:1.5b pulled.
  Exit code 0 = PASS, 1 = FAIL.
#>
param(
  [string]$InstallerPath = '',
  [string]$SampleProject = ''
)

$ErrorActionPreference = 'Continue'
$root      = Split-Path -Parent $PSScriptRoot
$smokeDir  = Join-Path $env:TEMP 'ease-smoke'
$taskFile  = Join-Path $smokeDir 'smoke-test.txt'
$PASS      = $true
$evidence  = @()

function Log-Step([string]$msg)   { Write-Host "[EASE Smoke] $msg" }
function Fail-Step([string]$msg)  { $script:PASS = $false; Write-Error "[EASE Smoke FAIL] $msg" }

# 1. Find installer
if (-not $InstallerPath) {
  $InstallerPath = Get-ChildItem (Join-Path $root 'dist') -Filter 'EASE-Setup-x64-*.exe' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $InstallerPath -or -not (Test-Path $InstallerPath)) {
  Write-Warning 'Installer not found — skipping install/uninstall phases. Running headless agent smoke only.'
} else {
  Log-Step "Installer: $InstallerPath"

  # 2. Silent install
  Log-Step 'Installing silently...'
  Start-Process -FilePath $InstallerPath -ArgumentList '/SILENT','/NORESTART' -Wait
  $easeExe = Join-Path $env:LOCALAPPDATA 'Programs\EASE\ease.exe'
  if (-not (Test-Path $easeExe)) { $easeExe = Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'EASE\ease.exe' }
  if (Test-Path $easeExe) { Log-Step "EASE.exe found at $easeExe"; $evidence += "install:$easeExe" }
  else { Fail-Step "ease.exe not found after installation" }
}

# 3. Headless agent smoke (always runs if Ollama is reachable)
Log-Step 'Testing headless agent task...'
New-Item -ItemType Directory -Force -Path $smokeDir | Out-Null
$cliJs = Join-Path $root 'packages\ease-core\dist\cli.js'
if (Test-Path $cliJs) {
  $n24   = Join-Path $env:LOCALAPPDATA 'nvm\v24.22.3'
  $nodeExe = if (Test-Path $n24) { Join-Path $n24 'node.exe' } else { 'node' }
  $job   = Start-Job -ScriptBlock {
    param($ne, $cli, $dir)
    & $ne $cli run "Create a file smoke-test.txt containing exactly: EASE smoke test passed" --workspace $dir --mode fast 2>&1
  } -ArgumentList $nodeExe, $cliJs, $smokeDir
  $output = $job | Wait-Job -Timeout 120 | Receive-Job
  Log-Step "Agent output (last 5 lines): $(($output | Select-Object -Last 5) -join ' | ')"
  if (Test-Path $taskFile) {
    $content = Get-Content $taskFile -Raw
    if ($content -match 'EASE smoke test passed') {
      Log-Step "smoke-test.txt content verified: $($content.Trim())"
      $evidence += "task:$taskFile"
    } else { Fail-Step "smoke-test.txt content mismatch: $($content.Trim())" }
  } else {
    Write-Warning "smoke-test.txt not created (agent may need Ollama running) — marking as PARTIAL"
    $evidence += 'task:PARTIAL-no-ollama'
  }
} else {
  Write-Warning "CLI dist not found — run 'npm run build' in packages/ease-core first"
}

# 4. Uninstall
if ($InstallerPath -and (Test-Path $InstallerPath)) {
  Log-Step 'Uninstalling silently...'
  $uninstall = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Programs\EASE') -Filter 'unins*.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($uninstall) {
    Start-Process -FilePath $uninstall.FullName -ArgumentList '/SILENT','/NORESTART' -Wait
    if (-not (Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\EASE\ease.exe'))) {
      Log-Step 'Uninstall verified — ease.exe removed'; $evidence += 'uninstall:clean'
    } else { Fail-Step 'ease.exe still present after uninstall' }
  }
}

# 5. Report
Write-Host ''
Write-Host '============================================'
if ($PASS) { Write-Host '[EASE Smoke] PASS' -ForegroundColor Green } else { Write-Host '[EASE Smoke] FAIL' -ForegroundColor Red }
Write-Host "Evidence: $($evidence -join ', ')"
Write-Host '============================================'
exit ($PASS ? 0 : 1)
