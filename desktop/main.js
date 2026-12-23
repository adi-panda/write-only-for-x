const { app, BrowserWindow, Menu, Notification, dialog, nativeTheme, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const createUpdater = require("./updater");

// Chrome derives an unpacked extension's ID, and so its storage, from its folder.
// A fixed public key keeps drafts attached when the app is moved or updated.
const EXTENSION_KEY = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwzpF+EHakpwYWQJdgGh1g4gOt5YSMQnqlYlg4dlsn7A2wK2X8ZhvbP1CGriI8sZQNQ/79XyR+SwPnXOqutmnEjm7rWx27Rb+snwbxhi6GrFnJObS1OPFAcxzn9bMtkq8mzVVtmFkw8+RIqkzjvZWsdYsigjtMqjbqxP+csUW7YqT129sFEoAwWm/Uiws3QZg0w5R0KEuD2FjJ3Z81rFi65LYz1Ty6LbfwT0JFq06HHAHe6J/Q9mECjDcWXxi6ttkbuFpdQDr4jGlrJe/qg+xCHlfopfJp2mz+m2AvlZdvE2qmiwHbfWUsjLhiRL/augZxhRZDJx6ieBO/D5aSSQMPQIDAQAB";
const HOME = "https://x.com/home";
const X_HOSTS = ["x.com", "www.x.com", "twitter.com", "www.twitter.com"];
const LOGIN_HOSTS = ["accounts.google.com", "appleid.apple.com"];
const PERMISSIONS = ["clipboard-sanitized-write", "fullscreen", "notifications"];

// The app was once called Write Only for X. Keep its data folder so logins and drafts survive the rename.
app.setPath("userData", path.join(app.getPath("appData"), "Write Only for X"));

let win;
let extension;
let firstPage = HOME; // Replaced when a link opens the app.

function parse(url) {
  try { return new URL(url); } catch { return null; }
}
function isHost(url, hosts) {
  const target = parse(url);
  return target?.protocol === "https:" && hosts.includes(target.hostname);
}
function openExternal(url) {
  if (["https:", "http:", "mailto:"].includes(parse(url)?.protocol)) shell.openExternal(url);
}

async function loadExtension() {
  const source = app.isPackaged
    ? path.join(process.resourcesPath, "extension")
    : path.join(__dirname, "..", "extension");
  const target = path.join(app.getPath("userData"), "extension");
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(source, target, { recursive: true });
  const file = path.join(target, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  manifest.key = EXTENSION_KEY;
  // This one sends links from a browser to this app.
  manifest.content_scripts = manifest.content_scripts.filter(({ js }) => !js.includes("handoff.js"));
  const mac = process.platform === "darwin";
  const script = manifest.content_scripts.find(({ js }) => js.includes("panel.js"));
  const scripts = ["sidebar.js", "tabs.js", ...(mac ? ["titlebar.js"] : [])];
  const styles = mac ? ["titlebar.css"] : [];
  for (const name of [...scripts, ...styles]) {
    fs.writeFileSync(path.join(target, name), fs.readFileSync(path.join(__dirname, name)));
  }
  // focus.js starts everything, so it stays last.
  script.js.splice(script.js.indexOf("focus.js"), 0, ...scripts);
  script.css.push(...styles);
  fs.writeFileSync(file, JSON.stringify(manifest));

  const ses = session.defaultSession;
  ses.registerPreloadScript({ type: "service-worker", filePath: path.join(__dirname, "worker-preload.js") });
  extension = await ses.extensions.loadExtension(target);
}

// "toggle-focus" stands in for clicking the extension's toolbar icon.
async function sendToPage(message) {
  if (!win) return;
  const worker = await session.defaultSession.serviceWorkers.startWorkerForScope(extension.url);
  worker.send("relay", win.webContents.id, message);
}

// writex://x.com/name/status/1 opens that post. Any website can use these links,
// so accept only posts and profiles.
function openLink(link) {
  const target = parse(link);
  if (target?.protocol !== "writex:" || target.host !== "x.com") return;
  if (!/^\/(?:(?:\w+|i\/web)\/status\/\d+|\w{1,15})\/?$/.test(target.pathname)) return;
  const url = "https://x.com" + target.pathname;
  if (!extension) { firstPage = url; return; }
  if (!win) return createWindow(url);
  if (win.isMinimized()) win.restore();
  win.show();
  const contents = win.webContents;
  if (contents.isLoadingMainFrame() || !isHost(contents.getURL(), X_HOSTS)) win.loadURL(url).catch(() => {});
  else sendToPage({ open: target.pathname });
}

const stateFile = () => path.join(app.getPath("userData"), "window.json");
function readBounds() {
  try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")); } catch { return {}; }
}

// Keep X in the app and hand every other site to the default browser.
function guard(contents, hosts) {
  contents.on("will-navigate", event => {
    if (isHost(event.url, hosts)) return;
    event.preventDefault();
    openExternal(event.url);
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (isHost(url, LOGIN_HOSTS)) {
      return { action: "allow", overrideBrowserWindowOptions: { parent: win, width: 520, height: 680 } };
    }
    if (isHost(url, X_HOSTS)) win.loadURL(url);
    else openExternal(url);
    return { action: "deny" };
  });
  contents.on("did-create-window", child => guard(child.webContents, [...X_HOSTS, ...LOGIN_HOSTS]));
}

function contextMenu(contents, params) {
  const items = params.dictionarySuggestions.map(word => ({
    label: word, click: () => contents.replaceMisspelling(word)
  }));
  if (params.misspelledWord) {
    items.push({
      label: "Add to Dictionary",
      click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord)
    }, { type: "separator" });
  }
  if (params.linkURL) items.push({ label: "Open Link in Browser", click: () => openExternal(params.linkURL) });
  if (params.isEditable) items.push({ role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" });
  else if (params.selectionText) items.push({ role: "copy" });
  if (items.length) Menu.buildFromTemplate(items).popup();
}

function createWindow(url = HOME) {
  win = new BrowserWindow({
    width: 1280, height: 850, ...readBounds(),
    minWidth: 480, minHeight: 480,
    title: app.name, backgroundColor: "#111111",
    // Only the window buttons remain, over a frosted sidebar. See titlebar.css.
    ...(process.platform === "darwin" && {
      titleBarStyle: "hidden", trafficLightPosition: { x: 18, y: 18 },
      vibrancy: "sidebar", backgroundColor: "#00000000"
    })
  });
  const contents = win.webContents;
  guard(contents, [...X_HOSTS, ...LOGIN_HOSTS]);
  // The composer uses the same keys for bold, so catch them before the page does.
  contents.on("before-input-event", (event, input) => {
    const command = process.platform === "darwin" ? input.meta && !input.control : input.control && !input.meta;
    if (input.type !== "keyDown" || !command || input.shift || input.alt || input.key.toLowerCase() !== "b") return;
    event.preventDefault();
    if (!input.isAutoRepeat) sendToPage("toggle-sidebar");
  });
  contents.on("context-menu", (_event, params) => contextMenu(contents, params));
  contents.on("did-fail-load", async (_event, code, description, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 is a navigation replaced by another.
    const { response } = await dialog.showMessageBox(win, {
      message: "Couldn’t load X", detail: description, buttons: ["Try Again", "Cancel"], cancelId: 1
    });
    if (response === 0) win?.loadURL(HOME);
  });
  // Electron otherwise cancels the close silently when X has unsent text.
  contents.on("will-prevent-unload", event => {
    const choice = dialog.showMessageBoxSync(win, {
      message: "Leave this page?", detail: "Text you haven’t posted or saved as a draft may be lost.",
      buttons: ["Leave", "Stay"], defaultId: 1, cancelId: 1
    });
    if (choice === 0) event.preventDefault();
    else updater.stay();
  });
  // Fullscreen hides the window buttons, so close the gap left for them.
  const fitFullScreen = () => {
    if (win?.isFullScreen()) contents.insertCSS(":root{--wo-titlebar:0px;--wo-toggle-left:10px}").then(key => { fullScreenCSS = key; });
  };
  let fullScreenCSS;
  if (process.platform === "darwin") {
    win.on("enter-full-screen", fitFullScreen);
    contents.on("dom-ready", fitFullScreen);
    win.on("leave-full-screen", () => { if (fullScreenCSS) contents.removeInsertedCSS(fullScreenCSS); });
  }
  // X puts unread counts in the title.
  win.on("page-title-updated", event => event.preventDefault());
  win.on("close", () => fs.writeFileSync(stateFile(), JSON.stringify(win.getNormalBounds())));
  win.on("closed", () => { win = null; });
  win.loadURL(url).catch(() => {}); // did-fail-load reports it.
}

// Updates install when the app quits, so nothing interrupts writing.
let notification; // Kept here so its click still works after a while.
const updater = createUpdater(() => {
  buildMenu();
  notification = new Notification({
    title: `WriteX ${updater.version} is ready`, body: "Click to restart, or it installs when you quit."
  });
  notification.on("click", () => updater.restart());
  notification.show();
});
async function checkForUpdates() {
  const say = (message, detail) => dialog.showMessageBox({ message, detail });
  try {
    await updater.check();
    if (!updater.version) return say("WriteX is up to date", `You have version ${app.getVersion()}.`);
  } catch (error) {
    return say("Couldn’t update WriteX", error.message);
  }
  const { response } = await dialog.showMessageBox({
    message: `WriteX ${updater.version} is ready`, detail: "Restart now, or it installs when you quit.",
    buttons: ["Restart", "Later"], cancelId: 1
  });
  if (response === 0) updater.restart();
}

function buildMenu() {
  const history = () => win?.webContents.navigationHistory;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{
      label: app.name,
      submenu: [
        { role: "about" },
        updater.version
          ? { label: `Restart to Update to ${updater.version}`, click: () => updater.restart() }
          : { label: "Check for Updates…", click: checkForUpdates },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" }, { role: "hideOthers" }, { role: "unhide" },
        { type: "separator" },
        { role: "quit" }
      ]
    }] : []),
    {
      label: "File",
      submenu: [
        { label: "New Tab", accelerator: "CmdOrCtrl+T", click: () => win ? sendToPage("new-tab") : createWindow() },
        { type: "separator" },
        { role: process.platform === "darwin" ? "close" : "quit" }
      ]
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { label: "Toggle Write-Only Mode", accelerator: "CmdOrCtrl+Shift+E", click: () => sendToPage("toggle-focus") },
        { label: "Toggle Sidebar", accelerator: "CmdOrCtrl+B", click: () => sendToPage("toggle-sidebar") },
        { type: "separator" },
        { label: "Back to Writing", accelerator: "CmdOrCtrl+Shift+H", click: () => win ? win.loadURL(HOME) : createWindow() },
        { label: "Back", accelerator: "CmdOrCtrl+[", click: () => history()?.goBack() },
        { label: "Forward", accelerator: "CmdOrCtrl+]", click: () => history()?.goForward() },
        { role: "reload" },
        { type: "separator" },
        { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" }, { role: "toggleDevTools" }
      ]
    },
    { role: "windowMenu" }
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  // macOS can send the link before the app is ready.
  app.on("open-url", (event, url) => {
    event.preventDefault();
    openLink(url);
  });
  if (app.isPackaged) app.setAsDefaultProtocolClient("writex");
  app.on("second-instance", () => {
    if (!win) return createWindow();
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
  app.whenReady().then(async () => {
    nativeTheme.themeSource = "dark";
    // Electron grants every permission by default.
    const allowed = (permission, origin) => PERMISSIONS.includes(permission) && isHost(origin, X_HOSTS);
    session.defaultSession.setPermissionRequestHandler((contents, permission, done) =>
      done(allowed(permission, contents.getURL())));
    session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) => allowed(permission, origin));
    await loadExtension();
    buildMenu();
    createWindow(firstPage);
    updater.start();
    app.on("activate", () => { if (!win) createWindow(); });
  }).catch(error => {
    dialog.showErrorBox("WriteX couldn’t start", String(error));
    app.quit();
  });
}
