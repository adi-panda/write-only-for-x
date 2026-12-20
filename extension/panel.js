// Keep local notes outside X's DOM and give each account its own library.
const host = document.createElement("div");
const panel = host.attachShadow({ mode: "closed" });
const get = selector => panel.querySelector(selector);
const store = chrome.storage.local;
const wide = matchMedia("(min-width: 1060px)");

let account = "";
let items = {};
let expanded = wide.matches;
let editing;
const paths = {
  sidebar: "M4 4H20Q22 4 22 6V18Q22 20 20 20H4Q2 20 2 18V6Q2 4 4 4ZM9 4V20",
  pen: "M14 4H6Q3 4 3 7V18Q3 21 6 21H17Q20 21 20 18V10M10 14L11 10L19 2L22 5L14 13Z",
  save: "M5 4Q5 2 7 2H17Q19 2 19 4V22L12 17L5 22Z",
  search: "M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22",
  arrow: "M5 19L19 5M7 5H19V17",
  down: "M6 9L12 15L18 9",
  archive: "M3 4H21V9H3ZM5 9V20H19V9M10 13H14",
  profile: "M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21V19Q4 14 12 14T20 19V21",
  picture: "M3 3H21V21H3ZM3 17L9 11L14 16L17 13L21 17M16 7A1.5 1.5 0 1 0 16 10A1.5 1.5 0 1 0 16 7",
  copy: "M8 8H21V21H8ZM4 16H3V3H16V4",
  close: "M6 6L18 18M18 6L6 18"
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
}
panel.innerHTML = `
<style>
:host {all:initial;color-scheme:dark;font:14px system-ui;color:#fafafa}
* {box-sizing:border-box}
[hidden]{display:none!important}
.glass,dialog{background:linear-gradient(135deg,#242424de,#111111dd);border:1px solid #ffffff26;
 backdrop-filter:blur(24px) saturate(120%);box-shadow:inset 0 1px #ffffff12,0 12px 48px #0003;border-radius:24px}
aside,.glass{position:fixed;z-index:5}
:host([data-loading]) :is(aside,#open){z-index:2147483647}
aside{inset:0 auto 0 0;width:min(var(--wo-width,270px),92vw);background:#111;
display:flex;flex-direction:column;padding:6px;color:#cacaca;font:14px/20px system-ui}
header,label{display:flex;align-items:center;gap:6px}
header{justify-content:space-between;margin-bottom:12px}
aside header{gap:4px;margin-bottom:9px;color:#bbb}
aside header button{padding:10px}
#brand{margin-right:auto;color:#fafafa;font-size:18px;font-weight:600;letter-spacing:-.6px;gap:7px}
#brand svg{width:14px;color:#aaa}
#brand .brand{width:19px;height:19px;fill:currentColor;color:white;stroke:none}
#options{position:fixed;inset:52px auto auto 10px;margin:0;padding:5px;width:200px;
background:#222;color:#eee;border:1px solid #ffffff1a;border-radius:14px;box-shadow:0 10px 24px #0005}
#options>*{width:100%}
button,a,input{font:inherit;color:inherit;background:transparent;border:none}
button,a{display:flex;align-items:center;text-align:left;gap:8px;padding:8px 10px;border-radius:9px;cursor:pointer;text-decoration:none}
button:hover,a:hover,.primary{background:#ffffff13;color:#f5f5f5}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #ffffff}
svg{width:18px;height:18px;flex:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;fill:none}
.glass{top:18px;padding:11px}
#open{left:18px;gap:18px}
#wallpapers{width:100%}
#gallery{width:min(860px,94vw);max-height:90dvh}
#choices{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
#choices button{display:block;min-width:0;padding:5px;text-align:center;font-size:13px}
#choices button[aria-pressed=true]{outline:1px solid white;background:#ffffff14}
#choices span{display:block;aspect-ratio:16/10;background:#181818 center/cover;border-radius:9px;margin-bottom:6px}
@media(max-width:700px){#choices{grid-template-columns:repeat(2,1fr)}}

label{background:#222;border:1px solid #ffffff20;padding:7px 10px;border-radius:10px;margin:0 4px 10px}
input{width:100%;min-width:0}
input::placeholder{color:#aaa}
label:focus-within{border-color:#aaa}
label input:focus-visible{outline:none}
section{overflow:auto;flex:1;scrollbar-width:thin;scrollbar-color:#444 transparent}
h3{font:500 14px/20px system-ui;color:#aaa;margin:24px 0 2px}
h3 button{gap:4px;padding-block:6px}
h3 svg{width:14px}
h3 button[aria-expanded=false] svg{transform:rotate(-90deg)}
p{font-size:13px;color:#969696;line-height:1.5;margin:6px 10px}
section button,section a{width:100%}
span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.draft-row .action svg{width:15px}
@media(hover:hover){.draft-row:not(:hover,:focus-within) .action{opacity:0}}
dialog{width:min(540px,94vw);color:white;padding:20px;background:#191919c9}
dialog::backdrop{background:#00000059;backdrop-filter:blur(5px)}
.draft-row{display:flex;align-items:center}
.draft-row>button:first-child{flex:1;min-width:0}
.draft-row .action{width:auto;padding:6px;opacity:.65}
.draft-row .action:hover,.draft-row .action:focus-visible{opacity:1}
.draft-row.active{background:#ffffff12;border-radius:12px}
#notice{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#242424;color:white;padding:12px 20px;border-radius:20px;z-index:6}
aside{transition:transform 260ms cubic-bezier(.2,.8,.2,1),visibility 260ms}
aside[inert]{transform:translateX(-102%);visibility:hidden}
#open{transition:opacity 180ms,transform 220ms}
#open[inert]{opacity:0;transform:translateX(-16px);pointer-events:none}
#resize{position:absolute;right:-5px;top:0;width:11px;height:100%;cursor:col-resize;touch-action:none}
#resize:is(:hover,:focus-visible,:active)::after{content:"";position:absolute;inset:0 4px;background:#fff7}
@media(prefers-reduced-motion:reduce){aside,#open{transition:none}}
#threads a[aria-current],#profile[aria-current]{background:#ffffff13;color:white}
#more{color:#aaa}
</style>
<button class="glass" id="open" aria-label="Open sidebar">${icon("sidebar")}</button>

<aside aria-label="Writing sidebar">
<div id="resize" role="separator" aria-orientation="vertical" aria-label="Sidebar width" tabindex="0" aria-valuemin="220" aria-valuemax="480" title="Drag to resize · Double-click to reset"></div>
<header><button id="brand" popovertarget="options" aria-label="Writer options"><svg class="brand" aria-label="X" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M18.9 2H22L14.4 10.7L23.3 22H16.3L10.8 14.8L4.5 22H1.3L9.3 12.9L0.8 2H8L13 8.6Z M17.4 20H19.3L7 3.9H4.9Z"/></svg>
Writer ${icon("down")}</button>
<button id="search" aria-label="Search drafts and posts" aria-expanded="false" aria-controls="filter">${icon("search")}</button>
<button id="collapse" aria-label="Close sidebar">${icon("sidebar")}</button></header>
<label id="filter" hidden>${icon("search")}<input type="search" placeholder="Search drafts and posts" aria-label="Search drafts and posts"></label>
<button class="primary" id="new">${icon("pen")} New post</button>
<a href="/home" id="write">${icon("pen")} Back to writing</a>
<a id="profile">${icon("profile")} My profile</a>
<section>
<h3><button aria-expanded="true" aria-controls="drafts">Drafts ${icon("down")}</button></h3>
<div id="drafts"></div>
<h3><button aria-expanded="true" aria-controls="posts">My posts ${icon("down")}</button></h3>
<div id="posts"><div id="threads"></div>
<button id="more" hidden>Show more</button></div>
</section>
<div id="options" popover>
<button id="wallpapers">${icon("picture")} Backgrounds</button>
<a href="/compose/post/unsent/drafts">${icon("save")} X drafts</a>
<button id="import">${icon("archive")} Import X archive</button>
</div>
<input id="files" type="file" accept=".js,.json" multiple hidden>
</aside>
<dialog id="gallery" aria-label="Backgrounds">
<header>Backgrounds<button id="dismiss" aria-label="Close backgrounds">${icon("close")}</button></header>
<div id="choices"></div>
</dialog>
<div id="notice" role="status" hidden></div>`;

get("#options").onclick = () => get("#options").hidePopover();
for (const button of panel.querySelectorAll("h3 button")) {
  const list = get("#" + button.getAttribute("aria-controls"));
  button.onclick = () => {
    list.hidden = !list.hidden;
    button.setAttribute("aria-expanded", String(!list.hidden));
  };
}

function toggleSearch() {
  const filter = get("#filter");
  const input = get("input");
  filter.hidden = !filter.hidden;
  get("#search").setAttribute("aria-expanded", String(!filter.hidden));
  if (filter.hidden) {
    input.value = "";
    input.oninput();
    get("#search").focus();
  } else {
    for (const button of panel.querySelectorAll('h3 button[aria-expanded="false"]')) button.click();
    input.focus();
  }
}
get("#search").onclick = toggleSearch;
get("input").onkeydown = event => {
  if (event.key === "Escape") toggleSearch();
};

function layout() {
  get("aside").inert = !expanded;
  get("#open").inert = expanded;
  document.documentElement.classList.toggle("wo-expanded", expanded && host.isConnected);
}
get("#collapse").onclick = () => { expanded = false; layout(); };
get("#open").onclick = () => { expanded = true; layout(); };
wide.onchange = () => { expanded = wide.matches; layout(); };

const grip = get("#resize");
let width = 270;
function resize(value) {
  width = Math.max(220, Math.min(480, Math.round(value)));
  document.documentElement.style.setProperty("--wo-width", width + "px");
  grip.setAttribute("aria-valuenow", width);
}
store.get("sidebarWidth").then(data => resize(data.sidebarWidth || 270));
grip.onpointerdown = event => {
  if (event.button !== 0) return;
  grip.setPointerCapture(event.pointerId);
  document.documentElement.classList.add("wo-resizing");
};
let pendingWidth;
let resizeFrame;
function commitWidth() {
  resizeFrame = null;
  resize(pendingWidth);
}
grip.onpointermove = event => {
  if (!grip.hasPointerCapture(event.pointerId)) return;
  pendingWidth = event.clientX;
  if (!resizeFrame) resizeFrame = requestAnimationFrame(commitWidth);
};
grip.onlostpointercapture = () => {
  if (resizeFrame) {
    cancelAnimationFrame(resizeFrame);
    commitWidth();
  }
  document.documentElement.classList.remove("wo-resizing");
  store.set({sidebarWidth:width});
};
grip.ondblclick = () => { resize(270); store.set({sidebarWidth:width}); };
grip.onkeydown = event => {
  if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  resize(width + (event.key === "ArrowLeft" ? -10 : 10));
  store.set({sidebarWidth:width});
};

const scenes = {
  loft: "After Hours", amalfi: "Amalfi", orbit: "Orbit", signal: "Signal",
  meadow: "Wildflower", abyss: "Abyss", night: "Original", plain: "Charcoal"
};
let selected = "loft";
let sceneMain;
function imageFor(name) {
  return name === "plain" ? "none" : `url("${chrome.runtime.getURL(name + ".png")}")`;
}
function applyScene(name) {
  if (!Object.hasOwn(scenes, name)) name = "loft";
  selected = name;
  document.documentElement.style.setProperty("--wo-wallpaper", imageFor(name));
  sceneMain?.style.setProperty("--write-only-scene", imageFor(name));
  for (const tile of get("#choices").children) {
    tile.setAttribute("aria-pressed", String(tile.value === name));
  }
}
get("#wallpapers").onclick = () => {
  const grid = get("#choices");
  if (!grid.childElementCount) {
    for (const [name, title] of Object.entries(scenes)) {
      const tile = document.createElement("button");
      tile.value = name;
      const preview = document.createElement("span");
      preview.style.backgroundImage = imageFor(name);
      tile.append(preview, title);
      tile.onclick = () => {
        applyScene(name);
        store.set({wallpaper: name});
        get("#gallery").close();
        if (!wide.matches) { expanded = false; layout(); }
      };
      grid.append(tile);
    }
  }
  applyScene(selected);
  get("#gallery").showModal();
};
get("#dismiss").onclick = () => get("#gallery").close();
store.get("wallpaper").then(({wallpaper}) => applyScene(wallpaper || "loft"));

function showPanel(main) {
  sceneMain = main || null;
  if (main) {
    if (!host.isConnected) document.body.append(host);
    const writing = !document.documentElement.classList.contains("wo-native");
    host.toggleAttribute("data-reading", !writing);
    get("#write").hidden = writing;
    get("#new").hidden = !writing;
    get("#new").classList.toggle("primary", writing);

    get("#profile").toggleAttribute("aria-current", location.pathname.toLowerCase() === "/" + account);
    if (libraryChanged) renderLibrary();
    for (const link of panel.querySelectorAll("#threads a")) {
      if (link.pathname === location.pathname.toLowerCase()) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    }
    applyScene(selected);
  } else {
    editing = null;
    get("#gallery").close();
    host.remove();
  }
  layout();
}

let noticeTimer;
function notice(message) {
  const box = get("#notice");
  box.textContent = message;
  box.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => box.hidden = true, 3500);
}

let visibleThreads = 50;
let sortedRows = [];
let libraryChanged = true;
let libraryFrame;
function scheduleLibrary() {
  if (libraryFrame || !host.isConnected) return;
  libraryFrame = requestAnimationFrame(renderLibrary);
}
get("#more").onclick = () => { visibleThreads += 50; renderLibrary(); };
function renderLibrary() {
  libraryFrame = null;
  if (libraryChanged) {
    sortedRows = Object.values(items).filter(row => row.type === "drafts" || row.original)
      .sort((a,b) => b.date - a.date);
    libraryChanged = false;
  }
  const query = get("input").value.toLowerCase();
  for (const type of ["drafts", "threads"]) {
    const list = get("#" + type);
    list.replaceChildren();
    const rows = sortedRows.filter(row =>
      row.type === type && (!query || row.text.toLowerCase().includes(query))
    );
    if (type === "threads") {
      get('[aria-controls="posts"]').setAttribute("aria-label", "My posts, " + rows.length);
      get("#more").hidden = rows.length <= visibleThreads;
      rows.splice(visibleThreads);
    }
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.textContent = query ? "No matches" : type === "drafts" ?
        "No drafts yet" : "Open your profile to see your posts here.";
      list.append(empty);
    }
    for (const row of rows) {
      const isDraft = type === "drafts";
      const link = document.createElement(isDraft ? "button" : "a");
      if (isDraft) link.onclick = () => openDraft(row);
      else {
        link.href = "/" + account + "/status/" + row.id;
        link.dataset.post = row.id;
        if (location.pathname.toLowerCase() === link.pathname) link.setAttribute("aria-current", "page");
      }
      link.innerHTML = (isDraft ? icon("pen") : "") + "<span></span>";
      link.lastChild.textContent = row.text || "Untitled draft";
      link.title = isDraft ? row.text : "Read post and replies";
      list.append(isDraft ? draftRow(row, link) : link);
    }
  }
}

get("input").oninput = () => { visibleThreads = 50; scheduleLibrary(); };
function keyFor(row) {
  return account + ":" + row.type + ":" + row.id;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.wallpaper) applyScene(changes.wallpaper.newValue || "loft");
  if (changes.sidebarWidth) resize(changes.sidebarWidth.newValue || 270);
  if (!account) return;
  for (const [key, change] of Object.entries(changes)) {
    if (!key.startsWith(account + ":")) continue;
    libraryChanged = true;
    if (change.newValue) items[key] = change.newValue;
    else delete items[key];
  }
  if (libraryChanged) scheduleLibrary();
});

let loaded = false;

get("#profile").hidden = true;
function syncAccount(profile, accountControl) {
  const handle = profile?.pathname.split("/")[1] || accountControl?.textContent.match(/@(\w+)$/)?.[1];
  const name = (handle || "").toLowerCase();
  if (account !== name) {
    stopPublishWatch();
    account = name;
    visibleThreads = 50;
    libraryChanged = true;
    loaded = false;
    items = {};
    editing = null;
    get("input").value = "";
    renderLibrary();
    get("#profile").hidden = !name;
    get("#profile").href = "/" + name;
    if (!name) return;
    store.get(null).then(data => {
      if (name !== account) return;
      items = Object.fromEntries(Object.entries(data).filter(([key]) => key.startsWith(name + ":")));
      libraryChanged = true;
      loaded = true;
      attachDraftButton(document.querySelector('[data-write-only="form"]'));
      renderLibrary();
      if (profileColumn) collectThreads(profileColumn.querySelectorAll("article"));
    });
  }

}

// Use only the signed-in user's own timestamp links, never the Home timeline.
function collectThreads(posts) {
  const additions = {};
  for (const post of posts) {
    if (!post.isConnected) continue;
    const entry = readArticle(post);
    if (!entry) continue;
    const original = entry.author === account && !isReply(post);
    post.toggleAttribute("data-wo-excluded", !original);
    if (!original) continue;
    const row = { type:"threads", original:true, id:entry.id, text:entry.text, date:entry.date };
    const key = keyFor(row);
    const old = items[key];
    if (!old?.original || (old.text !== row.text && !old.archive)) additions[key] = row;
  }
  if (!Object.keys(additions).length) return;
  store.set(additions);
}

panel.addEventListener("keydown", event => event.stopPropagation());
function editor() {
  return document.querySelector('[data-write-only="form"] [contenteditable="true"]');
}

// Prefer X's own links so its router can keep the current app session alive.
// For posts outside the mounted page, use a normal same-tab navigation.
get("aside").addEventListener("click", async event => {
  const link = event.target.closest("a");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const path = link.pathname;
  if (!wide.matches) { expanded = false; layout(); }
  if (path === location.pathname) return window.scrollTo(0, 0);

  const text = editor()?.innerText;
  if (text?.trim() && account && !Object.values(items).some(row => row.type === "drafts" && row.text === text)) {
    const draft = {type:"drafts", id:editing || crypto.randomUUID(), date:Date.now(), text};
    try {
      await store.set({[keyFor(draft)]:draft});
    } catch {
      return notice("Couldn’t save this text. Copy it before leaving.");
    }
  }
  const nativeLink = document.querySelector(`a[href="${CSS.escape(path)}" i]:not([target="_blank"])`);
  if (nativeLink) nativeLink.click();
  else location.assign(path);
});
