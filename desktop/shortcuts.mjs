import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { APP_ID, APP_NAME, HOME, PROGRAM_NAME } from "./paths.mjs";

/**
 * Copies the icon to a file named after its contents. Windows remembers icons by their path, so a
 * new picture at an old path can keep showing the old one. Earlier copies stay, because a taskbar
 * pin may still point at one.
 */
export function iconFile(source, folder = path.join(HOME, "icons")) {
  const picture = readFileSync(source);
  const file = path.join(folder, `${createHash("sha256").update(picture).digest("hex").slice(0, 12)}.ico`);
  if (!existsSync(file)) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(file, picture);
  }
  return file;
}

/**
 * Keeps the app's Start menu shortcut and taskbar pins on its current name and icon. Shortcuts to
 * any other program, including another copy of this app, are left alone. Only `install` adds one,
 * so a shortcut that was deleted on purpose stays deleted.
 */
export function updateShortcuts({ shell, appData, target, icon, install = false }) {
  const menu = path.join(appData, "Microsoft", "Windows", "Start Menu", "Programs");
  const pins = path.join(appData, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar");
  const current = path.join(menu, `${APP_NAME}.lnk`);
  const former = path.join(menu, `${PROGRAM_NAME}.lnk`);

  const read = (link) => {
    try {
      return shell.readShortcutLink(link);
    } catch {
      return null;
    }
  };
  const same = (a, b) => a?.toLowerCase() === b?.toLowerCase();
  const isOurs = (link) => existsSync(link) && same(read(link)?.target, target);
  const write = (link, operation, details) => {
    if (!shell.writeShortcutLink(link, operation, details)) throw new Error(`Couldn't write ${link}`);
  };

  if (isOurs(former)) {
    if (existsSync(current)) unlinkSync(former);
    else renameSync(former, current);
  }
  if (install) {
    write(current, existsSync(current) ? "replace" : "create", {
      target,
      cwd: HOME,
      description: "Practise LeetCode problems",
      icon,
      iconIndex: 0,
      appUserModelId: APP_ID,
    });
  }

  const pinned = existsSync(pins) ? readdirSync(pins).filter((name) => name.endsWith(".lnk")).map((name) => path.join(pins, name)) : [];
  for (const link of [current, ...pinned]) {
    if (isOurs(link) && !same(read(link).icon, icon)) write(link, "update", { ...read(link), icon, iconIndex: 0 });
  }
}
