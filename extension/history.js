// Read the archive as data only. Never execute its JavaScript wrapper.
const files = get("#files");
get("#import").onclick = () => {
  if (!loaded) return notice("Waiting for your X profile.");
  if (confirm("Import posts for @" + account + "? Select tweets.js and any tweets-part files from the data folder of your unzipped X archive. Only choose your own account’s files. They stay on this device.")) files.click();
};
files.onchange = async () => {
  const name = account;
  const chosen = Array.from(files.files);
  files.value = "";
  const entries = new Map();
  try {
    for (const file of chosen) {
      const source = await file.text();
      const rows = JSON.parse(source.replace(/^\s*window\.YTD\.tweets?\.part\d+\s*=\s*/, "").trim().replace(/;$/, ""));
      for (const {tweet} of rows) {
        if (!tweet || tweet.in_reply_to_status_id_str || tweet.in_reply_to_status_id ||
            tweet.in_reply_to_user_id_str || tweet.in_reply_to_user_id || tweet.retweeted_status ||
            /^RT @/.test(tweet.full_text)) continue;
        const id = tweet.id_str || tweet.id;
        if (!/^\d+$/.test(id)) continue;
        const row = {id, type:"threads", original:true, archive:true, date:Date.parse(tweet.created_at), text:tweet.full_text || "Media post"};
        entries.set(name + ":threads:" + id, row);
      }
    }
    if (!entries.size) return notice("No posts found. Choose data/tweets.js.");
    if (name !== account) return notice("Account changed. Import cancelled.");
    const pairs = Array.from(entries);
    for (let i = 0; i < pairs.length; i += 1000) {
      await store.set(Object.fromEntries(pairs.slice(i, i + 1000)));
    }
    notice("Imported " + pairs.length + " posts for @" + name);
  } catch {
    notice("Import incomplete. Check the archive files and available space.");
  }
};
