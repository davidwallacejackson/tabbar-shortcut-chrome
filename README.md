# Vertical Tabs — Cross-Platform Chrome Extension

A vertical tab bar that lives in Chrome's **side panel**, with a keyboard
shortcut (`Ctrl+Shift+S`, or `⌘+Shift+S` on macOS) to collapse or expand it.

Works on **Windows, macOS, Linux, and ChromeOS** — no native messaging host,
no shell scripts, no OS accessibility permissions.

Inspired by [this tweet from @sawyerhood](https://x.com/sawyerhood/status/2036944017146208402).

## Why this fork exists

Chrome doesn't expose any API to toggle its *built-in* vertical tab strip. The
original version of this extension worked around that with **Native
Messaging → AppleScript → macOS Accessibility**, which meant it was macOS-only
and required installing a local shell script as a native messaging host.

There is no way for any extension to control Chrome's native tab strip without
that native bridge. So this fork takes a different, fully cross-platform route:
instead of driving Chrome's native strip, it renders **its own vertical tab
list** in the [Side Panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel),
and the shortcut collapses/expands *that*. Everything runs inside the
extension's own APIs — nothing outside the browser.

## How it works

```
Ctrl+Shift+S → Chrome Extension → chrome.sidePanel.open() / window.close()
```

- The extension registers a keyboard shortcut via Chrome's `commands` API.
- On keypress, the service worker opens the side panel for the focused window,
  or — if it's already open — asks it to close, giving a clean toggle.
- The side panel lists the current window's tabs vertically (favicon, title,
  close button), highlights the active tab, and stays in sync with the browser
  via `chrome.tabs` events.
- Click a tab to switch to it, the `×` to close it, or `+` to open a new one.

Toggling closes the panel because the Side Panel API can open a panel but has
no `close()` method: the panel keeps a long-lived port open to the service
worker, so the worker knows when it's open and can tell it to `window.close()`
itself.

## Permissions

> **This extension runs zero remote code and requests no network access.**

| Permission | Why |
|---|---|
| **`sidePanel`** | Show the vertical tab list in Chrome's side panel |
| **`tabs`** | Read tab titles/URLs/favicons and switch, close, or open tabs |

No `nativeMessaging`, no host permissions, no browsing-history access.

## Requirements

- Google Chrome / Chromium **116+** (for the Side Panel API)
- Node.js 18+ (build only)

## Install

### 1. Build the extension

```bash
npm install
npm run build
```

### 2. Load in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (toggle in the top right)
3. Click **Load unpacked** and select the `dist/` folder

### 3. Use it

- Press `Ctrl+Shift+S` (`⌘+Shift+S` on macOS) in any Chrome window to toggle
  the vertical tabs panel, or click the toolbar icon to open it.

### Changing the shortcut

The panel's footer shows the current shortcut and a **Change** button that
opens `chrome://extensions/shortcuts`, where you can rebind it to anything you
like. (Chrome only lets shortcuts be rebound from that page — extensions can't
set their own bindings — so this is a shortcut to the built-in rebind UI.)

## Scripts

| Command | Description |
|---|---|
| `npm run build` | Compile TypeScript + copy assets to `dist/` |
| `npm run watch` | Compile TypeScript in watch mode |
| `npm run typecheck` | Type-check without emitting |
| `npm run clean` | Remove `dist/` |

## Project layout

```
src/background.ts   service worker — shortcut handler + open/close toggle
src/sidepanel.ts    side panel — renders and syncs the vertical tab list
public/             sidepanel.html + sidepanel.css (copied into dist/)
manifest.json       MV3 manifest
```

## Troubleshooting

**Nothing happens on the shortcut**
- Check `chrome://extensions/shortcuts` — make sure the shortcut is registered
  and not conflicting with another extension.
- Open the service worker console ("Inspect views" in `chrome://extensions`) for
  errors.

**Shortcut conflict**
- Change it in `chrome://extensions/shortcuts` to anything you like.

## License

MIT
