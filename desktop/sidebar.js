// Runs after panel.js and shares its scope.
chrome.runtime.onMessage.addListener(message => {
  if (message !== "toggle-sidebar" || !host.isConnected) return;
  expanded = !expanded;
  layout();
});
