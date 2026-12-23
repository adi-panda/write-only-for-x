const root = document.documentElement;
let enabled = true;
let currentMain;
let currentComposer;
let currentPath;
let currentColumn;
let marked = [];
let accountNode;
let editorNode;
let postButton;
let scheduled = false;
let overHome = true;

// Cover X's initial splash only after navigation starts.
// Always uncover the page if X needs login, shows an error or takes too long.
let transitionTimer;
let previousArticle;
function finishTransition() {
  clearTimeout(transitionTimer);
  previousArticle = null;
  root.classList.remove("wo-loading", "wo-thread-loading");
  host.removeAttribute("data-loading");
  tabs?.attach();
}
function startTransition() {
  clearTimeout(transitionTimer);
  root.classList.add("wo-loading");
  root.classList.toggle("wo-thread-loading", location.pathname.includes("/status/"));
  host.setAttribute("data-loading", "");
  transitionTimer = setTimeout(finishTransition, 4200);
}
function pageSkinned(path) {
  if (["/explore", "/settings", "/notifications", "/messages", "/login", "/search"].includes(path)) return false;
  return /^\/(?:home|\w+\/status\/\d+|\w{1,15})?\/?$/.test(path);
}
if (pageSkinned(location.pathname)) startTransition();
window.addEventListener("pageshow", event => {
  if (event.persisted) finishTransition();
});

const fallback = document.createElement("a");
fallback.id = "write-only-open";
fallback.href = "/compose/post";
fallback.textContent = "Write a post";

function findComposer(column) {
  const editor = column.querySelector('[data-testid="tweetTextarea_0"]');
  const button = column.querySelector('[data-testid="tweetButtonInline"]');
  if (!editor || !button) return;

  // Keep the entire native form, including attachments, audience and reply controls.
  let form = editor.parentElement;
  while (form !== column && !form.contains(button)) {
    form = form.parentElement;
  }
  if (form !== column && !form.querySelector("article")) return form;
}

function update() {
  scheduled = false;
  const link = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
  const accountControl = link || document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]');
  if (accountNode !== accountControl) {
    accountObserver.disconnect();
    accountNode = accountControl;
    if (link) accountObserver.observe(link, {attributeFilter:["href"]});
    else if (accountNode) accountObserver.observe(accountNode, {childList:true, characterData:true, subtree:true});
  }
  syncAccount(link, accountNode);
  const path = location.pathname.toLowerCase();
  // X opens its scheduler and draft lists over the page that was there.
  if (!path.startsWith("/compose/")) overHome = ["/", "/home", "/home/"].includes(path);
  const home = overHome;
  const [, handle, tab = ""] = path.split("/");
  const profile = account && handle === account && ["", "with_replies", "media", "likes", "articles", "highlights"].includes(tab);
  const thread = /^\/(?:\w+|i\/web)\/status\/\d+(?:\/(?:photo|video)\/\d+)?\/?$/.test(path);
  const native = !home && (profile || thread || path.startsWith("/compose/"));
  const main = enabled && (home || native) && document.querySelector('main[role="main"], main');
  const column = main && main.querySelector('[data-testid="primaryColumn"]');
  const composer = home && column && findComposer(column);
  const signedIn = account || composer || document.querySelector('[data-testid="AppTabBar_Home_Link"], [data-testid="SideNav_NewTweet_Button"], [data-testid="FloatingActionButtons_Tweet_Button"]');
  const activeMain = column && signedIn ? main : null;

  if (currentPath && currentPath !== path && enabled && (home || native)) startTransition();
  if (currentPath && currentPath !== path && !home && !native && account) finishTransition();
  if (root.classList.contains("wo-loading")) {
    const content = home ? composer : column && column.querySelector('article, [data-testid="emptyState"], [data-testid="UserName"]');
    const ready = content && content !== previousArticle;
    if (!enabled || (activeMain && ready) || (column && !native && !home && account) ||
        document.querySelector('[role="dialog"], [data-testid="error-detail"], [data-testid="loginButton"]')) finishTransition();
  }
  editorNode = composer && composer.querySelector('[data-testid="tweetTextarea_0"]');
  postButton = composer && composer.querySelector('[data-testid="tweetButtonInline"]');
  if (composer && composer.dataset.writeOnly === "form" && postButton.previousElementSibling !== saveDraft) {
    attachDraftButton(composer);
  }

  if ((!activeMain || host.isConnected) && currentPath === path && currentColumn === column && activeMain === currentMain && composer === currentComposer &&
      marked.every(element => element.isConnected)) return;

  for (const element of marked) element.removeAttribute("data-write-only");
  marked = [];
  fallback.remove();
  saveDraft.remove();
  if (currentMain) currentMain.style.removeProperty("--write-only-scene");
  currentPath = path;
  currentColumn = column;
  currentMain = activeMain;
  currentComposer = composer;
  root.classList.toggle("write-only-home", Boolean(activeMain));
  root.classList.toggle("wo-native", Boolean(activeMain && native));
  root.classList.toggle("wo-profile", Boolean(activeMain && profile && !tab));
  watchSurfaces(activeMain && native ? column : null);
  watchProfile(activeMain && profile && !tab ? column : null);
  // X may unmount the old column before mounting the next one.
  if (!activeMain && account && host.isConnected && root.classList.contains("wo-thread-loading")) return;
  showPanel(activeMain);
  if (!activeMain) return;

  if (native) {
    // Only style the ancestors of X's native page. Never move or clone its timeline.
    for (let node = column.parentElement; node !== main; node = node.parentElement) {
      node.dataset.writeOnly = "layout";
      marked.push(node);
    }
    return;
  }

  if (!composer) {
    main.append(fallback);
    return;
  }

  // Only hide siblings along the path to the form. X renders dialogs outside main.
  composer.dataset.writeOnly = "form";
  marked.push(composer);
  attachDraftButton(composer);
  for (let node = composer.parentElement; node !== main; node = node.parentElement) {
    node.dataset.writeOnly = "path";
    marked.push(node);
  }
}

chrome.runtime.onMessage.addListener(message => {
  if (message === "toggle-focus") {
    enabled = !enabled;
    update();
  }
});

// Tag only the wrappers around X's opaque header and editor. A selector
// matching every ancestor of every typing change is expensive on long pages.
// Stamp only the reply field's own wrappers. X also paints an empty
// spacer next to the input which can otherwise show as a black bar.
function markReply(control) {
  if (control.closest('article, [role="dialog"]')) return;
  let field = control.parentElement;
  while (field && field !== currentColumn) {
    if (field.matches('[data-testid="cellInnerDiv"], section, article')) return;
    if (field.querySelector('[data-testid="tweetButtonInline"]')) {
      if (field.querySelector("article")) return;
      field.setAttribute("data-wo-reply", "");
      // The square focus frame and bottom spacer sit OUTSIDE the form.
      // Stop before the avatar row or any other timeline content.
      for (let box = field.parentElement; box && box !== currentColumn; box = box.parentElement) {
        if (box.matches('section, [data-testid="cellInnerDiv"]') ||
            box.querySelector('article, [data-testid^="UserAvatar"], a[href]')) break;
        box.setAttribute("data-wo-reply-wrap", "");
      }
      tabs?.attach();
      return;
    }
    field = field.parentElement;
  }
}

const surfaceSelector = '[data-testid="app-bar-back"], h2, [data-testid="tweetTextarea_0"], [data-testid="tweetButtonInline"], [contenteditable="true"], [role="progressbar"]';
function markSurfaces(container) {
  const controls = container.matches(surfaceSelector) ? [container] : container.querySelectorAll(surfaceSelector);
  for (const control of controls) {
    // The page's title bar sticks below the tabs.
    if (tabs && control.matches('[data-testid="app-bar-back"]')) {
      for (let node = control.parentElement; node && node !== currentColumn; node = node.parentElement) {
        if (getComputedStyle(node).position !== "sticky") continue;
        node.setAttribute("data-wo-sticky", "");
        break;
      }
    }
    if (control.matches('[data-testid="tweetTextarea_0"]')) markReply(control);
    if (control.matches('[data-testid="tweetButtonInline"]') && !control.closest("[data-wo-reply]")) {
      const editor = currentColumn.querySelector('[data-testid="tweetTextarea_0"]');
      if (editor) markReply(editor);
    }
    for (let node = control.parentElement; node && node !== currentColumn; node = node.parentElement) {
      if (node.matches("article, button, [role=button], [data-wo-surface]")) break;
      node.setAttribute("data-wo-surface", "");
    }
  }
}
const surfaceObserver = new MutationObserver(records => {
  for (const record of records) {
    if (!record.addedNodes.length || record.target.closest("article, [contenteditable=true]")) continue;
    for (const node of record.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
      if (!node.matches('article, [data-testid="tweetText"], svg, img')) markSurfaces(node);
    }
  }
});
function watchSurfaces(column) {
  surfaceObserver.disconnect();
  if (!column) return;
  markSurfaces(column);
  surfaceObserver.observe(column, {childList:true, subtree:true});
}

// X changes counters, media and editor contents constantly. Only rebuild the
// layout when the route or one of the nodes that anchors it changes.
function scheduleUpdate() {
  if (scheduled || !enabled) return;
  scheduled = true;
  requestAnimationFrame(update);
}
function onPageChange() {
  if (!enabled || scheduled) return;
  if (!currentMain && account && !pageSkinned(currentPath) &&
      !currentPath.startsWith("/compose/") && !currentPath.startsWith("/" + account + "/") &&
      !currentPath.includes("/status/")) return;
  if (!currentMain || !currentColumn.isConnected || !host.isConnected ||
      !accountNode?.isConnected || root.classList.contains("wo-loading")) {
    scheduleUpdate();
    return;
  }
  if (root.classList.contains("wo-native")) return;
  if (!editorNode?.isConnected || !postButton?.isConnected || !saveDraft.isConnected) {
    scheduleUpdate();
  }
}

const pageObserver = new MutationObserver(onPageChange);
pageObserver.observe(root, {childList:true, subtree:true});
const accountObserver = new MutationObserver(scheduleUpdate);
function checkRoute() {
  if (currentPath === location.pathname.toLowerCase()) return;
  scheduleUpdate();
}
window.navigation?.addEventListener("navigate", event => {
  // X may change the URL before it replaces the previous post.
  const next = new URL(event.destination.url).pathname;
  previousArticle = null;
  if (next !== location.pathname && /\/status\/\d+\/?$/.test(next) && currentColumn) {
    const article = currentColumn.querySelector("article");
    const permalink = article?.querySelector("time")?.closest("a");
    if (permalink?.pathname !== next) previousArticle = article;
  }
});
window.addEventListener("popstate", checkRoute);
window.navigation?.addEventListener("currententrychange", checkRoute);
update();
