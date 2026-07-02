// Service worker: opens/closes the vertical-tabs side panel in response to the
// keyboard shortcut. Works on every platform Chrome runs on — no native
// messaging, no OS accessibility hooks.
export {};

const PANEL_PORT = "vertical-tabs-panel";

// The Side Panel API can open a panel programmatically but has no
// close() method. To toggle, we track which windows currently have the
// panel open via a long-lived port the panel connects on load and drops
// on unload; to close, we ask the panel to close itself (window.close()).
const openPanels = new Map<number, chrome.runtime.Port>();

chrome.runtime.onInstalled.addListener(() => {
  // Clicking the toolbar icon also opens the panel.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((err) => console.error("setPanelBehavior failed:", err));
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== PANEL_PORT) return;

  let windowId: number | undefined;
  port.onMessage.addListener((msg) => {
    if (msg?.type === "hello" && typeof msg.windowId === "number") {
      windowId = msg.windowId;
      openPanels.set(msg.windowId, port);
    }
  });
  port.onDisconnect.addListener(() => {
    if (windowId !== undefined) openPanels.delete(windowId);
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-vertical-tabs") return;

  const win = await chrome.windows.getLastFocused();
  if (win.id === undefined) return;

  const openPort = openPanels.get(win.id);
  if (openPort) {
    // Panel is open in this window — tell it to close itself.
    openPort.postMessage({ type: "close" });
  } else {
    // onCommand is a user gesture, so this open() call is allowed.
    await chrome.sidePanel.open({ windowId: win.id });
  }
});
