// X's own scheduler holds the post and sends it. The sidebar fills X's form in,
// then lists the post once X's server has confirmed it.
const LIST = "/compose/post/unsent/scheduled";

let choosing = null;   // The draft whose time menu is open.
let scheduling = null; // The draft being handed to X.
let fresh = null;      // The post X accepted a moment ago.
let upcomingTimer;

function upcoming() {
  const now = Date.now();
  const rows = sortedRows.filter(row => row.type === "scheduled" && row.at > now).sort((a, b) => a.at - b.at);
  clearTimeout(upcomingTimer);
  if (rows.length) upcomingTimer = setTimeout(renderLibrary, Math.min(rows[0].at - now + 1000, 3600000));
  return rows;
}

function timeLabel(at) {
  const date = new Date(at);
  if (at - Date.now() > 6 * 86400000) {
    const sameYear = date.getFullYear() === new Date().getFullYear() || at - Date.now() < 180 * 86400000;
    return date.toLocaleDateString([], {month:"short", day:"numeric", year:sameYear ? undefined : "numeric"});
  }
  return dayAndHour(date);
}
function dayAndHour(date) {
  return date.toLocaleDateString([], {weekday:"short"}) + " " +
    date.toLocaleTimeString([], {hour:"numeric", minute:date.getMinutes() ? "2-digit" : undefined});
}

function scheduledRow(row) {
  const group = document.createElement("div");
  group.className = "row";
  group.classList.toggle("active", fresh === row.id);
  const link = document.createElement("button");
  link.innerHTML = icon("schedule") + "<span></span>";
  link.lastChild.textContent = row.text;
  link.title = row.text;
  link.onclick = () => openScheduledList(row);
  const time = document.createElement("time");
  time.dateTime = new Date(row.at).toISOString();
  time.textContent = timeLabel(row.at);
  time.title = new Date(row.at).toLocaleString([], {dateStyle:"full", timeStyle:"short"});
  const change = rowAction("schedule", "Change time", () => openScheduledList(row));
  const back = rowAction("close", "Move back to drafts", () => openScheduledList(row, true));
  change.classList.add("late");
  back.classList.add("late");
  group.append(link, time, change, back);
  return group;
}

// Only X can change or cancel what it holds, so these open its own list.
async function openScheduledList(row, returning = false) {
  await store.set({[keyFor(row)]:{...row, returning:returning ? Date.now() : 0}});
  if (location.pathname === LIST) explainScheduledList();
  else visit(LIST);
}
function wantsBack(row) {
  return row.returning > Date.now() - 600000;
}
function explainScheduledList() {
  if (location.pathname !== LIST) return;
  if (Object.values(items).some(row => row.type === "scheduled" && wantsBack(row))) {
    notice("Delete the post in X’s list and it returns to your drafts.");
  }
}

// The time menu opens under the row's calendar.
const menu = get("#schedule");
function chooseTime(row, button) {
  const at = (days, hour) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return date;
  };
  const monday = (8 - new Date().getDay()) % 7 || 7;
  const choices = [["Tomorrow morning", at(1, 9)], ["Tomorrow evening", at(1, 18)]];
  if (monday > 1) choices.push(["Monday morning", at(monday, 9)]);
  menu.replaceChildren();
  for (const [title, date] of choices) {
    const choice = document.createElement("button");
    const time = document.createElement("time");
    time.textContent = dayAndHour(date);
    choice.append(title, time);
    choice.onclick = () => { menu.hidePopover(); scheduleDraft(row, date.getTime()); };
    menu.append(choice);
  }
  const custom = document.createElement("button");
  custom.innerHTML = icon("schedule") + "Pick date and time…";
  custom.onclick = () => pickTime(row, at(1, 9));
  menu.append(custom);

  const box = button.getBoundingClientRect();
  menu.showPopover();
  choosing = row.id;
  button.closest(".row").classList.add("open");
  menu.style.left = Math.max(8, Math.min(box.left, innerWidth - menu.offsetWidth - 8)) + "px";
  menu.style.top = Math.max(8, Math.min(box.bottom + 4, innerHeight - menu.offsetHeight - 8)) + "px";
  menu.firstChild.focus({focusVisible:false});
}
menu.addEventListener("toggle", event => {
  if (event.newState !== "closed") return;
  choosing = null;
  panel.querySelector(".row.open")?.classList.remove("open");
});

function pickTime(row, start) {
  // The field reads and writes local time without a zone.
  const local = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const form = document.createElement("form");
  const input = document.createElement("input");
  input.type = "datetime-local";
  input.required = true;
  input.setAttribute("aria-label", "Date and time");
  input.min = local(new Date());
  input.value = local(start);
  const submit = document.createElement("button");
  submit.className = "primary";
  submit.textContent = "Schedule";
  form.append(input, submit);
  form.onsubmit = event => {
    event.preventDefault();
    const at = new Date(input.value).getTime();
    if (!(at > Date.now() + 60000)) return notice("Choose a time in the future.");
    menu.hidePopover();
    scheduleDraft(row, at);
  };
  menu.replaceChildren(form);
  input.focus();
}

// X's form has one menu each for the month, day, year, hour, minute and, in some
// languages, AM or PM. Their order varies, so tell them apart by their options.
function timeFields() {
  const fields = {};
  for (const select of document.querySelectorAll('[role="dialog"] select')) {
    const options = Array.from(select.options).filter(option => option.value !== "");
    const numeric = options.every(option => /^\d+$/.test(option.text.trim()));
    if (options.length === 2) fields.half = select;
    else if (numeric && options.every(option => Number(option.text) >= 2000)) fields.year = select;
    else if (options.length === 60) fields.minute = select;
    else if (options.length === 24 || (options.length === 12 && numeric)) fields.hour = select;
    else if (options.length === 12) fields.month = select;
    else if (options.length >= 28 && options.length <= 31) fields.day = select;
  }
  return ["year", "month", "day", "hour", "minute"].every(name => fields[name]) ? fields : null;
}
function wantedIndex(name, options, date) {
  const number = value => options.findIndex(option => Number(option.text) === value);
  if (name === "month") return date.getMonth();
  if (name === "half") return date.getHours() < 12 ? 0 : 1;
  if (name === "hour" && options.length === 12) {
    const hour = date.getHours() % 12;
    return hour ? number(hour) : Math.max(number(12), number(0));
  }
  if (name === "day") return options.findIndex(option => parseInt(option.text, 10) === date.getDate());
  return number({year:date.getFullYear(), hour:date.getHours(), minute:date.getMinutes()}[name]);
}
function fieldState(name, date) {
  const select = timeFields()?.[name];
  if (!select) return null;
  const options = Array.from(select.options).filter(option => option.value !== "");
  const option = options[wantedIndex(name, options, date)];
  return option && {select, option, right:select.value === option.value};
}
async function fillTime(at) {
  const date = new Date(at);
  // The days on offer depend on the month and year, so those come first.
  const names = ["year", "month", "day", "hour", "minute"];
  if (timeFields()?.half) names.push("half");
  for (const name of names) {
    const field = fieldState(name, date);
    if (!field) return false;
    if (field.right) continue;
    field.select.value = field.option.value;
    field.select.dispatchEvent(new Event("change", {bubbles:true}));
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  return names.every(name => fieldState(name, date)?.right);
}

const inComposer = name => document.querySelector(`[data-write-only="form"] [data-testid="${name}"]`);
const usable = button => button && !button.matches(':disabled,[aria-disabled="true"]');

async function scheduleDraft(row, at, back = tabs?.current) {
  if (scheduling) return notice("Still scheduling your last post.");
  if (at < Date.now() + 60000) return notice("Choose a time in the future.");
  if (!editor()) {
    await queueDraft(row, {at, back});
    if (tabs) tabs.openDraft(row);
    else visit("/home");
    return;
  }
  const job = scheduling = {row, at, back};
  try {
    if (!(await openDraft(row))) return;
    if (!(await until(() => editor() && readText(editor()).trim(), 1500))) {
      return notice("Couldn’t open this draft in the composer, so it wasn’t scheduled.");
    }
    // The draft may be open with newer text than was saved.
    const text = readText(editor());
    if (!same(text, row.text)) {
      if (editing !== row.id || !(await saveText(text))) return;
      job.row = {...row, text};
    }
    const ready = () => editor() && same(readText(editor()), text);
    const button = inComposer("scheduleOption");
    if (!usable(button)) return notice("X’s schedule button isn’t available right now.");
    button.click();
    if (!(await until(timeFields, 5000))) return notice("X’s scheduler didn’t open. Your draft is still in the composer.");
    const confirm = () => document.querySelector('[role="dialog"] [data-testid="scheduledConfirmationPrimaryAction"]');
    if (!(await fillTime(at)) || !usable(confirm())) {
      return notice("Check the time in X’s window, confirm it, then press Schedule.");
    }
    confirm().click();
    // Without X's own marker the same button would publish the post right away.
    const marked = () => !timeFields() && inComposer("scheduledTweetIndicator") && ready() && usable(inComposer("tweetButtonInline"));
    if (!(await until(marked, 5000))) return notice("X didn’t set the time, so nothing was sent. Your draft is in the composer.");
    const confirmed = new Promise(resolve => { job.done = resolve; });
    inComposer("tweetButtonInline").click();
    const sent = await Promise.race([confirmed, new Promise(resolve => setTimeout(resolve, 15000))]);
    if (!sent) return notice("X hasn’t confirmed this yet. Check its scheduled posts before trying again.");
    await tabs?.finish(back);
  } finally {
    scheduling = null;
  }
}

// publish.js reports what X's server says about scheduled posts, whether the
// sidebar or X's own window asked.
document.addEventListener("wo-scheduled", async event => {
  if (!account || !loaded) return;
  let report;
  try { report = JSON.parse(event.detail); } catch { return; }
  const {action, id, posts} = report;
  const at = Number(report.at) || 0;
  const key = value => account + ":scheduled:" + value;
  const valid = value => /^\d+$/.test(value);

  if (action === "create" && valid(id)) {
    stopPublishWatch();
    const text = report.text || scheduling?.row.text;
    const time = at || scheduling?.at;
    if (!text || !time) return;
    const draft = [scheduling?.row, items[account + ":drafts:" + editing]].find(row => row && same(row.text, text));
    await store.set({[key(id)]:{type:"scheduled", id, text, at:time, date:Date.now()}});
    if (draft) {
      tabs?.forget(draft.id);
      if (editing === draft.id) editing = null;
      await store.remove(keyFor(draft));
    }
    fresh = id;
    setTimeout(() => {
      if (fresh !== id) return;
      fresh = null;
      renderLibrary();
    }, 4000);
    notice("Scheduled for " + timeLabel(time));
    scheduling?.done?.(true);
  }
  const old = items[key(id)];
  if (action === "edit" && old) {
    await store.set({[key(id)]:{...old, returning:0, at:at || old.at, text:report.text || old.text}});
    notice("Scheduled for " + timeLabel(at || old.at));
  }
  if (action === "delete" && old) {
    if (wantsBack(old)) {
      const draft = {type:"drafts", id:crypto.randomUUID(), text:old.text, date:Date.now()};
      await store.set({[keyFor(draft)]:draft});
      notice("Moved back to drafts");
    }
    await store.remove(key(id));
  }
  if (action === "list" && Array.isArray(posts)) {
    const changed = {};
    for (const post of posts) {
      if (!valid(post.id) || !Number(post.at)) continue;
      const row = items[key(post.id)];
      if (row && row.at === post.at && row.text === post.text) continue;
      changed[key(post.id)] = {type:"scheduled", date:Date.now(), ...row, id:post.id, at:post.at, text:post.text || "Media post"};
    }
    if (Object.keys(changed).length) await store.set(changed);
    // X may send a long list in parts, and a new post can miss a list already on its way.
    if (posts.length >= 20) return;
    const listed = new Set(posts.map(post => post.id));
    const gone = Object.values(items).filter(row =>
      row.type === "scheduled" && !listed.has(row.id) && row.date < Date.now() - 60000 && !wantsBack(row));
    if (gone.length) await store.remove(gone.map(keyFor));
  }
});
