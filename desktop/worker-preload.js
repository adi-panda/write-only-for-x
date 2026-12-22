// Runs beside the extension's service worker and relays app menu commands to the page.
const { contextBridge, ipcRenderer } = require("electron");

ipcRenderer.on("relay", (_event, tabId, message) => {
  contextBridge.executeInMainWorld({
    func: (id, text) => { chrome.tabs.sendMessage(id, text).catch(() => {}); },
    args: [tabId, message]
  });
});
