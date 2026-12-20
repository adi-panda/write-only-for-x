# Write Only for X

A Chrome extension for writing on X without the Home timeline or trending sidebar. Keep X’s composer, open your own posts and their replies in the same tab, and save text drafts on your device.

![The cozy New York apartment background](extension/loft.png)

## Install

1. Choose **Code → Download ZIP** on GitHub and extract it somewhere permanent.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the **extension** folder inside the extracted project.
4. Open or refresh [X Home](https://x.com/home). Click the extension’s toolbar icon to toggle the layout.

To update, replace the files in the same extension folder, click **Reload** on the extension card and refresh open X tabs. Uninstalling clears local drafts and history.

## Writing and reading

- **Post** uses X’s normal publishing controls. **Save draft** keeps a local text copy. Attachments, polls and scheduling stay with X.
- After publishing from Home, the sidebar adds a shortcut when X shows a confirmation link or a matching new post. If a shortcut is missing, **My profile** opens your profile. The sidebar remembers original posts as X loads them. Use **Import X archive** for older posts. There’s no background sync.
- Drag the sidebar edge to resize it or double-click to reset it. Open the **Writer** menu and choose **Backgrounds** for seven still illustrations or plain charcoal.

## Privacy and development

This Manifest V3 extension runs on x.com and twitter.com. It uses Chrome’s local storage for drafts, history and preferences, with unlimitedStorage for large archives. The extension reads archives locally. Signing out leaves saved data on the device. X may still load hidden content.

No build step or API keys are required. Load the extension folder directly. The layout depends on X’s page structure and can break when X changes its interface.

See the [usage guide](extension/README.txt) for details. Background illustrations were generated with Krea.
