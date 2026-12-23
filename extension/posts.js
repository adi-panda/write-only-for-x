// Read the outer post's byline. Quoted posts have their own text and author.
function readArticle(post) {
  const byline = post.querySelector('[data-testid="User-Name"]') || post;
  const time = byline.querySelector("time") || post.querySelector("time");
  const path = time?.closest("a")?.pathname;
  const match = path?.match(/^\/(\w+)\/status\/(\d+)$/);
  if (!match || post.querySelector('[data-testid="placementTracking"]')) return null;
  const author = match[1].toLowerCase();
  const handle = byline.querySelector('a[href^="/"]')?.pathname.split("/")[1];
  if (handle && handle.toLowerCase() !== author) return null;
  const text = post.querySelector('[data-testid="tweetText"]');
  return {
    author, id:match[2], date:Date.parse(time.dateTime),
    text:text && !text.closest('div[role="link"]') ? text.textContent : "Media post"
  };
}

function isReply(post) {
  return !!post.querySelector('[data-testid="replyingTo"], [data-testid="tweetReplyContext"]') ||
    /Replying to\s*@/i.test(post.textContent);
}

// Inspect new profile cards once per frame. Changes to likes, timers and
// video controls do not affect the author or the text of a post.
let profileColumn;
const pendingPosts = new Set();
let profileFrame;
const profileObserver = new MutationObserver(records => {
  if (!loaded) return;
  for (const record of records) {
    const parent = record.target;
    if (parent.closest('button, [role="group"], video, time')) continue;
    const article = parent.closest("article");
    if (article) {
      pendingPosts.add(article);
      continue;
    }
    for (const node of record.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches("article")) pendingPosts.add(node);
      else for (const post of node.querySelectorAll("article")) pendingPosts.add(post);
    }
  }
  if (!pendingPosts.size || profileFrame) return;
  profileFrame = requestAnimationFrame(() => {
    profileFrame = null;
    collectThreads(pendingPosts);
    pendingPosts.clear();
  });
});

function watchProfile(column) {
  if (column === profileColumn) return;
  profileObserver.disconnect();
  pendingPosts.clear();
  profileColumn = column;
  if (!column) return;
  profileObserver.observe(column, {childList:true, subtree:true});
  if (loaded) collectThreads(column.querySelectorAll("article"));
}

// publish.js reports each post as soon as X's server confirms it.
document.addEventListener("wo-published", event => {
  if (!account) return;
  let post;
  try { post = JSON.parse(event.detail); } catch { return; }
  const {id, author, text, reply} = post;
  if (!/^\d+$/.test(id) || (author && author.toLowerCase() !== account)) return;
  stopPublishWatch();
  if (reply) {
    // The next post of a thread that is still going out.
    if (latest?.last === reply) {
      latest.last = id;
      settle();
    }
    return;
  }
  showPublished(id);
  // X escapes these characters and appends a link for attached media.
  const plain = text.replace(/\s*https:\/\/t\.co\/\w+$/, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
  addPost({type:"threads", original:true, id, text:plain || "Media post", date:Date.now()});
});

// Open a new post once X has sent it. A thread goes out one post at a time, so
// wait for a short gap after the last one.
let latest = null; // {id, last}: the first and the most recent post of a thread.
let settling;
function showPublished(id) {
  latest = {id, last:id};
  settle();
}
function settle() {
  clearTimeout(settling);
  settling = setTimeout(openPublished, 300);
}
document.addEventListener("wo-publishing", () => clearTimeout(settling));
async function openPublished() {
  const path = postPath(latest);
  latest = null;
  const name = account;
  // X clears its composer after sending. Anything still there is new, so stay.
  const clear = await until(() => {
    const target = editor();
    return !location.pathname.startsWith("/compose/") &&
      !(target && (readText(target).trim() || attached(target.closest('[data-write-only="form"]'))));
  });
  if (!clear || !enabled || !name || name !== account) return;
  if (tabs) tabs.published(path);
  else visit(path);
}

// The fallback when that report is missing.
// X clears the Home editor before its confirmation appears. Keep the text
// in memory only until X supplies a permalink or renders the published post.
let pendingPublish;
let publishTimeout;
const publishObserver = new MutationObserver(records => {
  // X may replace the composer before confirming, so only leaving Home ends the watch.
  if (!["/", "/home", "/home/"].includes(location.pathname)) {
    return stopPublishWatch();
  }
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const alert = '[data-testid="toast"], [role="alert"], [role="status"]';
      const toast = node.closest(alert) || node.querySelector(alert);
      if (toast && /failed|not sent|wasn.t sent|couldn.t send|something went wrong/i.test(toast.textContent)) {
        return stopPublishWatch();
      }
      const link = toast?.querySelector('a[href*="/status/"]');
      const match = link?.pathname.match(/^\/(\w+|i\/web)\/status\/(\d+)\/?$/i);
      if (match && link.origin === location.origin && !link.closest("article")) {
        const author = match[1].toLowerCase();
        if ([account, "i", "i/web"].includes(author)) {
          return rememberPublished(match[2]);
        }
      }

      // Some X layouts insert the new post without a linked notification.
      const post = node.closest("article") || node.querySelector("article");
      if (!post || !currentColumn?.contains(post)) continue;
      const entry = readArticle(post);
      if (entry?.author === account && entry.date >= pendingPublish.date - 2000 &&
          entry.text.trim() === pendingPublish.text && !isReply(post)) {
        return rememberPublished(entry.id);
      }
    }
  }
});

function stopPublishWatch() {
  publishObserver.disconnect();
  clearTimeout(publishTimeout);
  pendingPublish = null;
}

function rememberPublished(id) {
  const {author, text, date} = pendingPublish;
  stopPublishWatch();
  if (author !== account) return;
  addPost({type:"threads", original:true, id, text, date});
  showPublished(id);
}

function addPost(row) {
  const key = keyFor(row);
  if (!items[key]) store.set({[key]:row});
}

function watchPublish() {
  const target = editor();
  if (!target || !account || postButton?.matches(':disabled,[aria-disabled="true"]')) return;
  stopPublishWatch();
  pendingPublish = {author:account, text:target.innerText.trim() || "Media post", date:Date.now()};
  publishObserver.observe(document.body, {childList:true, subtree:true});
  publishTimeout = setTimeout(stopPublishWatch, 30000);
}

document.addEventListener("click", event => {
  if (event.target.closest('[data-write-only="form"] [data-testid="tweetButtonInline"]')) watchPublish();
}, true);
document.addEventListener("keydown", event => {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey) &&
      event.target.closest('[data-write-only="form"] [contenteditable="true"]')) watchPublish();
}, true);
