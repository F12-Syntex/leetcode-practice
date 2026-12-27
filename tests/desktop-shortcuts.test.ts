import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { iconFile, updateShortcuts } from "../desktop/shortcuts.mjs";

type Details = { target: string; icon?: string; iconIndex?: number; description?: string };

const target = "C:\\app\\LeetCode Practice.exe";
let appData: string;
let menu: string;
let pins: string;

/** Stands in for Electron's shell, with each shortcut saved as JSON. */
const shell = {
  readShortcutLink: (link: string): Details => JSON.parse(readFileSync(link, "utf8")),
  writeShortcutLink(link: string, operation: string, details: Details) {
    if ((operation === "create") === existsSync(link)) return false;
    writeFileSync(link, JSON.stringify(details));
    return true;
  },
};
const put = (link: string, details: Details) => writeFileSync(link, JSON.stringify(details));
const run = (options = {}) => updateShortcuts({ shell, appData, target, icon: "new.ico", ...options });

beforeEach(() => {
  appData = mkdtempSync(path.join(tmpdir(), "shortcuts-"));
  menu = path.join(appData, "Microsoft", "Windows", "Start Menu", "Programs");
  pins = path.join(appData, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar");
  mkdirSync(menu, { recursive: true });
  mkdirSync(pins, { recursive: true });
});
afterEach(() => rmSync(appData, { recursive: true, force: true }));

it("gives a changed icon a new path and keeps the old file", () => {
  const source = path.join(appData, "icon.ico");
  writeFileSync(source, "bars");
  const old = iconFile(source, path.join(appData, "icons"));
  expect(iconFile(source, path.join(appData, "icons"))).toBe(old);
  writeFileSync(source, "brackets");
  const next = iconFile(source, path.join(appData, "icons"));
  expect(next).not.toBe(old);
  expect(readFileSync(next, "utf8")).toBe("brackets");
  expect(existsSync(old)).toBe(true);
});

it("renames the old shortcut and updates its icon and the pin's", () => {
  put(path.join(menu, "LeetCode Practice.lnk"), { target, icon: "old.ico", description: "kept" });
  put(path.join(pins, "LeetCode Practice.lnk"), { target: target.toUpperCase(), icon: "old.ico" });
  run();
  expect(existsSync(path.join(menu, "LeetCode Practice.lnk"))).toBe(false);
  expect(shell.readShortcutLink(path.join(menu, "Redo for LeetCode.lnk"))).toEqual({ target, icon: "new.ico", iconIndex: 0, description: "kept" });
  expect(shell.readShortcutLink(path.join(pins, "LeetCode Practice.lnk")).icon).toBe("new.ico");
});

it("leaves shortcuts to other programs alone", () => {
  const other = { target: "C:\\other\\LeetCode Practice.exe", icon: "other.ico" };
  const links = [path.join(menu, "LeetCode Practice.lnk"), path.join(pins, "Other.lnk")];
  links.forEach((link) => put(link, other));
  writeFileSync(path.join(pins, "Broken.lnk"), "not a shortcut");
  run();
  links.forEach((link) => expect(shell.readShortcutLink(link)).toEqual(other));
});

it("only adds a missing shortcut when installing", () => {
  const link = path.join(menu, "Redo for LeetCode.lnk");
  run();
  expect(existsSync(link)).toBe(false);
  run({ install: true });
  expect(shell.readShortcutLink(link)).toMatchObject({ target, icon: "new.ico" });
});

it("leaves one shortcut when both names exist", () => {
  put(path.join(menu, "LeetCode Practice.lnk"), { target, icon: "old.ico" });
  put(path.join(menu, "Redo for LeetCode.lnk"), { target, icon: "old.ico" });
  run();
  expect(existsSync(path.join(menu, "LeetCode Practice.lnk"))).toBe(false);
  expect(shell.readShortcutLink(path.join(menu, "Redo for LeetCode.lnk")).icon).toBe("new.ico");
});
