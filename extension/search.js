// One search over open tabs, drafts, scheduled posts and published posts.
const finderStyle = document.createElement("style");
finderStyle.textContent = `
#finder{width:min(640px,94vw);margin:min(140px,12dvh) auto auto;padding:0;overflow:hidden;font:14px/20px system-ui;color:#cacaca}
#finder label{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #ffffff1c}
#finder input{flex:1;min-width:0;padding:0;font-size:16px;line-height:24px;color:#f5f5f5;outline:none}
#finder input::placeholder{color:#969696}
#finder label button{padding:2px 6px;font-size:13px;line-height:19.5px;color:#aaa;background:#ffffff12}
#found{display:flex;flex-direction:column;gap:8px;max-height:min(520px,60dvh);overflow:auto;padding:8px;scrollbar-width:thin;scrollbar-color:#444 transparent}
#found h4{margin:0;padding:6px 10px 4px;font:510 14px/20px system-ui;color:#aaa}
#found button{width:100%}
#found button:hover{background:none;color:inherit}
#found button[aria-selected=true]{background:#ffffff14;color:#f5f5f5}
#found svg{width:16px;height:16px}
#found time{margin-left:auto;padding-left:12px;flex:none;font-size:13px;color:#aaa}
#found p{margin:0;padding:24px 10px;text-align:center}
#finder footer{display:flex;gap:16px;padding:10px 20px;border-top:1px solid #ffffff1c;font-size:13px;line-height:19.5px;color:#969696}
`;
const finder = document.createElement("dialog");
finder.id = "finder";
finder.setAttribute("aria-label", "Search");
finder.innerHTML = `
<label>${icon("search")}<input role="combobox" aria-expanded="true" aria-controls="found" autocomplete="off" spellcheck="false">
<button type="button" aria-label="Close search">esc</button></label>
<div id="found" role="listbox" aria-label="Results"></div>
<footer><span>↑↓&ensp;Move</span><span>return&ensp;Open</span></footer>`;
panel.append(finderStyle, finder);
const query = finder.querySelector("input");
const found = get("#found");

function dayOf(date) {
  const start = new Date().setHours(0, 0, 0, 0);
  if (date >= start) return "Today";
  if (date >= new Date(start).setDate(new Date(start).getDate() - 1)) return "Yesterday";
  const sameYear = new Date(date).getFullYear() === new Date().getFullYear();
  return new Date(date).toLocaleDateString([], {month:"short", day:"numeric", year:sameYear ? undefined : "numeric"});
}

function results(words) {
  const matches = text => words.every(word => text.toLowerCase().includes(word));
  const limit = words.length ? 8 : 4;
  const open = tabs ? tabs.list() : [];
  const drafts = new Set(open.map(tab => tab.draft));
  const posts = new Set(open.map(tab => tab.path));
  const from = (rows, view) => {
    const picked = [];
    for (const row of rows) {
      if (picked.length === limit) break;
      if (matches(row.text)) picked.push(view(row));
    }
    return picked;
  };
  return [
    ["Open tabs", open.filter(tab => !tab.active && matches(tab.label)).slice(0, limit)
      .map(tab => ({icon:tab.icon, text:tab.label, run:() => tabs.activate(tab.id)}))],
    ["Drafts", from(sortedRows.filter(row => row.type === "drafts" && !drafts.has(row.id)),
      row => ({icon:"pen", text:row.text, note:dayOf(row.date), run:() => openDraft(row)}))],
    ["Scheduled", from(upcoming(),
      row => ({icon:"schedule", text:row.text, note:timeLabel(row.at), run:() => openScheduledList(row)}))],
    ["My posts", from(sortedRows.filter(row => row.type === "threads" && !posts.has(postPath(row))),
      row => ({icon:"x", text:row.text, note:dayOf(row.date), run:() => visit(postPath(row))}))]
  ].filter(([, rows]) => rows.length);
}

function pick(option) {
  for (const other of found.querySelectorAll("button")) other.setAttribute("aria-selected", String(other === option));
  if (option) query.setAttribute("aria-activedescendant", option.id);
  else query.removeAttribute("aria-activedescendant");
}

function showResults() {
  const groups = results(query.value.toLowerCase().split(/\s+/).filter(Boolean));
  found.replaceChildren();
  let count = 0;
  for (const [title, rows] of groups) {
    const group = document.createElement("div");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", title);
    const heading = document.createElement("h4");
    heading.textContent = title;
    group.append(heading);
    for (const row of rows) {
      const option = document.createElement("button");
      option.id = "found-" + count++;
      option.tabIndex = -1;
      option.setAttribute("role", "option");
      option.innerHTML = icon(row.icon) + "<span></span>";
      option.lastChild.textContent = row.text;
      if (row.note) {
        const note = document.createElement("time");
        note.textContent = row.note;
        option.append(note);
      }
      option.onpointermove = () => pick(option);
      option.onclick = () => { finder.close(); row.run(); };
      group.append(option);
    }
    found.append(group);
  }
  finder.querySelector("footer").hidden = !count;
  if (!count) {
    const empty = document.createElement("p");
    empty.textContent = query.value.trim() ? `No matches for “${query.value.trim()}”` : "Nothing to search yet";
    found.append(empty);
  }
  found.scrollTop = 0;
  pick(found.querySelector("button"));
}

function openSearch() {
  if (finder.open) return finder.close();
  if (panel.querySelector("dialog[open]")) return;
  if (libraryChanged) renderLibrary();
  query.placeholder = tabs ? "Search tabs, drafts and posts" : "Search drafts and posts";
  query.value = "";
  showResults();
  finder.showModal();
  query.focus();
}
get("#search").onclick = openSearch;
query.oninput = showResults;
finder.querySelector("label button").onclick = () => finder.close();
// The dialog itself is only the target when the backdrop is clicked.
finder.onclick = event => { if (event.target === finder) finder.close(); };
finder.onkeydown = event => {
  if (event.isComposing) return;
  const options = Array.from(found.querySelectorAll("button"));
  const index = options.findIndex(option => option.getAttribute("aria-selected") === "true");
  if (event.key === "Enter" && event.target === query) {
    event.preventDefault();
    options[index]?.click();
  } else if (["ArrowDown", "ArrowUp"].includes(event.key) && options.length) {
    event.preventDefault();
    const next = options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length];
    pick(next);
    next.scrollIntoView({block:"nearest"});
  }
};
window.addEventListener("keydown", event => {
  if (event.key.toLowerCase() !== "k" || event.shiftKey || event.altKey || !host.isConnected ||
      (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat) openSearch();
}, true);
