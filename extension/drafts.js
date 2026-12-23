// X owns the editor and Post. This sibling only stores text locally.
const saveDraft = document.createElement("button");
saveDraft.type = "button";
saveDraft.id = "wo-save";
saveDraft.title = "Save text to drafts on this device";
saveDraft.setAttribute("aria-label", "Save draft");
saveDraft.innerHTML = icon("save") + "<span>Save draft</span>";

function rowAction(name, title, run) {
  const button = document.createElement("button");
  button.className = "action";
  button.title = title;
  button.setAttribute("aria-label", title);
  button.innerHTML = icon(name);
  button.onclick = () => run(button);
  return button;
}

function draftRow(row, link) {
  const group = document.createElement("div");
  group.className = "row";
  group.classList.toggle("active", editing === row.id);
  group.classList.toggle("open", choosing === row.id);
  const later = rowAction("schedule", "Schedule draft", button => chooseTime(row, button));
  later.classList.add("late");
  const copy = rowAction("copy", "Copy draft", async () => {
    try {
      await navigator.clipboard.writeText(row.text);
      notice("Draft copied");
    } catch { notice("Couldn’t copy. Open the draft to select its text."); }
  });
  const remove = rowAction("close", "Delete draft", async button => {
    if (!group.classList.contains("confirm")) {
      group.classList.add("confirm");
      button.title = "Confirm delete";
      button.setAttribute("aria-label", "Confirm delete");
      button.textContent = "Delete?";
      return;
    }
    if (editing === row.id) editing = null;
    tabs?.forget(row.id);
    await store.remove(keyFor(row));
  });
  group.append(link, later, copy, remove);
  return group;
}

async function saveText(text) {
  if (!loaded) {
    notice("Waiting for your X profile.");
    return false;
  }
  const row = { type:"drafts", id:editing || crypto.randomUUID(), text, date:Date.now() };
  try {
    await store.set({[keyFor(row)]:row});
    editing = row.id;
    tabs?.saved(row);
    return true;
  } catch {
    notice("Couldn’t save. Your text is still in the composer.");
    return false;
  }
}

saveDraft.onclick = async event => {
  event.preventDefault();
  event.stopPropagation();
  const target = editor();
  const text = target && readText(target);
  if (!text?.trim()) return notice("Write something first.");
  if (await saveText(text)) {
    scheduleLibrary();
    notice("Draft saved · Text only");
  }
};

function attachDraftButton(form) {
  const post = form?.querySelector('[data-testid="tweetButtonInline"]');
  if (!post) {
    saveDraft.remove();
    return;
  }
  if (post.previousElementSibling !== saveDraft) post.before(saveDraft);
  const target = editor();
  if (!target) return;
  if (tabs) tabs.attach();
  else if (!target.textContent.trim()) editing = null;
  if (queuedDraft && loaded && account === queuedDraft.account && (!tabs || tabs.ready)) {
    const {id, at, back, until:end} = queuedDraft;
    const row = items[account + ":drafts:" + id];
    queuedDraft = null;
    chrome.runtime.sendMessage({action:"takeDraft"});
    // A choice made long ago must not run by surprise.
    if (!row || Date.now() > end) return;
    if (at) scheduleDraft(row, at, back);
    else openDraft(row);
  }
}

// A draft selected or scheduled on a thread follows this tab back to Home.
let queuedDraft;
async function queueDraft(row, more) {
  queuedDraft = {account, id:row.id, until:Date.now() + 60000, ...more};
  await chrome.runtime.sendMessage({action:"queueDraft", draft:queuedDraft});
}
chrome.runtime.sendMessage({action:"takeDraft"}).then(pending => {
  if (!pending || queuedDraft) return;
  queuedDraft = pending;
  attachDraftButton(document.querySelector('[data-write-only="form"]'));
});

// Replace everything in X's editor. False means X kept the old text.
function setText(target, text) {
  target.focus();
  if (readText(target).trim()) {
    window.getSelection().selectAllChildren(target);
    document.execCommand("delete");
    if (readText(target).trim()) return false;
  }
  if (!text) return true;
  const data = new DataTransfer();
  data.setData("text/plain", text);
  const paste = new ClipboardEvent("paste", {bubbles:true, cancelable:true, clipboardData:data});
  if (target.dispatchEvent(paste) && !readText(target).trim()) document.execCommand("insertText", false, text);
  return true;
}

const attached = form => form?.querySelector('[data-testid="attachments"], [data-testid="pollForm"]');

// True once the draft is in the composer, or on its way there.
async function openDraft(row) {
  if (tabs) return row ? tabs.openDraft(row) : tabs.write();
  const target = editor();
  if (!target) {
    if (row && !get("#write").hidden) {
      await queueDraft(row);
      visit("/home");
    } else notice("Waiting for the X composer.");
    return false;
  }
  if (!wide.matches) { expanded = false; layout(); }
  if (row && row.id === editing) {
    target.focus();
    return true;
  }

  // Preserve the current text before switching. Never clear attachments.
  if (attached(target.closest('[data-write-only="form"]'))) {
    notice("Finish or remove the attachment before switching drafts.");
    return false;
  }
  const current = readText(target);
  if (current.trim() && !(await saveText(current))) return false;
  if (!setText(target, row?.text)) {
    notice("Clear the composer to switch drafts.");
    return false;
  }
  editing = row ? row.id : null;
  renderLibrary();
  if (row && !(await until(() => readText(target).trim(), 400))) {
    editing = null;
    notice("Use the copy icon beside the draft and paste it into X.");
    return false;
  }
  return true;
}
get("#new").onclick = () => {
  if (!wide.matches) { expanded = false; layout(); }
  openDraft(null);
};

// Clearing or posting ends the association with the previous draft.
document.addEventListener("input", event => {
  if (!tabs && editing && event.target.isContentEditable && !event.target.textContent.trim() &&
      event.target.closest('[data-write-only="form"]')) editing = null;
});
