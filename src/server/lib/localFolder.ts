import { promises as fs } from "node:fs";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import { isWsl, looksLikeWindowsPath, windowsPathToWsl } from "./platform.js";

const execFileAsync = promisify(execFile);

const MAX_PATH_LENGTH = 4096;
const UNC_PATH_RE = /^\\\\[^\\/]+[\\/]/;

// "file:///C:/x" -> "C:/x", "file:///home/x" -> "/home/x",
// "file://server/share" -> "\\server\share".
function fromFileUrl(input: string): string {
  let rest = input.replace(/^file:/i, "");
  try {
    rest = decodeURIComponent(rest);
  } catch {
    // Leave undecodable escapes as they are - the stat below just fails.
  }
  if (rest.startsWith("///")) {
    const p = rest.slice(3);
    return looksLikeWindowsPath(p) ? p : `/${p}`;
  }
  if (rest.startsWith("//")) return `\\\\${rest.slice(2).replace(/\//g, "\\")}`;
  return rest;
}

// Maps whatever path a note mentions to an absolute path this server process
// can stat, or null if it can't be expressed on this platform at all.
async function toLocalPath(raw: string): Promise<string | null> {
  let input = raw.trim().replace(/^["'](.*)["']$/, "$1");
  if (!input || input.length > MAX_PATH_LENGTH || input.includes("\0")) return null;
  if (/^file:/i.test(input)) input = fromFileUrl(input);
  if (input === "~" || input.startsWith("~/")) input = path.join(os.homedir(), input.slice(1));

  const windowsLike = looksLikeWindowsPath(input) || UNC_PATH_RE.test(input);
  if (process.platform === "win32") return windowsLike ? input : null;
  if (windowsLike) return isWsl() ? windowsPathToWsl(input) : null;
  return path.isAbsolute(input) ? input : null;
}

// Resolves to the real path of an existing directory, or null. Files are
// never accepted: the only thing callers do with the result is hand it to the
// OS file manager, and handing it a file would run/open that file instead.
export async function resolveExistingDirectory(raw: string): Promise<string | null> {
  const local = await toLocalPath(raw);
  if (!local) return null;
  const stat = await fs.stat(local).catch(() => null);
  if (!stat?.isDirectory()) return null;
  return fs.realpath(local).catch(() => null);
}

function launchDetached(cmd: string, args: string[]): void {
  const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
  // explorer.exe exits non-zero even on success, and a missing xdg-open must
  // not crash the server - the window either appears or it doesn't.
  child.on("error", () => {});
  child.unref();
}

export async function openDirectoryInFileManager(dir: string): Promise<void> {
  if (process.platform === "win32") {
    launchDetached("explorer.exe", [dir]);
  } else if (process.platform === "darwin") {
    launchDetached("open", [dir]);
  } else if (isWsl()) {
    const { stdout } = await execFileAsync("wslpath", ["-w", dir]);
    launchDetached("explorer.exe", [stdout.trim()]);
  } else {
    launchDetached("xdg-open", [dir]);
  }
}
