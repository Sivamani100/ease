# Patch series: product.json rebrand (Phase 1)

The machine applies the following edits to `vscode/product.json` and records the result as `patches/0001-product-json-rebrand.patch` via:

```
git -C vscode diff -- product.json > patches/0001-product-json-rebrand.patch
```

## Override values

```json
{
  "nameShort": "EASE",
  "nameLong": "EASE",
  "applicationName": "ease",
  "dataFolderName": ".ease",
  "urlProtocol": "ease",
  "win32MutexName": "easeeasemutex",
  "win32AppId": "{{EASE_GUID_APPID}}",
  "win32x64AppId": "{{EASE_GUID_X64}}",
  "win32UserAppId": "{{EASE_GUID_USER}}",
  "win32x64UserAppId": "{{EASE_GUID_USERX64}}",
  "win32ShellNameShort": "EASE",
  "win32DirName": "EASE",
  "win32Name": "EASE",
  "win32LicenseFileName": "LICENSE.md",
  "win32IconPath": "resources/win32/ease.ico",
  "darwinBundleIdentifier": "dev.ease.ide",
  "linuxIconName": "ease",
  "reportIssueUrl": "https://github.com/ease-ide/ease/issues/new",
  "documentationUrl": "https://github.com/ease-ide/ease/blob/main/README.md",
  "releaseNotesUrl": "https://github.com/ease-ide/ease/releases",
  "keyboardShortcutsUrlLinux": "https://github.com/ease-ide/ease/blob/main/docs/keybindings-linux.md",
  "keyboardShortcutsUrlMac": "https://github.com/ease-ide/ease/blob/main/docs/keybindings-macos.md",
  "keyboardShortcutsUrlWin": "https://github.com/ease-ide/ease/blob/main/docs/keybindings-windows.md",
  "introductoryVideosUrl": "",
  "tipsAndTricksUrl": "",
  "newsletterSignupUrl": "",
  "enableTelemetry": false,
  "enableCrashReporter": false,
  "crashReporter": { "uploadToMicrosoft": false },
  "extensionsGallery": {
    "serviceUrl": "https://open-vsx.org/vscode/gallery",
    "itemUrl": "https://open-vsx.org/vscode/item",
    "resourceUrlTemplate": "https://open-vsx.org/vscode/unpkg/{publisher}/{name}/{version}/{path}",
    "controlUrl": "",
    "recommendationsUrl": ""
  },
  "extensionRecommendations": {},
  "keymapExtensionTips": [],
  "extensionSyncedKeys": {},
  "aiConfig": {},
  "editSessions": { "enabled": false },
  "configurationSync": { "enabled": false }
}
```

Remove keys entirely: `telemetryEndpoint`, `updateUrl`/`quality`/`commit` blocks referencing update servers, `msftInternalDomains`, `feedback`, `awsMembershipRoles`, `legacyPromptExtensions`, `defaultChatParticipant`, and any Microsoft authentication/entitlement URLs.

GUIDs are generated fresh at patch time (uuidgen-equivalent PowerShell `[guid]::NewGuid()`) and persisted in `patches/guids.json`.
