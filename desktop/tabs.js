// Tabs across the top of the workspace. X has one composer, so each tab keeps
// its own text here and gets it back when it is opened. Only the desktop app
// loads this file, just before focus.js and in the same scope.
tabs = (() => {
  const strip = document.createElement("nav");
  strip.id = "strip";
  strip.setAttribute("aria-label", "Open tabs");
  const style = document.createElement("style");
  style.textContent = `
#strip{position:fixed;z-index:4;inset:0 8px auto 56px;height:48px;display:flex;align-items:center;gap:4px;
background:#111;box-shadow:0 0 0 56px #111;clip-path:inset(0 -8px 0 -56px);overflow-x:auto;scrollbar-width:none;font:14px/20px system-ui}
#strip>*{flex:none;height:34px}
#strip .tab{position:relative;display:flex;align-items:center;flex:0 1 200px;min-width:96px;border-radius:9px;background:#ffffff0d;color:#aaa}
#strip .tab:hover{background:#ffffff16;color:#cacaca}
#strip .tab[data-active]{background:#ffffff21;color:#f5f5f5}
#strip .tab:has(:focus-visible){outline:2px solid #fff;outline-offset:-2px}
#strip .tab button{background:none;color:inherit;outline:none}
#strip .tab button:first-child{flex:1;min-width:0;height:100%;padding:0 4px 0 10px}
#strip .tab svg{width:16px;height:16px}
#strip .tab .shut{position:relative;justify-content:center;width:18px;height:18px;margin-right:8px;padding:0;border-radius:5px;flex:none}
#strip .tab .shut svg{width:14px;height:14px}
#strip .tab .shut:hover{background:#ffffff1f}
#strip .tab:not([data-active],:hover,:focus-within) .shut svg{visibility:hidden}
#strip .tab.dirty .shut::after{content:"";position:absolute;width:8px;height:8px;border-radius:50%;background:#f5f5f5}
#strip .tab.dirty .shut svg{visibility:hidden}
#strip .tab.dirty .shut:is(:hover,:focus-visible)::after{content:none}
#strip .tab.dirty .shut:is(:hover,:focus-visible) svg{visibility:visible}
#strip .add{justify-content:center;width:34px;padding:0;color:#aaa}
:host([data-loading]) #strip{z-index:2147483647}
#open.glass{top:4px;left:12px;width:40px;height:40px;padding:11px;background:none;border-color:transparent;box-shadow:none;
backdrop-filter:none;border-radius:9px;color:#bbb}
#open.glass:hover{background:#ffffff13}
@media(min-width:1060px){aside:not([inert])~#strip{left:var(--wo-width,270px)}}
@media(prefers-reduced-motion:no-preference){#strip{transition:left 220ms cubic-bezier(.2,.8,.2,1)}}
:host-context(.wo-resizing) #strip{transition:none}
`;
  panel.append(style, strip);
  document.documentElement.classList.add("wo-tabs");

  let open = [];
  let current = null;
  let owner = "";
  let ready = false;
  let busy = false;       // The extension is changing X's editor.
  let heading = null;     // Where the browser is going, until it arrives.
  let sending = 0;        // X is still sending this tab's text.
  let field = null;       // The editor being watched.

  const active = () => open.find(tab => tab.id === current);
  const isHome = path => ["/", "/home", "/home/"].includes(path);
  const postIn = path => path.toLowerCase().match(/^\/(?:\w+|i\/web)\/status\/\d+/)?.[0];
  const create = (kind, path = "", text = "", draft = null) =>
    ({id:crypto.randomUUID(), kind, path, text, draft, label:""});
  const draftOf = tab => tab.draft && items[account + ":drafts:" + tab.draft];
  const dirty = tab => Boolean(tab.text.trim()) && !same(tab.text, draftOf(tab)?.text);
  const blank = tab => tab.kind === "write" && !tab.text.trim();

  // The page this address shows, as a tab would describe it.
  function place(path) {
    const post = postIn(path);
    if (post) return {kind:"post", path:post};
    if (path.toLowerCase().split("/")[1] === account && account) return {kind:"profile", path:"/" + account};
    if (isHome(path)) return {kind:"write", path:""};
    return null;
  }
  const fits = (tab, spot) => tab.kind === spot.kind && (tab.kind === "write" || tab.path === spot.path);

  function label(tab) {
    if (tab.kind === "profile") return "My profile";
    if (tab.kind === "write") return plain(tab.text).slice(0, 80) || "New post";
    const row = items[account + ":threads:" + tab.path.split("/").pop()];
    return plain(row?.text).slice(0, 80) || tab.label || "Post";
  }
  const iconFor = tab => ({write:"pen", post:"x", profile:"profile"})[tab.kind];

  let saving;
  function save() {
    clearTimeout(saving);
    if (!ready || owner !== account) return Promise.resolve(false);
    // Kept on this device beside the drafts, so quitting loses nothing.
    return store.set({["tabs:" + owner]:{current, open}}).then(() => true, () => false);
  }
  function saveSoon() {
    clearTimeout(saving);
    saving = setTimeout(save, 250);
  }

  // Update tabs in place, so typing never takes the focus or a hover away.
  const add = document.createElement("button");
  add.className = "add";
  add.title = "New tab";
  add.setAttribute("aria-label", "New tab");
  add.innerHTML = icon("plus");
  add.onclick = () => insert(create("write"));
  strip.append(add);
  const nodes = new Map();
  function render() {
    for (const [id, node] of nodes) {
      if (open.some(tab => tab.id === id)) continue;
      node.remove();
      nodes.delete(id);
    }
    open.forEach((tab, index) => {
      let node = nodes.get(tab.id);
      if (!node) {
        node = document.createElement("div");
        node.className = "tab";
        node.innerHTML = `<button>${icon(iconFor(tab))}<span></span></button><button class="shut">${icon("close")}</button>`;
        node.firstChild.onclick = () => activate(tab.id);
        node.lastChild.onclick = () => close(tab.id);
        // Without this a middle click starts scrolling instead.
        node.onmousedown = event => { if (event.button === 1) event.preventDefault(); };
        node.onauxclick = event => { if (event.button === 1) close(tab.id); };
        nodes.set(tab.id, node);
      }
      const name = label(tab);
      const text = node.querySelector("span");
      if (text.textContent !== name) {
        text.textContent = name;
        node.title = name;
        node.lastChild.setAttribute("aria-label", "Close " + name);
      }
      node.classList.toggle("dirty", dirty(tab));
      if (tab.id === current) node.firstChild.setAttribute("aria-current", "page");
      else node.firstChild.removeAttribute("aria-current");
      if (tab.id === current && !node.hasAttribute("data-active")) {
        requestAnimationFrame(() => node.scrollIntoView({block:"nearest", inline:"nearest"}));
      }
      node.toggleAttribute("data-active", tab.id === current);
      if (strip.children[index] !== node) strip.insertBefore(node, strip.children[index]);
    });
  }
  function changed() {
    const draft = active()?.draft || null;
    const moved = editing !== draft;
    editing = draft;
    if (moved && host.isConnected) renderLibrary();
    else render();
    saveSoon();
  }

  // The editor that belongs to the open tab: the Home composer, or the reply field.
  function findField() {
    const tab = active();
    const spot = place(location.pathname) || (overHome ? place("/home") : null);
    if (!tab || !spot || !fits(tab, spot)) return null;
    if (tab.kind === "write") return editor();
    if (tab.kind === "post") return document.querySelector('[data-wo-reply] [contenteditable="true"]');
    return null;
  }

  let reading;
  const watcher = new MutationObserver(() => {
    if (!reading) reading = requestAnimationFrame(() => { reading = null; capture(); });
  });
  function capture() {
    const tab = active();
    if (busy || !tab || !field?.isConnected || field !== findField()) return;
    const text = readText(field);
    if (text === tab.text) return;
    tab.text = text;
    if (!text.trim()) {
      tab.text = "";
      tab.draft = null;
      sending = 0;
    }
    changed();
  }

  async function fill(tab) {
    busy = true;
    try {
      const target = field;
      if (!setText(target, tab.text)) return notice("Clear the composer to switch tabs.");
      if (!tab.text || await until(() => same(readText(target), tab.text), 500)) return;
      // Keep the text where it can be copied by hand.
      if (!draftOf(tab)) {
        const row = {type:"drafts", id:crypto.randomUUID(), text:tab.text, date:Date.now()};
        await store.set({[keyFor(row)]:row});
      }
      notice("Use the copy icon beside the draft and paste it into X.");
    } catch {
      notice("Couldn’t put this tab’s text back.");
    } finally {
      busy = false;
      if (field === findField()) capture();
      else attach();
    }
  }

  // X replaces its editor when the page changes. Give the new one its text.
  function attach() {
    if (!ready || busy) return;
    const target = findField();
    const tab = active();
    if (tab?.kind === "post" && !tab.label) {
      for (const post of currentColumn?.querySelectorAll("article") || []) {
        const entry = readArticle(post);
        if (entry?.id !== tab.path.split("/").pop()) continue;
        tab.label = plain(entry.text).slice(0, 80);
        changed();
        break;
      }
    }
    if (!target || target === field) return;
    field = target;
    watcher.disconnect();
    watcher.observe(target, {childList:true, characterData:true, subtree:true});
    const found = readText(target);
    if (sending || !tab.text.trim() || same(found, tab.text)) return capture();
    if (found.trim()) {
      // Typed before the tabs were restored. Keep both.
      if (tab.kind !== "write") return capture();
      const extra = create("write", "", found);
      open.push(extra);
      current = extra.id;
      return changed();
    }
    fill(tab);
  }

  // X's own links, Back and Forward also change the page.
  function route() {
    if (!ready) return;
    const spot = place(location.pathname);
    if (!spot) return;
    if (heading) {
      const target = place(heading.path);
      if (target && (target.kind !== spot.kind || target.path !== spot.path) && Date.now() < heading.end) return;
      heading = null;
    }
    const tab = active();
    if (!tab || !fits(tab, spot)) {
      field = null;
      sending = 0;
      const known = open.findLast(other => fits(other, spot));
      if (known) current = known.id;
      else if (tab?.kind === "post" && spot.kind === "post" && !tab.text.trim()) {
        tab.path = spot.path;
        tab.label = "";
      } else {
        const next = create(spot.kind, spot.path);
        open.splice(tab ? open.indexOf(tab) + 1 : open.length, 0, next);
        current = next.id;
      }
      changed();
    }
    attach();
  }

  // Nothing may be lost or carried along when the composer changes hands.
  function canLeave() {
    if (!ready) {
      notice("Waiting for your X profile.");
      return false;
    }
    if (busy) return false;
    if (attached(document.querySelector('[data-write-only="form"], [data-wo-reply]'))) {
      notice("Finish or remove the attachment before switching tabs.");
      return false;
    }
    capture();
    if (Date.now() < sending) {
      notice("X is still sending your post.");
      return false;
    }
    return true;
  }

  // The text is safe in its tab, so empty X's editor before leaving the page.
  // Otherwise X warns about losing it.
  async function travel(path) {
    heading = {path, end:Date.now() + 8000};
    busy = true;
    try {
      const target = field;
      field = null;
      watcher.disconnect();
      const kept = await save();
      if (kept && target?.isConnected) setText(target, "");
    } finally {
      busy = false;
    }
    go(path);
  }

  async function activate(id) {
    const tab = open.find(other => other.id === id);
    if (!tab) return false;
    if (!wide.matches) { expanded = false; layout(); }
    const here = place(location.pathname);
    if (id === current && here && fits(tab, here)) {
      if (tab.kind === "write") field?.focus();
      else scrollTo(0, 0);
      return true;
    }
    if (!canLeave()) return false;
    return show(tab);
  }
  async function show(tab) {
    current = tab.id;
    changed();
    const here = place(location.pathname);
    if (here && fits(tab, here)) {
      field = findField();
      if (field) {
        await fill(tab);
        field?.focus();
      }
    } else await travel(tab.kind === "write" ? "/home" : tab.path);
    return true;
  }
  function insert(tab) {
    if (!canLeave()) return false;
    open.splice(open.findIndex(other => other.id === current) + 1 || open.length, 0, tab);
    return show(tab);
  }

  async function close(id) {
    const index = open.findIndex(tab => tab.id === id);
    if (index < 0) return;
    if (id === current) {
      if (!canLeave()) return;
    } else if (!ready || busy) return;
    if (dirty(open[index]) &&
        !confirm("Close this tab? Text you haven’t posted or saved as a draft will be lost.")) return;
    open.splice(index, 1);
    if (!open.length) open.push(create("write"));
    if (id === current) await show(open[Math.min(index, open.length - 1)]);
    else changed();
  }

  // Posting empties X's composer a moment later. Until then its text is spoken for.
  function send(event) {
    if (event.target.closest?.('[data-write-only="form"], [data-wo-reply]') && field) sending = Date.now() + 8000;
  }
  document.addEventListener("click", event => {
    const button = event.target.closest?.('[data-testid="tweetButtonInline"]');
    if (usable(button)) send(event);
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && usable(inComposer("tweetButtonInline") ||
        document.querySelector('[data-wo-reply] [data-testid="tweetButtonInline"]'))) send(event);
  }, true);

  // Runs once the signed-in account and its library are known.
  async function use(name) {
    field = null;
    // The account control can vanish for a moment while X redraws.
    if (owner === name && open.length) {
      ready = true;
      changed();
      return route();
    }
    ready = false;
    const key = "tabs:" + name;
    const state = await store.get(key).then(data => data[key], () => null);
    if (name !== account) return;
    owner = name;
    const restored = state?.open?.length;
    open = restored ? state.open : [create("write")];
    current = open.some(tab => tab.id === state?.current) ? state.current : open[0].id;
    field = null;
    ready = true;
    // A first visit to a post or profile needs no empty tab beside it.
    const spot = place(location.pathname);
    if (!restored && spot && spot.kind !== "write") {
      open = [create(spot.kind, spot.path)];
      current = open[0].id;
    }
    // The app was opened by a link to a post. Give it a tab of its own.
    if (restored && spot?.kind === "post" && !open.some(tab => fits(tab, spot))) {
      const next = create(spot.kind, spot.path);
      open.push(next);
      current = next.id;
    }
    changed();
    route();
    attachDraftButton(document.querySelector('[data-write-only="form"]'));
  }

  chrome.runtime.onMessage.addListener(message => {
    if (message === "new-tab" && host.isConnected) insert(create("write"));
    // A link from the browser. Without the tabs on screen, load it like any page.
    if (message.open) {
      if (ready && host.isConnected) tabs.open(message.open);
      else location.assign(message.open);
    }
  });

  return {
    get ready() { return ready; },
    get current() { return current; },
    render, route, attach, use, activate,
    list:() => open.map(tab => ({
      id:tab.id, draft:tab.draft, active:tab.id === current, icon:iconFor(tab), label:label(tab),
      path:tab.kind === "post" ? "/" + account + "/status/" + tab.path.split("/").pop() : tab.path
    })),
    open(path) {
      const spot = place(path);
      if (!spot) return canLeave() && travel(path);
      if (spot.kind === "write") return this.write();
      const known = open.find(tab => fits(tab, spot));
      return known ? activate(known.id) : insert(create(spot.kind, spot.path));
    },
    // The tab a post was written in becomes that post.
    published(path) {
      attach();
      capture();
      sending = 0;
      const tab = active();
      if (tab?.kind !== "write") return this.open(path);
      if (!blank(tab) || !canLeave()) return;
      const next = create("post", path);
      open.splice(open.indexOf(tab), 1, next);
      return show(next);
    },
    // The sidebar's New post goes to an empty tab before it adds another.
    write() {
      const tab = active();
      const empty = tab && blank(tab) ? tab : open.find(blank);
      return empty ? activate(empty.id) : insert(create("write"));
    },
    async openDraft(row) {
      const known = open.find(tab => tab.draft === row.id);
      if (known) return activate(known.id);
      const tab = active();
      if (!tab || !blank(tab)) return insert(create("write", "", row.text, row.id));
      if (!canLeave()) return false;
      tab.text = row.text;
      tab.draft = row.id;
      return show(tab);
    },
    saved(row) {
      const tab = active();
      if (tab?.kind !== "write") return;
      tab.draft = row.id;
      changed();
    },
    forget(id) {
      for (const tab of open) if (tab.draft === id) tab.draft = null;
      changed();
    },
    // X has taken a scheduled post. Return to the tab it was scheduled from.
    async finish(back) {
      await until(() => !field?.isConnected || !readText(field).trim(), 3000);
      capture();
      sending = 0;
      const tab = active();
      if (!tab || !blank(tab) || tab.id === back) return;
      const next = open.find(other => other.id === back);
      if (!next) return;
      open.splice(open.indexOf(tab), 1);
      await show(next);
    }
  };
})();
