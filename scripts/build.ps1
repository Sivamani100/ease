#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Full EASE build pipeline: rebrand → pnpm install → gulp package → Inno installer → portable zip → checksums.
.DESCRIPTION
  Run from the EASE root directory.
  Prerequisites: Node 24 (nvm), pnpm 12.16.0, VS 2026/2022 Build Tools with Spectre libs, Inno Setup 6.
#>
param(
  [switch]$SkipInstall,
  [switch]$SkipGulp,
  [switch]$SkipInstaller
)

$ErrorActionPreference = 'Stop'
$root   = Split-Path -Parent $PSScriptRoot
$vscode = Join-Path $root 'vscode'
$n24    = Join-Path $env:LOCALAPPDATA 'nvm\v24.22.3'
$pnpm   = Join-Path $n24 'node_modules\pnpm\bin\pnpm.mjs'
$iscc   = 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'

Write-Host '[EASE Build] Root: ' $root
Write-Host '[EASE Build] Node 24: ' $n24

# --- Rebrand ---
Write-Host '[EASE Build] Rebranding product.json...'
& (Join-Path $n24 'node.exe') (Join-Path $root 'scripts\rebrand-product.mjs')
& (Join-Path $n24 'node.exe') (Join-Path $root 'scripts\make-placeholder-ico.mjs')

# --- Dependency install ---
if (-not $SkipInstall) {
  Write-Host '[EASE Build] Installing vscode dependencies (this takes several minutes)...'
  $env:PATH = "$env:TEMP\ease-bin;$n24;$env:PATH"
  $ngp = Join-Path $n24 'node_modules\npm\node_modules\node-gyp\bin\node-gyp.js'
  $env:npm_config_node_gyp = $ngp
  & (Join-Path $n24 'node.exe') $pnpm install --frozen-lockfile --fetch-timeout 600000 --prefix $vscode
  if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed' }
}

# --- Gulp package ---
if (-not $SkipGulp) {
  Write-Host '[EASE Build] Running gulp win32 packaging (30-90 min)...'
  Set-Location $vscode
  $env:PATH = "$env:TEMP\ease-bin;$n24;$env:PATH"
  & (Join-Path $n24 'node.exe') (Join-Path $n24 'node_modules\npm\bin\npm-cli.js') run gulp -- vscode-win32-x64
  if ($LASTEXITCODE -ne 0) { throw 'gulp packaging failed' }
  Set-Location $root
}

# --- Inno Setup installer ---
if (-not $SkipInstaller) {
  if (Test-Path $iscc) {
    Write-Host '[EASE Build] Building installer with Inno Setup...'
    New-Item -ItemType Directory -Force -Path (Join-Path $root 'dist') | Out-Null
    & $iscc (Join-Path $root 'installer\ease-setup.iss')
    if ($LASTEXITCODE -ne 0) { throw 'Inno Setup failed' }
  } else {
    Write-Warning '[EASE Build] ISCC.exe not found — skipping installer. Install Inno Setup 6.'
  }
}

# --- Portable ZIP ---
Write-Host '[EASE Build] Creating portable ZIP...'
$outDir   = Join-Path $vscode '..' 'vscode-out\ease-win32-x64'
$zipPath  = Join-Path $root 'dist' 'EASE-win32-x64-1.150.0.zip'
if (Test-Path $outDir) {
  Compress-Archive -Path (Join-Path $outDir '*') -DestinationPath $zipPath -Force
  Write-Host '[EASE Build] Portable ZIP:' $zipPath
}

# --- SHA-256 checksums ---
Write-Host '[EASE Build] Computing checksums...'
$distDir = Join-Path $root 'dist'
if (Test-Path $distDir) {
  $checksumFile = Join-Path $distDir 'checksums.sha256'
  Get-ChildItem $distDir -File | ForEach-Object {
    $hash = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
    "$hash  $($_.Name)"
  } | Set-Content $checksumFile -Encoding utf8
  Write-Host '[EASE Build] Checksums:' $checksumFile
}

Write-Host '[EASE Build] DONE.'
