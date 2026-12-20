// X owns the editor and Post. This sibling only stores text locally.
const saveDraft = document.createElement("button");
saveDraft.type = "button";
saveDraft.id = "wo-save";
saveDraft.title = "Save text to drafts on this device";
saveDraft.setAttribute("aria-label", "Save draft");
saveDraft.innerHTML = icon("save") + "<span>Save draft</span>";

function draftRow(row, link) {
  const group = document.createElement("div");
  group.className = "draft-row";
  group.classList.toggle("active", editing === row.id);
  const copy = document.createElement("button");
  copy.className = "action";
  copy.title = "Copy draft";
  copy.innerHTML = icon("copy");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(row.text);
      notice("Draft copied");
    } catch { notice("Couldn’t copy. Open the draft to select its text."); }
  };
  const remove = document.createElement("button");
  remove.className = "action";
  remove.title = "Delete draft";
  remove.innerHTML = icon("close");
  remove.onclick = async () => {
    if (remove.title === "Delete draft") {
      remove.title = "Confirm delete";
      remove.textContent = "Delete?";
      return;
    }
    if (editing === row.id) editing = null;
    await store.remove(keyFor(row));
  };
  group.append(link, copy, remove);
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
    return true;
  } catch {
    notice("Couldn’t save. Your text is still in the composer.");
    return false;
  }
}

saveDraft.onclick = async event => {
  event.preventDefault();
  event.stopPropagation();
  const text = editor()?.innerText;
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
  if (!target.textContent.trim()) editing = null;
  if (queuedDraft && loaded && account === queuedDraft.account) {
    const row = items[account + ":drafts:" + queuedDraft.id];
    queuedDraft = null;
    if (row) openDraft(row);
  }
}

// A draft selected on a thread follows this tab back to Home.
let queuedDraft;
chrome.runtime.sendMessage({action:"takeDraft"}).then(pending => {
  if (!pending) return;
  queuedDraft = pending;
  attachDraftButton(document.querySelector('[data-write-only="form"]'));
});

async function openDraft(row) {
  const target = editor();
  if (!target) {
    if (row && !get("#write").hidden) {
      await chrome.runtime.sendMessage({action:"queueDraft", account, id:row.id});
      get("#write").click();
    } else notice("Waiting for the X composer.");
    return;
  }
  if (!wide.matches) { expanded = false; layout(); }
  if (row && row.id === editing) return target.focus();

  // Preserve the current text before switching. Never clear attachments.
  const form = target.closest('[data-write-only="form"]');
  if (form.querySelector('[data-testid="attachments"], [data-testid="pollForm"]')) {
    return notice("Finish or remove the attachment before switching drafts.");
  }
  const current = target.innerText;
  if (current.trim() && !(await saveText(current))) return;
  target.focus();
  if (current.trim()) {
    const selection = window.getSelection();
    selection.selectAllChildren(target);
    document.execCommand("delete");
    if (target.innerText.trim()) return notice("Clear the composer to switch drafts.");
  }
  editing = null;
  if (!row) return renderLibrary();
  const data = new DataTransfer();
  data.setData("text/plain", row.text);
  const paste = new ClipboardEvent("paste", {bubbles:true, cancelable:true, clipboardData:data});
  if (target.dispatchEvent(paste) && !target.innerText.trim()) document.execCommand("insertText", false, row.text);
  editing = row.id;
  renderLibrary();
  setTimeout(() => {
    if (!target.innerText.trim()) {
      editing = null;
      notice("Use the copy icon beside the draft and paste it into X.");
    }
  }, 350);
}
get("#new").onclick = () => openDraft(null);

// Clearing or posting ends the association with the previous draft.
document.addEventListener("input", event => {
  if (editing && event.target.isContentEditable && !event.target.textContent.trim() &&
      event.target.closest('[data-write-only="form"]')) editing = null;
});
