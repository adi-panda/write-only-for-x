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
