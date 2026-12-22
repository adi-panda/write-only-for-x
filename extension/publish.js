// Runs in X's own page context, where its requests are visible. When X confirms
// a new post, pass the post's ID and text to the sidebar. Nothing is sent anywhere,
// and requests and responses reach X unchanged.
(() => {
  const creates = url => /\/graphql\/[^/]+\/Create(?:Note)?Tweet(?:$|\?)/.test(url);

  function announce(body) {
    try {
      const data = JSON.parse(body).data;
      let post = Object.values(data).find(value => value?.tweet_results)?.tweet_results.result;
      post = post?.tweet || post;
      if (!post?.rest_id) return;
      const user = post.core?.user_results?.result;
      document.dispatchEvent(new CustomEvent("wo-published", {detail:JSON.stringify({
        id:post.rest_id,
        author:user?.core?.screen_name || user?.legacy?.screen_name || "",
        text:post.note_tweet?.note_tweet_results?.result?.text || post.legacy?.full_text || "",
        reply:Boolean(post.legacy?.in_reply_to_status_id_str)
      })}));
    } catch {
      // An unfamiliar response. posts.js still watches for X's confirmation.
    }
  }

  const {fetch} = window;
  window.fetch = function (input) {
    const result = Reflect.apply(fetch, this, arguments);
    if (creates(String(input?.url || input))) {
      result.then(response => response.clone().text()).then(announce, () => {});
    }
    return result;
  };

  const {open} = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (creates(String(url))) {
      this.addEventListener("load", () => {
        announce(this.responseType === "json" ? JSON.stringify(this.response) :
          ["", "text"].includes(this.responseType) ? this.responseText : "");
      }, {once:true});
    }
    return Reflect.apply(open, this, arguments);
  };
})();
