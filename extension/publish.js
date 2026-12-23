// Runs in X's own page context, where its requests are visible. When X confirms
// a new or scheduled post, pass its ID, text and time to the sidebar. Nothing is
// sent anywhere, and requests and responses reach X unchanged.
(() => {
  // X is moving between two composers, and each names its requests differently.
  const kinds = {
    CreateTweet:"publish", CreateNoteTweet:"publish",
    CreateScheduledTweet:"create", scheduleTweetCreateMutation:"create",
    EditScheduledTweet:"edit", scheduleTweetUpdateMutation:"edit",
    DeleteScheduledTweet:"delete", deleteScheduledTweetMutation:"delete",
    FetchScheduledTweets:"list", composeOpeningsScheduledListQuery:"list"
  };
  const kindOf = url => kinds[url.match(/\/graphql\/[^/]+\/(\w+)(?:$|\?)/)?.[1]];
  const send = (name, detail) => document.dispatchEvent(new CustomEvent(name, {detail:JSON.stringify(detail)}));

  // The first value stored under a name, at any depth.
  function find(value, name) {
    if (!value || typeof value !== "object") return;
    if (value[name] != null) return value[name];
    for (const child of Object.values(value)) {
      const result = find(child, name);
      if (result != null) return result;
    }
  }
  // X counts seconds in requests and may count milliseconds in replies.
  const time = value => Number(value) < 1e12 ? Number(value) * 1000 : Number(value);

  function published(data) {
    let post = Object.values(data).find(value => value?.tweet_results)?.tweet_results.result;
    post = post?.tweet || post;
    if (!post?.rest_id) return;
    const user = post.core?.user_results?.result;
    send("wo-published", {
      id:post.rest_id,
      author:user?.core?.screen_name || user?.legacy?.screen_name || "",
      text:post.note_tweet?.note_tweet_results?.result?.text || post.legacy?.full_text || "",
      reply:post.legacy?.in_reply_to_status_id_str || ""
    });
  }

  function scheduled(action, data, variables) {
    if (action === "list") {
      const list = find(data, "scheduled_tweet_list");
      if (!Array.isArray(list)) return;
      return send("wo-scheduled", {action, posts:list.map(post => ({
        id:String(post.rest_id),
        at:time(find(post, "execute_at")),
        text:post.tweet_create_request?.status || ""
      }))});
    }
    // An empty reply is not a confirmation.
    if (!Object.values(data).some(Boolean)) return;
    const id = action === "create" ? find(data, "rest_id") :
      find(variables, "scheduled_tweet_id") || find(variables, "rest_id") || find(data, "rest_id");
    if (id) send("wo-scheduled", {
      action, id:String(id), at:time(find(variables, "execute_at")) || 0, text:find(variables, "status") || ""
    });
  }

  function announce(kind, body, request) {
    try {
      const {data, errors} = JSON.parse(body);
      if (!data) return;
      if (kind === "publish") published(data);
      else if (!errors?.length) scheduled(kind, data, request ? JSON.parse(request).variables : {});
    } catch {
      // An unfamiliar response. posts.js still watches for X's confirmation.
    }
  }

  const {fetch} = window;
  window.fetch = function (input, init) {
    const kind = kindOf(String(input?.url || input));
    let request = "";
    if (kind && typeof init?.body === "string") request = init.body;
    else if (kind && input instanceof Request && !input.bodyUsed) request = input.clone().text().catch(() => "");
    if (kind === "publish") send("wo-publishing");
    const result = Reflect.apply(fetch, this, arguments);
    if (kind) {
      result.then(async response => announce(kind, await response.clone().text(), await request)).catch(() => {});
    }
    return result;
  };

  const {open, send:sendRequest} = XMLHttpRequest.prototype;
  const requests = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url) {
    const kind = kindOf(String(url));
    if (kind) {
      if (kind === "publish") send("wo-publishing");
      this.addEventListener("load", () => {
        announce(kind, this.responseType === "json" ? JSON.stringify(this.response) :
          ["", "text"].includes(this.responseType) ? this.responseText : "", requests.get(this));
      }, {once:true});
    }
    return Reflect.apply(open, this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (typeof body === "string") requests.set(this, body);
    return Reflect.apply(sendRequest, this, arguments);
  };
})();
