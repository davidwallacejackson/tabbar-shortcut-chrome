// Side panel: renders the current window's tabs as a vertical list and keeps
// it in sync with the browser. Pure extension APIs — cross-platform, no native
// messaging.
export {};

const PANEL_PORT = "vertical-tabs-panel";

const listEl = document.getElementById("tabs") as HTMLUListElement;
const newTabBtn = document.getElementById("new-tab") as HTMLButtonElement;
const shortcutEl = document.getElementById("shortcut") as HTMLElement;
const rebindBtn = document.getElementById("rebind") as HTMLButtonElement;

// Fallback favicon (a neutral globe) for tabs without one, and for
// chrome:// pages whose favIconUrl the extension can't load.
const DEFAULT_ICON =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  );

let currentWindowId: number | undefined;

// Tell the service worker which window we belong to so the shortcut can
// toggle us, and close ourselves when it asks.
async function connect(): Promise<void> {
  const win = await chrome.windows.getCurrent();
  currentWindowId = win.id;

  const port = chrome.runtime.connect({ name: PANEL_PORT });
  port.postMessage({ type: "hello", windowId: currentWindowId });
  port.onMessage.addListener((msg) => {
    if (msg?.type === "close") window.close();
  });
}

function faviconFor(tab: chrome.tabs.Tab): string {
  const url = tab.favIconUrl;
  if (!url || url.startsWith("chrome://") || url.startsWith("chrome-extension://")) {
    return DEFAULT_ICON;
  }
  return url;
}

function renderTab(tab: chrome.tabs.Tab): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "tab" + (tab.active ? " active" : "");
  li.title = tab.title ?? tab.url ?? "";

  const icon = document.createElement("img");
  icon.className = "favicon";
  icon.src = faviconFor(tab);
  icon.onerror = () => {
    icon.src = DEFAULT_ICON;
  };

  const title = document.createElement("span");
  title.className = "title";
  title.textContent = tab.title || tab.url || "New Tab";

  const close = document.createElement("button");
  close.className = "close";
  close.title = "Close tab";
  close.textContent = "×"; // ×
  close.addEventListener("click", (e) => {
    e.stopPropagation();
    if (tab.id !== undefined) chrome.tabs.remove(tab.id);
  });

  li.addEventListener("click", () => {
    if (tab.id !== undefined) chrome.tabs.update(tab.id, { active: true });
  });

  li.append(icon, title, close);
  return li;
}

async function render(): Promise<void> {
  if (currentWindowId === undefined) return;
  const tabs = await chrome.tabs.query({ windowId: currentWindowId });
  tabs.sort((a, b) => a.index - b.index);

  const frag = document.createDocumentFragment();
  for (const tab of tabs) frag.appendChild(renderTab(tab));

  listEl.replaceChildren(frag);
}

// Coalesce bursts of tab events into a single re-render.
let pending = false;
function scheduleRender(): void {
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    void render();
  });
}

function isThisWindow(windowId: number | undefined): boolean {
  return windowId === undefined || windowId === currentWindowId;
}

function wireEvents(): void {
  chrome.tabs.onCreated.addListener((tab) => {
    if (isThisWindow(tab.windowId)) scheduleRender();
  });
  chrome.tabs.onRemoved.addListener((_id, info) => {
    if (isThisWindow(info.windowId)) scheduleRender();
  });
  chrome.tabs.onUpdated.addListener((_id, _info, tab) => {
    if (isThisWindow(tab.windowId)) scheduleRender();
  });
  chrome.tabs.onActivated.addListener((info) => {
    if (isThisWindow(info.windowId)) scheduleRender();
  });
  chrome.tabs.onMoved.addListener((_id, info) => {
    if (isThisWindow(info.windowId)) scheduleRender();
  });
  chrome.tabs.onAttached.addListener((_id, info) => {
    if (isThisWindow(info.newWindowId)) scheduleRender();
  });
  chrome.tabs.onDetached.addListener((_id, info) => {
    if (isThisWindow(info.oldWindowId)) scheduleRender();
  });
  // onReplaced carries no windowId; a full re-render is cheap and safe.
  chrome.tabs.onReplaced.addListener(() => scheduleRender());

  newTabBtn.addEventListener("click", () => {
    chrome.tabs.create({ windowId: currentWindowId });
  });
}

// Chrome doesn't let extensions set command shortcuts programmatically — the
// only place to rebind is chrome://extensions/shortcuts. So we surface the
// current binding and a one-click link to that page.
async function showShortcut(): Promise<void> {
  const commands = await chrome.commands.getAll();
  const cmd = commands.find((c) => c.name === "toggle-vertical-tabs");
  shortcutEl.textContent = cmd?.shortcut || "Not set";
}

function wireRebind(): void {
  rebindBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  });
}

async function init(): Promise<void> {
  await connect();
  wireEvents();
  wireRebind();
  await Promise.all([render(), showShortcut()]);
}

void init();
