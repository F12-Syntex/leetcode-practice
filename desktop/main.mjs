import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, nativeTheme, Notification, shell } from "electron";
import { ADDRESS, APP_ID, APP_NAME, CLONE_DIR, HOME, LOG_DIR, PROFILE_DIR, PROGRAM_NAME, REPO } from "./paths.mjs";
import { startServer } from "./server.mjs";
import { createUpdater } from "./updater.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const windowFile = path.join(HOME, "window.json");

mkdirSync(PROFILE_DIR, { recursive: true });
mkdirSync(LOG_DIR, { recursive: true });
app.setName(APP_NAME);
app.setAppUserModelId(APP_ID);
// Set by hand so that renaming the app can never move the data.
app.setPath("userData", PROFILE_DIR);

let window = null;
let server = null;
let updating = null;

function icon() {
  const updated = path.join(CLONE_DIR, "desktop", "icon.ico");
  return existsSync(updated) ? updated : path.join(here, "icon.ico");
}

function savedWindow() {
  try {
    return JSON.parse(readFileSync(windowFile, "utf8"));
  } catch {
    return { width: 1280, height: 860 };
  }
}

const isWeb = (url) => /^https?:\/\//.test(url);
const isOurs = (url) => URL.canParse(url) && new URL(url).origin === ADDRESS;

/** One less than --spacing-bar in the app, so the line under the bar runs all the way across. */
const BAR = 47;

/** Windows draws its own buttons over the app's bar, so they take the bar's colour. */
function barColors(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return { color, symbolColor: r + g + b > 382 ? "#1a1a1a" : "#ededed", height: BAR };
}

function createWindow() {
  const frame = nativeTheme.shouldUseDarkColors ? "#121212" : "#ececec";
  const { maximized, ...bounds } = savedWindow();
  window = new BrowserWindow({
    ...bounds,
    minWidth: 480,
    minHeight: 480,
    title: APP_NAME,
    icon: icon(),
    autoHideMenuBar: true,
    backgroundColor: frame,
    titleBarStyle: "hidden",
    titleBarOverlay: barColors(frame),
  });
  if (maximized) window.maximize();

  const { webContents } = window;
  // The page says its colour in a theme-color tag, which also changes with the setting in the app.
  webContents.on("did-change-theme-color", (_event, color) => {
    if (color) window.setTitleBarOverlay(barColors(color));
  });
  // LeetCode and other sites open in the normal browser, where you're signed in.
  webContents.setWindowOpenHandler(({ url }) => {
    if (isWeb(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  webContents.on("will-navigate", (event) => {
    if (isOurs(event.url)) return;
    event.preventDefault();
    if (isWeb(event.url)) shell.openExternal(event.url);
  });
  // The start screen has no access to Electron. Its buttons change the address's hash instead.
  webContents.on("did-navigate-in-page", (_event, url) => {
    if (!url.startsWith("file:")) return;
    const action = new URL(url).hash;
    if (action === "#skip") updating?.abort();
    if (action === "#retry") open();
    if (action === "#logs") shell.openPath(LOG_DIR);
  });
  webContents.session.on("will-download", (_event, item) => {
    const { name, ext } = path.parse(item.getFilename());
    const folder = app.getPath("downloads");
    let target = path.join(folder, `${name}${ext}`);
    for (let n = 1; existsSync(target); n++) target = path.join(folder, `${name} (${n})${ext}`);
    item.setSavePath(target);
  });
  window.on("close", () => {
    writeFileSync(windowFile, JSON.stringify({ ...window.getNormalBounds(), maximized: window.isMaximized() }));
  });
  window.on("closed", () => {
    window = null;
  });
}

const shortcut = (name) => path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", `${name}.lnk`);

/** Gives a shortcut made before the app was renamed its new name. */
function renameShortcut() {
  if (process.platform !== "win32" || !existsSync(shortcut(PROGRAM_NAME))) return;
  try {
    renameSync(shortcut(PROGRAM_NAME), shortcut(APP_NAME));
  } catch (error) {
    console.error(error);
  }
}

/** Pinning the open window to the taskbar copies this shortcut, icon included. */
function addToStartMenu() {
  if (process.platform !== "win32") return;
  const link = shortcut(APP_NAME);
  shell.writeShortcutLink(link, existsSync(link) ? "replace" : "create", {
    target: process.execPath,
    cwd: HOME,
    description: "Practise LeetCode problems",
    icon: icon(),
    iconIndex: 0,
    appUserModelId: APP_ID,
  });
}

const showStart = () => window?.loadFile(path.join(here, "start.html"));
const tell = (state) => window?.webContents.executeJavaScript(`show(${JSON.stringify(state)})`).catch(() => {});

async function fail(error) {
  console.error(error);
  await showStart();
  await tell({ step: "error", message: error.message.split("\n")[0] });
}

const start = () => startServer({ onExit: () => window && fail(new Error("The app's server stopped.")) });

async function open() {
  try {
    await showStart();
    const updater = createUpdater({ home: HOME, repo: REPO });
    const canSkip = updater.isReady();

    let result = { status: "current" };
    if (!process.argv.includes("--updated") || !canSkip) {
      updating = new AbortController();
      result = await updater.update({ signal: updating.signal, onStep: (step) => tell({ step, canSkip }) });
      updating = null;
    }
    if (!window) return app.quit();
    if (!updater.isReady() && result.status !== "updated") {
      throw new Error(result.status === "offline" ? "The app couldn't be downloaded. Check your connection and try again." : "The app couldn't be built. The reason is in update.log.");
    }

    await tell({ step: "start" });
    if (result.status === "updated") {
      try {
        server = await start();
        await updater.confirm();
      } catch (error) {
        const hadOld = Boolean(updater.readState().installed);
        await updater.reject();
        if (!hadOld) throw error;
        result = { status: "failed", error };
        server = await start();
      }
      if (result.shellChanged) {
        await server.stop();
        app.relaunch({ args: ["--updated"] });
        return app.exit();
      }
    } else {
      server = await start();
    }

    await window?.loadURL(ADDRESS);
    renameShortcut();
    if (process.argv.includes("--install")) addToStartMenu();
    if (result.status === "failed") {
      console.error(result.error);
      new Notification({ title: "Opened the last working version", body: "The newest one couldn't be installed. The app will try again later." }).show();
    }
  } catch (error) {
    await fail(error);
  }
}

if (app.requestSingleInstanceLock()) {
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => {
    // Stops an update that is still running, so open() can put the old version back and quit.
    if (updating) updating.abort();
    else app.quit();
  });
  // Not awaited: Electron only becomes ready after this file has finished loading.
  app.whenReady().then(() => {
    createWindow();
    open();
  });
} else {
  app.quit();
}
