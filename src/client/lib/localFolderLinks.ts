import { checkLocalFolders } from "../http/client.js";

// Folder paths written in a note: Windows drive paths (C:\x, C:/x), UNC
// shares (\\server\share), and absolute POSIX or home paths (/x, ~/x) that
// start a word. Paths end at whitespace or at brackets/punctuation that
// commonly wraps them in Japanese or English prose, so "「C:\work」を開く"
// picks out just the path. URLs never reach this: markdown-it's linkify has
// already turned them into <a> elements.
const PATH_IN_TEXT_RE =
  /(?:[A-Za-z]:[\\/]|\\\\[^\s\\/<>"|?*]+[\\/]|(?<![\w.:/\\~-])~?\/(?=[^\s/]))[^\s<>"|?*「」『』（）()、。，]*/g;
const WHOLE_PATH_RE = /^(?:[A-Za-z]:[\\/]|\\\\[^\s\\/]+[\\/]|~?\/|file:)/i;
const TRAILING_PUNCTUATION_RE = /[.,;:!?'"`]+$/;
const SAFE_HREF_RE = /^(?:https?:|mailto:|#)/i;

const LINK_CLASS = "local-folder-link";
const PATH_ATTR = "data-local-path";

interface TextHit {
  node: Text;
  start: number;
  end: number;
  path: string;
}

function decodeHref(href: string): string {
  try {
    return decodeURI(href);
  } catch {
    return href;
  }
}

function collectTextHits(root: HTMLElement): TextHit[] {
  const hits: TextHit[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest("a, pre") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const text = node.data;
    // An inline `code` span holding nothing but a path is the one place a
    // path may contain spaces (e.g. `C:\Program Files`).
    if (node.parentElement?.tagName === "CODE" && WHOLE_PATH_RE.test(text.trim())) {
      const path = text.trim();
      const start = text.indexOf(path);
      hits.push({ node, start, end: start + path.length, path });
      continue;
    }
    for (const match of text.matchAll(PATH_IN_TEXT_RE)) {
      const path = match[0].replace(TRAILING_PUNCTUATION_RE, "");
      if (path.length < 2) continue;
      hits.push({ node, start: match.index!, end: match.index! + path.length, path });
    }
  }
  return hits;
}

// Markdown links whose target is a local path ([work](C:\work),
// [work](file:///C:/work)) rather than a web address.
function collectAnchorPaths(root: HTMLElement): Map<HTMLAnchorElement, string> {
  const anchors = new Map<HTMLAnchorElement, string>();
  for (const a of root.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = a.getAttribute("href")!;
    if (SAFE_HREF_RE.test(href)) continue;
    anchors.set(a, decodeHref(href));
  }
  return anchors;
}

function wrapTextHits(hits: TextHit[]): void {
  // Splitting a text node invalidates later offsets into it, so work from
  // the end of each node backwards.
  for (const hit of [...hits].reverse()) {
    const range = document.createRange();
    range.setStart(hit.node, hit.start);
    range.setEnd(hit.node, hit.end);
    const link = document.createElement("a");
    link.href = "#";
    link.className = LINK_CLASS;
    link.setAttribute(PATH_ATTR, hit.path);
    link.title = `Open in file manager: ${hit.path}`;
    range.surroundContents(link);
  }
}

// Turns folder paths in rendered note HTML into links, but only the ones
// that actually exist as folders on this machine (checked by the server), so
// mistyped or stale paths stay plain text. `isCancelled` reports whether the
// content was replaced while the server check was in flight.
export async function linkifyLocalFolders(root: HTMLElement, isCancelled: () => boolean): Promise<void> {
  const hits = collectTextHits(root);
  const anchors = collectAnchorPaths(root);
  const candidates = [...new Set([...hits.map((h) => h.path), ...anchors.values()])];
  if (candidates.length === 0) return;

  const existing = new Set(await checkLocalFolders(candidates));
  if (isCancelled()) return;

  wrapTextHits(hits.filter((h) => existing.has(h.path)));
  for (const [a, path] of anchors) {
    if (!existing.has(path)) continue;
    a.classList.add(LINK_CLASS);
    a.setAttribute(PATH_ATTR, path);
    a.removeAttribute("target");
    a.title = `Open in file manager: ${path}`;
  }
}

export function localFolderPathFromEvent(event: MouseEvent): string | null {
  const target = event.target as Element | null;
  return target?.closest(`[${PATH_ATTR}]`)?.getAttribute(PATH_ATTR) ?? null;
}
