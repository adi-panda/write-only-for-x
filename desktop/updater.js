// Installs new builds from this project's GitHub releases. Electron's own updater
// needs an Apple signing certificate, and these builds are only signed ad hoc.
const { app, net } = require("electron");
const { execFile } = require("node:child_process");
const { createHash } = require("node:crypto");
const path = require("node:path");
const { promisify } = require("node:util");
// Electron's fs reads an .asar file as a folder, which breaks moving a whole app.
const fs = require("original-fs");
const { updateFeed, releaseBuild } = require("./package.json");

const run = promisify(execFile);
const HOUR = 3600000;

// The .app folder, or null where it can't be replaced.
function bundlePath() {
  if (!app.isPackaged || process.platform !== "darwin") return null;
  const bundle = path.resolve(process.execPath, "../../..");
  // An app opened from its disk image, or before being moved, runs from a read-only copy.
  if (!bundle.endsWith(".app") || bundle.startsWith("/Volumes/") || bundle.includes("/AppTranslocation/")) return null;
  try {
    fs.accessSync(path.dirname(bundle), fs.constants.W_OK);
    fs.accessSync(bundle, fs.constants.W_OK);
    return bundle;
  } catch { return null; }
}

function newer(a, b) {
  const [x, y] = [a, b].map(version => version.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

async function get(url) {
  const response = await net.fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`The download failed (${response.status}).`);
  return response;
}

const folder = () => path.join(app.getPath("userData"), "updates");
const plist = async (bundle, key) =>
  (await run("/usr/bin/plutil", ["-extract", key, "raw", path.join(bundle, "Contents/Info.plist")])).stdout.trim();

// onChange runs whenever an update becomes ready.
module.exports = function createUpdater(onChange) {
  let ready = null; // {version, bundle}: checked, and waiting for the app to quit.
  let checking = null;
  let restart = false;

  async function download() {
    const target = bundlePath();
    if (!target) throw new Error("Move WriteX to your Applications folder and open it from there to update it.");
    const latest = await (await get(updateFeed)).json();
    const current = ready?.version || app.getVersion();
    if (!/^\d+\.\d+\.\d+$/.test(latest.version)) throw new Error("The release isn’t described correctly.");
    if (!newer(latest.version, current)) return;
    const file = latest.files?.[process.arch];
    if (!file) throw new Error("There’s no build for this Mac’s processor.");

    const work = path.join(folder(), latest.version);
    fs.rmSync(work, { recursive: true, force: true });
    fs.mkdirSync(work, { recursive: true });
    try {
      const data = Buffer.from(await (await get(new URL(file.url, updateFeed).href)).arrayBuffer());
      if (createHash("sha256").update(data).digest("hex") !== file.sha256) throw new Error("The download is damaged.");
      const zip = path.join(work, "app.zip");
      await fs.promises.writeFile(zip, data);
      await run("/usr/bin/ditto", ["-xk", zip, work]);
      fs.rmSync(zip);
      const bundle = path.join(work, "WriteX.app");
      await run("/usr/bin/codesign", ["--verify", "--deep", "--strict", bundle]);
      if (await plist(bundle, "CFBundleIdentifier") !== await plist(target, "CFBundleIdentifier") ||
          await plist(bundle, "CFBundleShortVersionString") !== latest.version) throw new Error("The download isn’t the expected app.");
      ready = { version: latest.version, bundle };
    } catch (error) {
      fs.rmSync(work, { recursive: true, force: true });
      throw error;
    }
    onChange();
  }

  function check() {
    checking ||= download().finally(() => { checking = null; });
    return checking;
  }

  // Swap whole folders, so a failure leaves the old app or the new one, never a mix.
  function install() {
    const target = bundlePath();
    if (!ready || !target) return;
    const old = path.join(folder(), "previous.app");
    try {
      fs.rmSync(old, { recursive: true, force: true });
      fs.renameSync(target, old);
      try {
        fs.renameSync(ready.bundle, target);
      } catch (error) {
        fs.renameSync(old, target);
        throw error;
      }
      ready = null;
    } catch (error) {
      console.error("Update not installed:", error);
    }
  }

  app.on("will-quit", () => {
    install();
    if (restart) app.relaunch();
  });

  return {
    get version() { return ready?.version; },
    check,
    start() {
      // The previous app and unfinished downloads are no longer needed.
      try { fs.rmSync(folder(), { recursive: true, force: true }); } catch {}
      // A build made on this Mac may hold work that isn't on GitHub, so only replace it on request.
      if (!releaseBuild || !bundlePath()) return;
      const quietly = () => check().catch(error => console.error("Update check:", error.message));
      quietly();
      setInterval(quietly, HOUR);
    },
    restart() { restart = true; app.quit(); },
    // The user chose to stay on a page with unsent text.
    stay() { restart = false; }
  };
};
