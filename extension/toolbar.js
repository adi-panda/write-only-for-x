chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, "toggle-focus");
  } catch {
    // Tabs outside X have no content script.
  }
});

// Only the selected ID and time cross a page load, never a draft's contents.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const key = "draft:" + sender.tab.id;
  if (message.action === "queueDraft") {
    chrome.storage.session.set({[key]:message.draft}).then(() => respond(true));
    return true;
  }
  if (message.action === "takeDraft") {
    chrome.storage.session.get(key).then(data => {
      if (data[key]) chrome.storage.session.remove(key);
      respond(data[key] || null);
    });
    return true;
  }
});
