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
// The desktop app fills this in from its own tabs.js. Chrome has no tabs.
let tabs = null;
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
  close: "M6 6L18 18M18 6L6 18",
  plus: "M5 12H19M12 5V19"
};
// Drawn on an 18px grid.
const finePaths = {
  settings: "M9.165 1.5H8.835C8.43718 1.5 8.05564 1.65804 7.77434 1.93934C7.49304 2.22064 7.335 2.60218 7.335 3V3.135C7.33473 3.39804 7.26529 3.65639 7.13365 3.88413C7.00201 4.11186 6.8128 4.30098 6.585 4.4325L6.2625 4.62C6.03447 4.75165 5.7758 4.82096 5.5125 4.82096C5.24919 4.82096 4.99053 4.75165 4.7625 4.62L4.65 4.56C4.3058 4.36145 3.89688 4.30758 3.513 4.41023C3.12913 4.51288 2.80166 4.76365 2.6025 5.1075L2.4375 5.3925C2.23895 5.7367 2.18508 6.14562 2.28773 6.5295C2.39038 6.91338 2.64115 7.24084 2.985 7.44L3.0975 7.515C3.32421 7.64588 3.51271 7.83382 3.64429 8.06012C3.77586 8.28643 3.84592 8.54323 3.8475 8.805V9.1875C3.84855 9.45182 3.77974 9.71171 3.64803 9.94088C3.51633 10.17 3.32641 10.3603 3.0975 10.4925L2.985 10.56C2.64115 10.7592 2.39038 11.0866 2.28773 11.4705C2.18508 11.8544 2.23895 12.2633 2.4375 12.6075L2.6025 12.8925C2.80166 13.2363 3.12913 13.4871 3.513 13.5898C3.89688 13.6924 4.3058 13.6386 4.65 13.44L4.7625 13.38C4.99053 13.2483 5.24919 13.179 5.5125 13.179C5.7758 13.179 6.03447 13.2483 6.2625 13.38L6.585 13.5675C6.8128 13.699 7.00201 13.8881 7.13365 14.1159C7.26529 14.3436 7.33473 14.602 7.335 14.865V15C7.335 15.3978 7.49304 15.7794 7.77434 16.0607C8.05564 16.342 8.43718 16.5 8.835 16.5H9.165C9.56282 16.5 9.94436 16.342 10.2257 16.0607C10.507 15.7794 10.665 15.3978 10.665 15V14.865C10.6653 14.602 10.7347 14.3436 10.8663 14.1159C10.998 13.8881 11.1872 13.699 11.415 13.5675L11.7375 13.38C11.9655 13.2483 12.2242 13.179 12.4875 13.179C12.7508 13.179 13.0095 13.2483 13.2375 13.38L13.35 13.44C13.6942 13.6386 14.1031 13.6924 14.487 13.5898C14.8709 13.4871 15.1983 13.2363 15.3975 12.8925L15.5625 12.6C15.7611 12.2558 15.8149 11.8469 15.7123 11.463C15.6096 11.0791 15.3588 10.7517 15.015 10.5525L14.9025 10.4925C14.6736 10.3603 14.4837 10.17 14.352 9.94088C14.2203 9.71171 14.1515 9.45182 14.1525 9.1875V8.8125C14.1515 8.54818 14.2203 8.28829 14.352 8.05912C14.4837 7.82995 14.6736 7.63966 14.9025 7.5075L15.015 7.44C15.3588 7.24084 15.6096 6.91338 15.7123 6.5295C15.8149 6.14562 15.7611 5.7367 15.5625 5.3925L15.3975 5.1075C15.1983 4.76365 14.8709 4.51288 14.487 4.41023C14.1031 4.30758 13.6942 4.36145 13.35 4.56L13.2375 4.62C13.0095 4.75165 12.7508 4.82096 12.4875 4.82096C12.2242 4.82096 11.9655 4.75165 11.7375 4.62L11.415 4.4325C11.1872 4.30098 10.998 4.11186 10.8663 3.88413C10.7347 3.65639 10.6653 3.39804 10.665 3.135V3C10.665 2.60218 10.507 2.22064 10.2257 1.93934C9.94436 1.65804 9.56282 1.5 9.165 1.5ZM11.25 9C11.25 9.59674 11.0129 10.169 10.591 10.591C10.169 11.0129 9.59674 11.25 9 11.25C8.40326 11.25 7.83097 11.0129 7.40901 10.591C6.98705 10.169 6.75 9.59674 6.75 9C6.75 8.40326 6.98705 7.83097 7.40901 7.40901C7.83097 6.98705 8.40326 6.75 9 6.75C9.59674 6.75 10.169 6.98705 10.591 7.40901C11.0129 7.83097 11.25 8.40326 11.25 9Z",
  schedule: "M15.375 7.5V4.875C15.375 4.47718 15.217 4.09564 14.9357 3.81434C14.6544 3.53304 14.2728 3.375 13.875 3.375H4.125C3.72718 3.375 3.34564 3.53304 3.06434 3.81434C2.78304 4.09564 2.625 4.47718 2.625 4.875V13.875C2.625 14.2728 2.78304 14.6544 3.06434 14.9357C3.34564 15.217 3.72718 15.375 4.125 15.375H7.5M6 1.875V4.875M12 1.875V4.875M2.625 7.125H15.375M12.375 10.95V12.75L13.575 13.575M16.125 12.75C16.125 13.2425 16.028 13.7301 15.8395 14.1851C15.6511 14.64 15.3749 15.0534 15.0267 15.4017C14.6784 15.7499 14.265 16.0261 13.8101 16.2145C13.3551 16.403 12.8675 16.5 12.375 16.5C11.8825 16.5 11.3949 16.403 10.9399 16.2145C10.485 16.0261 10.0716 15.7499 9.72335 15.4017C9.37513 15.0534 9.09891 14.64 8.91045 14.1851C8.722 13.7301 8.625 13.2425 8.625 12.75C8.625 11.7554 9.02009 10.8016 9.72335 10.0983C10.4266 9.39509 11.3804 9 12.375 9C13.3696 9 14.3234 9.39509 15.0267 10.0983C15.7299 10.8016 16.125 11.7554 16.125 12.75Z"
};
function icon(name) {
  if (name === "x") return '<svg class="logo" aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M18.9 2H22L14.4 10.7L23.3 22H16.3L10.8 14.8L4.5 22H1.3L9.3 12.9L0.8 2H8L13 8.6Z M17.4 20H19.3L7 3.9H4.9Z"/></svg>';
  if (finePaths[name]) return '<svg class="fine" aria-hidden="true" viewBox="0 0 18 18"><path d="'+finePaths[name]+'"/></svg>';
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
}
const mac = /Mac/.test(navigator.platform);
const shortcut = mac ? "⌘" : "Ctrl ";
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
header{display:flex;align-items:center;gap:6px}
header{justify-content:space-between;margin-bottom:12px}
aside header{gap:4px;margin-bottom:11px}
aside header button,#account>*{padding:10px}
#search{margin-left:auto}
#account{display:flex;justify-content:space-between;flex:none;border-top:1px solid #ffffff1a;padding-top:6px}
#profile{padding:7px}
#profile svg{margin:3px}
#avatar{width:24px;height:24px;border-radius:7px;object-fit:cover}
aside:has(#options:popover-open) #settings,#profile[aria-current]{background:#ffffff13;color:#f5f5f5}
[popover]{position:fixed;inset:auto;margin:0;padding:6px;background:#222;color:#cacaca;
border:1px solid #ffffff1a;border-radius:14px;box-shadow:0 10px 24px #0005}
[popover]>*{width:100%}
#options{bottom:57px;left:calc(min(var(--wo-width,270px),92vw) - 206px);width:200px}
#schedule{width:248px}
#schedule time,.row time{margin-left:auto;flex:none;color:#969696;font-size:13px;line-height:19.5px}
.row time{margin-right:10px}
#schedule form{display:flex;flex-direction:column;gap:6px}
#schedule input{width:100%;padding:8px 10px;background:#ffffff0c;border:1px solid #ffffff20;border-radius:9px}
#schedule form button{justify-content:center}
button,a,input{font:inherit;color:inherit;background:transparent;border:none}
button,a{display:flex;align-items:center;text-align:left;gap:8px;padding:8px 10px;border-radius:9px;cursor:pointer;text-decoration:none}
button:hover,a:hover,.primary{background:#ffffff13;color:#f5f5f5}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #ffffff}
svg{width:18px;height:18px;flex:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;fill:none}
svg.fine{stroke-width:1.275}
svg.logo{fill:currentColor;stroke:none}
.glass{top:18px;padding:11px}
#open{left:18px;gap:18px}
#wallpapers{width:100%}
#gallery{width:min(860px,94vw);max-height:90dvh}
#choices{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
#choices button{display:block;min-width:0;padding:5px;text-align:center;font-size:13px}
#choices button[aria-pressed=true]{outline:1px solid white;background:#ffffff14}
#choices span{display:block;aspect-ratio:16/10;background:#181818 center/cover;border-radius:9px;margin-bottom:6px}
@media(max-width:700px){#choices{grid-template-columns:repeat(2,1fr)}}

section{overflow:auto;flex:1;scrollbar-width:thin;scrollbar-color:#444 transparent}
h3{font:500 14px/20px system-ui;color:#aaa;margin:24px 0 2px}
h3 button{gap:4px;padding-block:6px}
h3 svg{width:14px}
h3 button[aria-expanded=false] svg{transform:rotate(-90deg)}
p{font-size:13px;color:#969696;line-height:1.5;margin:6px 10px}
section button,section a{width:100%}
span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .action svg{width:15px;height:15px}
dialog{width:min(540px,94vw);color:white;padding:20px;background:#191919c9}
dialog::backdrop{background:#00000059;backdrop-filter:blur(5px)}
.row{display:flex;align-items:center;border-radius:9px}
.row>button:first-child{flex:1;min-width:0}
.row .action{width:auto;padding:6px;opacity:.65}
.row .action:is(:hover,:focus-visible){opacity:1;background:none}
.row.active{background:#ffffff13;color:#f5f5f5}
/* Copy and delete keep their space. The calendar and the time swap in on hover. */
@media(hover:hover){
 .row:not(:hover,:focus-within,.open) .action{opacity:0}
 .row:not(:hover,:focus-within,.open) .late,.row.confirm .late{display:none}
 .row:is(:hover,:focus-within,.open) time{display:none}
}
#notice{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#242424;color:white;padding:12px 20px;border-radius:20px;z-index:6}
aside{transition:transform 260ms cubic-bezier(.2,.8,.2,1),visibility 260ms}
aside[inert]{transform:translateX(-102%);visibility:hidden}
#open{transition:opacity 180ms,transform 220ms}
#open[inert]{opacity:0;transform:translateX(-16px);pointer-events:none}
#resize{position:absolute;right:-5px;top:0;width:11px;height:100%;cursor:col-resize;touch-action:none}
#resize:is(:hover,:focus-visible,:active)::after{content:"";position:absolute;inset:0 4px;background:#fff7}
@media(prefers-reduced-motion:reduce){aside,#open{transition:none}}
#threads a[aria-current]{background:#ffffff13;color:white}
#more{color:#aaa}
</style>
<button class="glass" id="open" aria-label="Open sidebar">${icon("sidebar")}</button>

<aside aria-label="Writing sidebar">
<div id="resize" role="separator" aria-orientation="vertical" aria-label="Sidebar width" tabindex="0" aria-valuemin="220" aria-valuemax="480" title="Drag to resize · Double-click to reset"></div>
<header><button id="collapse" aria-label="Close sidebar">${icon("sidebar")}</button>
<button id="search" aria-label="Search" title="Search (${shortcut}K)">${icon("search")}</button></header>
<button class="primary" id="new">${icon("pen")} New post</button>
<a href="/home" id="write">${icon("pen")} Back to writing</a>
<section>
<h3><button aria-expanded="true" aria-controls="drafts">Drafts ${icon("down")}</button></h3>
<div id="drafts"></div>
<h3><button aria-expanded="true" aria-controls="scheduled">Scheduled ${icon("down")}</button></h3>
<div id="scheduled"></div>
<h3><button aria-expanded="true" aria-controls="posts">My posts ${icon("down")}</button></h3>
<div id="posts"><div id="threads"></div>
<button id="more" hidden>Show more</button></div>
</section>
<div id="account">
<a id="profile" aria-label="My profile" title="My profile">${icon("profile")}<img id="avatar" alt="" hidden></a>
<button id="settings" popovertarget="options" aria-label="Settings" title="Settings">${icon("settings")}</button>
</div>
<div id="options" popover>
<button id="wallpapers">${icon("picture")} Backgrounds</button>
<a href="/compose/post/unsent/drafts">${icon("save")} X drafts</a>
<button id="import">${icon("archive")} Import X archive</button>
</div>
<input id="files" type="file" accept=".js,.json" multiple hidden>
</aside>
<div id="schedule" popover></div>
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
    get("#write").hidden = writing || Boolean(tabs);
    get("#new").hidden = !writing && !tabs;
    get("#new").classList.toggle("primary", writing);

    get("#profile").toggleAttribute("aria-current", location.pathname.toLowerCase() === "/" + account);
    if (libraryChanged) renderLibrary();
    for (const link of panel.querySelectorAll("#threads a")) {
      if (link.pathname === location.pathname.toLowerCase()) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    }
    applyScene(selected);
    tabs?.route();
  } else {
    if (!tabs) editing = null;
    for (const dialog of panel.querySelectorAll("dialog[open]")) dialog.close();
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
    sortedRows = Object.values(items).filter(row => row.type !== "threads" || row.original)
      .sort((a,b) => b.date - a.date);
    libraryChanged = false;
  }
  for (const type of ["drafts", "scheduled", "threads"]) {
    const list = get("#" + type);
    const rows = type === "scheduled" ? upcoming() : sortedRows.filter(row => row.type === type);
    list.replaceChildren();
    if (type === "threads") {
      get('[aria-controls="posts"]').setAttribute("aria-label", "My posts, " + rows.length);
      get("#more").hidden = rows.length <= visibleThreads;
      rows.splice(visibleThreads);
    }
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.textContent = type === "drafts" ? "No drafts yet" :
        type === "scheduled" ? "Nothing scheduled" : "Open your profile to see your posts here.";
      list.append(empty);
    }
    for (const row of rows) {
      if (type === "scheduled") {
        list.append(scheduledRow(row));
        continue;
      }
      const isDraft = type === "drafts";
      const link = document.createElement(isDraft ? "button" : "a");
      if (isDraft) link.onclick = () => openDraft(row);
      else {
        link.href = postPath(row);
        link.dataset.post = row.id;
        if (location.pathname.toLowerCase() === link.pathname) link.setAttribute("aria-current", "page");
      }
      link.innerHTML = (isDraft ? icon("pen") : "") + "<span></span>";
      link.lastChild.textContent = row.text || "Untitled draft";
      link.title = isDraft ? row.text : "Read post and replies";
      list.append(isDraft ? draftRow(row, link) : link);
    }
  }
  tabs?.render();
}

function postPath(row) {
  return "/" + account + "/status/" + row.id;
}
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
    renderLibrary();
    get("#profile").hidden = !name;
    get("#profile").href = "/" + name;
    showAvatar("");
    if (!name) return;
    store.get(null).then(data => {
      if (name !== account) return;
      items = Object.fromEntries(Object.entries(data).filter(([key]) => key.startsWith(name + ":")));
      libraryChanged = true;
      loaded = true;
      if (!avatar) showAvatar(data["avatar:" + name] || "");
      tabs?.use(name);
      attachDraftButton(document.querySelector('[data-write-only="form"]'));
      renderLibrary();
      if (profileColumn) collectThreads(profileColumn.querySelectorAll("article"));
      explainScheduledList();
    });
  }
  if (!account) return;
  const photo = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"] img')?.src;
  if (photo && photo !== avatar && photo.startsWith("https://pbs.twimg.com/")) {
    showAvatar(photo);
    store.set({["avatar:" + account]:photo});
  }
}

// X's own profile photo. The outline icon stands in until X supplies one.
let avatar = "";
function showAvatar(source) {
  avatar = source;
  get("#avatar").hidden = !source;
  get("#profile svg").style.display = source ? "none" : "";
  if (source) get("#avatar").src = source;
  else get("#avatar").removeAttribute("src");
}
get("#avatar").onerror = () => showAvatar("");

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

// X keeps each paragraph in its own block.
function readText(target) {
  const blocks = target.querySelectorAll('[data-block="true"]');
  return blocks.length ? Array.from(blocks, block => block.textContent).join("\n") : target.innerText;
}
const plain = text => (text || "").replace(/\s+/g, " ").trim();
const same = (a, b) => plain(a) === plain(b);

function until(check, time = 4000) {
  const end = Date.now() + time;
  return new Promise(resolve => {
    (function poll() {
      const value = check();
      if (value || Date.now() > end) resolve(value || null);
      else setTimeout(poll, 50);
    })();
  });
}

function go(path) {
  const nativeLink = document.querySelector(`a[href="${CSS.escape(path)}" i]:not([target="_blank"])`);
  if (nativeLink) nativeLink.click();
  // A full load makes the browser warn before an attachment is lost.
  else if (attached(document.querySelector('[data-write-only="form"], [data-wo-reply]'))) location.assign(path);
  else routeTo(path);
}

// X's router follows Back and Forward, so add the page to the history and report
// a move to it. X then keeps its session and cached posts instead of reloading.
function routeTo(path) {
  const before = document.querySelector('[data-write-only="form"], main article') || document.querySelector("main");
  const state = {key:Math.random().toString(36).slice(2, 8), state:{}};
  history.pushState(state, "", path);
  window.dispatchEvent(new PopStateEvent("popstate", {state}));
  // Load the page normally if X ignored that.
  const id = path.match(/\/status\/(\d+)/)?.[1];
  setTimeout(() => {
    if (location.pathname !== path) return;
    const arrived = path.startsWith("/compose/") ? document.querySelector('[role="dialog"]') :
      !before?.isConnected || (id && document.querySelector(`main article a[href*="/status/${id}"]`));
    if (!arrived) location.replace(path);
  }, 2500);
}

// Prefer X's own links, and its router for posts outside the mounted page.
get("aside").addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  visit(link.pathname);
});
async function visit(path) {
  if (!wide.matches) { expanded = false; layout(); }
  if (path === location.pathname) return window.scrollTo(0, 0);
  if (tabs) return tabs.open(path);

  const target = editor();
  const text = target && readText(target);
  if (text?.trim() && account && !Object.values(items).some(row => row.type === "drafts" && row.text === text)) {
    const draft = {type:"drafts", id:editing || crypto.randomUUID(), date:Date.now(), text};
    try {
      await store.set({[keyFor(draft)]:draft});
    } catch {
      return notice("Couldn’t save this text. Copy it before leaving.");
    }
  }
  go(path);
}
