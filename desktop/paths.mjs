import { homedir } from "node:os";
import path from "node:path";

/**
 * The app's data belongs to this exact address. Changing the host or the port makes everything
 * saved so far look lost, and the browser extension looks for the app here too.
 */
export const HOST = "127.0.0.1";
export const PORT = 47321;
export const ADDRESS = `http://${HOST}:${PORT}`;

export const APP_NAME = "Redo for LeetCode";
/** The app's first name, still used for the .exe. Taskbar pins point at that file, so don't rename it. */
export const PROGRAM_NAME = "LeetCode Practice";
/** Links the window, the shortcut and the taskbar pin. Changing it breaks an existing pin. */
export const APP_ID = "F12Syntex.LeetCodePractice";

export const REPO = process.env.LEETCODE_PRACTICE_REPO || "https://github.com/F12-Syntex/leetcode-practice.git";

/** Outside AppData and any development folder, so nothing else moves or cleans it. */
export const HOME = process.env.LEETCODE_PRACTICE_HOME || path.join(homedir(), ".leetcode-practice");

export const PROFILE_DIR = path.join(HOME, "profile");
export const LOG_DIR = path.join(HOME, "logs");
/** The app's own copy of the repo. Its path never changes: .env.local and the extension live in it. */
export const CLONE_DIR = path.join(HOME, "app");
