// Phase 1 rebrand: rewrites vscode/product.json to EASE values, scrubs Microsoft
// endpoints/branding keys, and writes fresh win GUIDs into patches/guids.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const productPath = resolve(root, 'vscode/product.json');
const patchesDir = resolve(root, 'patches');
if (!existsSync(productPath)) throw new Error('vscode/product.json missing — clone first');
mkdirSync(patchesDir, { recursive: true });

const guidsPath = resolve(patchesDir, 'guids.json');
const guids = existsSync(guidsPath)
  ? JSON.parse(readFileSync(guidsPath, 'utf8'))
  : {
      win32AppId: `{${randomUUID().toUpperCase()}}`,
      win32x64AppId: `{${randomUUID().toUpperCase()}}`,
      win32UserAppId: `{${randomUUID().toUpperCase()}}`,
      win32x64UserAppId: `{${randomUUID().toUpperCase()}}`
    };
writeFileSync(guidsPath, JSON.stringify(guids, null, 2) + '\n');

const product = JSON.parse(readFileSync(productPath, 'utf8'));

// --- EASE identity ---
product.nameShort = 'EASE';
product.nameLong = 'EASE';
product.applicationName = 'ease';
product.dataFolderName = '.ease';
product.sharedDataFolderName = '.ease-shared';
product.win32MutexName = 'easeeasemutex';
product.win32DirName = 'EASE';
product.win32NameVersion = 'EASE';
product.win32RegValueName = 'EASE';
product.win32ShellNameShort = 'E&ASE';
product.win32TunnelServiceMutex = 'ease-tunnelservice';
product.win32TunnelMutex = 'ease-tunnel';
product.win32AppId = guids.win32AppId;
product.win32x64AppId = guids.win32x64AppId;
product.win32UserAppId = guids.win32UserAppId;
product.win32x64UserAppId = guids.win32x64UserAppId;
product.win32arm64AppId = `{${randomUUID().toUpperCase()}}`;
product.win32arm64UserAppId = `{${randomUUID().toUpperCase()}}`;
product.win32AppUserModelId = 'dev.ease.EASE';
product.darwinBundleIdentifier = 'dev.ease.EASE';
product.linuxDesktopName = 'dev.ease.EASE';
product.linuxIconName = 'ease';
product.urlProtocol = 'ease';
product.serverApplicationName = 'ease-server';
product.serverDataFolderName = '.ease-server';
product.tunnelApplicationName = 'ease-tunnel';
product.win32IconPath = 'resources/win32/code.ico';
product.licenseName = 'MIT';
product.licenseUrl = 'https://github.com/ease-ide/ease/blob/main/LICENSE.md';
product.serverLicenseUrl = product.licenseUrl;
product.licenseFileName = 'LICENSE.txt';

// --- Docs / issue links point at the EASE repo (no aka.ms / microsoft.com) ---
product.reportIssueUrl = 'https://github.com/ease-ide/ease/issues/new';
product.documentationUrl = 'https://github.com/ease-ide/ease/blob/main/README.md';
product.releaseNotesUrl = 'https://github.com/ease-ide/ease/releases';
product.keyboardShortcutsUrlMac = 'https://github.com/ease-ide/ease/blob/main/docs/keybindings-macos.md';
product.keyboardShortcutsUrlLinux = 'https://github.com/ease-ide/ease/blob/main/docs/keybindings-linux.md';
product.keyboardShortcutsUrlWin = 'https://github.com/ease-ide/ease/blob/main/docs/keybindings-windows.md';
product.introductoryVideosUrl = '';
product.tipsAndTricksUrl = '';
product.newsletterSignupUrl = '';

// --- Telemetry / crash / updates / Microsoft services: off or removed ---
product.enableTelemetry = false;
product.enableCrashReporter = false;
product.crashReporter = { uploadToMicrosoft: false };
product.telemetryEndpoint = undefined;
product.updateUrl = undefined;
product.quality = undefined;
product.commit = undefined;
product.msftInternalDomains = undefined;
product.aiConfig = undefined;
product['editSessions'] = { enabled: false };
product.configurationSync = { enabled: false };
product.feedback = undefined;
product.defaultChatAgent = undefined;
product.agentsTelemetryAppName = undefined;
product.webviewContentExternalBaseUrlTemplate = '';

// --- Extension gallery: Open VSX only ---
product.extensionsGallery = {
  serviceUrl: 'https://open-vsx.org/vscode/gallery',
  itemUrl: 'https://open-vsx.org/vscode/item',
  resourceUrlTemplate: 'https://open-vsx.org/vscode/unpkg/{publisher}/{name}/{version}/{path}',
  controlUrl: '',
  recommendationsUrl: ''
};
product.extensionRecommendations = {};
product.keymapExtensionTips = [];

writeFileSync(productPath, JSON.stringify(product, null, '\t') + '\n');
console.log('product.json rebranded to EASE');

// Endpoint scrub across likely config surfaces (source-wide scrub happens at patch time).
const scrubTargets = ['vscode/package.json'];
for (const rel of scrubTargets) {
  const p = resolve(root, rel);
  if (!existsSync(p)) continue;
  let s = readFileSync(p, 'utf8');
  const before = s;
  s = s
    .replace(/https:\/\/update\.code\.visualstudio\.com\//g, '')
    .replace(/https:\/\/marketplace\.visualstudio\.com\/_apis\/public\/gallery/g, 'https://open-vsx.org/vscode/gallery')
    .replace(/https:\/\/www\.visualstudio\.com\/_apis\/public\/gallery/g, 'https://open-vsx.org/vscode/gallery');
  if (s !== before) { writeFileSync(p, s); console.log(`scrubbed endpoints in ${rel}`); }
}

// Capture patches for every modified file.
const files = ['product.json', 'package.json'];
for (const f of files) {
  const r = spawnSync('git', ['-C', resolve(root, 'vscode'), 'diff', '--', f], { encoding: 'utf8' });
  if (r.stdout && r.stdout.trim().length) {
    const name = f === 'product.json' ? '0001-product-json-rebrand.patch' : '0002-package-json-endpoints.patch';
    writeFileSync(resolve(patchesDir, name), r.stdout);
    console.log(`captured ${name}`);
  }
}
