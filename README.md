# Write Only for X

A Chrome extension for writing on X without the Home timeline or trending sidebar. Keep X’s composer, open your own posts and their replies in the same tab, and save text drafts on your device.

![The cozy New York apartment background](extension/loft.png)

## Install

1. Choose **Code → Download ZIP** on GitHub and extract it somewhere permanent.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the **extension** folder inside the extracted project.
4. Open or refresh [X Home](https://x.com/home). Click the extension’s toolbar icon to toggle the layout.

To update, replace the files in the same extension folder, click **Reload** on the extension card and refresh open X tabs. Uninstalling clears local drafts and history.

## Desktop app (macOS)

The [desktop](desktop) folder wraps the same extension in an Electron app with its own window. You need Node.js to build it:

```bash
cd desktop
npm install
npm start        # run it
npm run dist     # build a .dmg in desktop/dist
```

Sign in to X inside the app. It keeps its own login, drafts and history, separate from Chrome. Use **View → Toggle Write-Only Mode** (⇧⌘E) in place of the toolbar icon, and ⌘B to open or collapse the sidebar. Links to other sites open in your default browser. Google may refuse sign-in inside an embedded browser, so use your X username and password if that happens.

Builds are signed ad hoc and not notarized, so macOS may block a copy downloaded from the internet until you allow it in **System Settings → Privacy & Security**.

## Writing and reading

- **Post** uses X’s normal publishing controls. **Save draft** keeps a local text copy. Attachments, polls and scheduling stay with X.
- After you publish, the sidebar adds a shortcut as soon as X confirms the post. If a shortcut is missing, **My profile** opens your profile. The sidebar remembers original posts as X loads them. Use **Import X archive** for older posts. There’s no background sync.
- Drag the sidebar edge to resize it or double-click to reset it. Open the **Writer** menu and choose **Backgrounds** for seven still illustrations or plain charcoal.

## Privacy and development

This Manifest V3 extension runs on x.com and twitter.com. It uses Chrome’s local storage for drafts, history and preferences, with unlimitedStorage for large archives. The extension reads archives locally. Signing out leaves saved data on the device. X may still load hidden content.

No build step or API keys are required. Load the extension folder directly. The layout depends on X’s page structure and can break when X changes its interface.

See the [usage guide](extension/README.txt) for details. Background illustrations were generated with Krea.
