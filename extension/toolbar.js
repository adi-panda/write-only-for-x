chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, "toggle-focus");
  } catch {
    // Tabs outside X have no content script.
  }
});

// Only the selected ID crosses a page load, never a draft's contents.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const key = "draft:" + sender.tab.id;
  if (message.action === "queueDraft") {
    chrome.storage.session.set({[key]:{account:message.account, id:message.id}}).then(() => respond(true));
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
