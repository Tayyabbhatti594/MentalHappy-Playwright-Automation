# WebM Video Player Setup — VS Code Click-to-Open

One-click playback of Playwright `.webm` test recordings inside VS Code.
Clicking any `.webm` file in the Explorer opens it in the system browser automatically.

---

## How It Works

1. VS Code extension intercepts any `.webm` file click
2. Extension starts a local HTTP server on port `9877`
3. Extension calls `vscode.env.openExternal()` — opens system browser (Edge/Chrome)
4. Video plays with full controls (play, pause, seek, volume)

> VS Code's internal webview cannot decode VP8/VP9 codec. System browser (Edge/Chrome) supports it natively.

---

## Setup on a New Machine

Paste this prompt into Claude Code on the target machine:

```
Set up a one-click WebM video player for Playwright test recordings. Do exactly the following:

1. Create the VS Code extension at:
   C:\Users\<USERNAME>\.vscode\extensions\local.playwright-video-player-0.0.1\package.json
   C:\Users\<USERNAME>\.vscode\extensions\local.playwright-video-player-0.0.1\extension.js

   Replace <USERNAME> with the actual Windows username on this machine.

2. package.json content:
{
  "name": "playwright-video-player",
  "displayName": "Playwright Video Player",
  "description": "Click any .webm file to play it in the system browser",
  "version": "0.0.1",
  "publisher": "local",
  "engines": { "vscode": "^1.74.0" },
  "activationEvents": [],
  "main": "./extension.js",
  "contributes": {
    "customEditors": [
      {
        "viewType": "playwright.videoPlayer",
        "displayName": "Video Player",
        "selector": [{ "filenamePattern": "*.webm" }],
        "priority": "default"
      }
    ]
  }
}

3. extension.js content:
'use strict';
const vscode = require('vscode');
const http   = require('http');
const fs     = require('fs');
const path   = require('path');

let _server = null;
let _port   = null;

function getServer() {
  if (_server) return Promise.resolve(_port);
  return new Promise((resolve) => {
    let port = 9877;
    const server = http.createServer((req, res) => {
      try {
        const parsed = new URL(req.url, 'http://127.0.0.1');
        const file   = parsed.searchParams.get('f');
        if (parsed.pathname === '/video') {
          if (!file || !fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
          const stat  = fs.statSync(file);
          const range = req.headers.range;
          if (range) {
            const [s, e] = range.replace(/bytes=/, '').split('-');
            const start  = parseInt(s, 10);
            const end    = e ? parseInt(e, 10) : stat.size - 1;
            res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Content-Type': 'video/webm' });
            fs.createReadStream(file, { start, end }).pipe(res);
          } else {
            res.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' });
            fs.createReadStream(file).pipe(res);
          }
        } else {
          if (!file) { res.writeHead(400); return res.end('Missing ?f='); }
          const fileName = path.basename(file);
          const videoSrc = `/video?f=${encodeURIComponent(file)}`;
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>${fileName}</title><style>*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}body{background:#1e1e1e;font-family:'Segoe UI',system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh;padding:16px;gap:10px}header{width:100%;max-width:1280px;display:flex;align-items:center;gap:10px;padding-bottom:12px;border-bottom:1px solid #2d2d2d}.badge{background:#0078d4;color:#fff;font-size:10px;font-weight:700;padding:2px 8px;border-radius:3px;text-transform:uppercase;flex-shrink:0}h1{font-size:13px;font-weight:400;color:#9cdcfe;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}video{width:100%;max-width:1280px;background:#000;border:1px solid #3a3a3a;border-radius:4px;display:block}footer{width:100%;max-width:1280px;font-size:11px;color:#4a4a4a;font-family:Consolas,monospace}</style></head><body><header><span class="badge">Playwright</span><h1>${fileName}</h1></header><video controls autoplay><source src="${videoSrc}" type="video/webm"></video><footer>${file}</footer></body></html>`);
        }
      } catch { res.writeHead(500); res.end('Error'); }
    });
    server.on('error', () => { port++; server.listen(port, '127.0.0.1'); });
    server.listen(port, '127.0.0.1', () => { _server = server; _port = port; resolve(port); });
  });
}

class VideoPlayerProvider {
  static viewType = 'playwright.videoPlayer';
  openCustomDocument(uri) { return { uri, dispose: () => {} }; }
  async resolveCustomEditor(document, webviewPanel) {
    const port     = await getServer();
    const filePath = document.uri.fsPath;
    const fileName = path.basename(filePath);
    const pageUrl  = `http://127.0.0.1:${port}/?f=${encodeURIComponent(filePath)}`;
    await vscode.env.openExternal(vscode.Uri.parse(pageUrl));
    webviewPanel.webview.options = { enableScripts: false };
    webviewPanel.webview.html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{background:#1e1e1e;font-family:'Segoe UI',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;gap:10px}.badge{background:#0078d4;color:#fff;font-size:10px;font-weight:700;padding:3px 10px;border-radius:3px;text-transform:uppercase}.msg{font-size:13px;color:#9cdcfe}.file{font-size:11px;color:#4a4a4a;font-family:Consolas,monospace}</style></head><body><span class="badge">Playwright</span><p class="msg">Video opened in browser ↗</p><p class="file">${fileName}</p></body></html>`;
  }
}

function activate(context) {
  context.subscriptions.push(vscode.window.registerCustomEditorProvider(VideoPlayerProvider.viewType, new VideoPlayerProvider(), { supportsMultipleEditorsPerDocument: true }));
  context.subscriptions.push({ dispose() { if (_server) { _server.close(); _server = null; } } });
}
function deactivate() { if (_server) { _server.close(); _server = null; } }
module.exports = { activate, deactivate };

4. Create .vscode/settings.json in the project root:
{ "workbench.editorAssociations": { "*.webm": "playwright.videoPlayer" } }

5. Reload VS Code: Ctrl+Shift+P → Reload Window → Enter

After reload, clicking any .webm file in the Explorer opens the video in the system browser automatically.
```

---

## Files Created on This Machine

| Location | Purpose |
|----------|---------|
| `C:\Users\PK\.vscode\extensions\local.playwright-video-player-0.0.1\` | VS Code extension (global, per user) |
| `.vscode\settings.json` | Associates `.webm` with the extension (project-level) |
| `scripts\open-video.js` | Terminal fallback: `npm run video` |

## npm Scripts (terminal fallback)

```powershell
npm run video              # auto-opens latest .webm in test-results/
npm run video:path         # open a specific file path
```

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Binary file error on click | Check `.vscode/settings.json` has `"*.webm": "playwright.videoPlayer"` |
| Extension not activating | `Ctrl+Shift+P` → Reload Window |
| Video not playing in browser | Ensure Edge or Chrome is the default browser |
| Port 9877 already in use | Extension auto-increments port — no action needed |
