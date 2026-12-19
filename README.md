# You've got a friend in md (and csv)

Let's write files that are easy for AI to read — and become better friends
with AI!

<img src="https://raw.githubusercontent.com/appare9999/friend-in-md/main/docs/images/alien_cowboy_dog.png" alt="Alien in a spacesuit and a cowboy dog" width="600">

Point it at any folder of markdown (and csv) files (nested folders preserved),
browse and edit them in a rich WYSIWYG editor right in the browser, and search
across the whole tree. Files default to **locked** (read-only) — unlock one
explicitly before editing, then lock it again when you're done.

## Quick start

No install needed — run it with `npx`:

```bash
npx friend-in-md
```

or point it straight at a folder:

```bash
npx friend-in-md ~/notes
```

See [Usage](#usage) for options.

## Features

- **WYSIWYG editing** — powered by [Milkdown](https://milkdown.dev)/Crepe. The
  editor is always in rendered form, not raw markdown text. Hover the left
  edge of any block for a **+** menu to insert headings, lists, tables, code
  blocks, quotes, and more.
- **Lock / Unlock** — every file starts locked. Click **Unlock** to make it
  editable, **Save** to write changes to disk, **Lock** to make it read-only
  again.
- **CSV editing** — csv files show up in the folder browser too, as an
  editable spreadsheet-style grid (add/remove rows and columns, sort by a
  column from its header menu). Drag or Shift+click to select a range of
  cells; Ctrl+C / Ctrl+V copy and paste it as tab-separated text (works with
  Excel / Google Sheets), and the bottom-right shows the sum and average of
  any numbers in it. Drag the small square at the selection's corner down or
  right to fill a series (1, 2, 3…) or copies - pick the default in Settings,
  hold Ctrl while dragging to switch. Same
  lock/unlock/save flow as markdown. Files larger than the CSV size limit
  (500 KB by default, adjustable from 100 KB to 10 MB in Settings) are shown
  in the tree but blocked from opening, so a huge CSV can't lock up the
  browser.
- **Autosave** — while a file is unlocked, your edits are saved automatically
  about 3 seconds after you stop typing, so work survives a crash or a closed
  tab. **Save** still works for saving right away.
- **Colored text** — inline `<span style="color: red">…</span>` (or legacy
  `<font color="red">…</font>`) in a markdown file renders as colored text
  instead of showing the raw tag. Other raw HTML stays inert.
- **Search** — searches file names and file contents across every markdown and
  csv file under the selected folder, however deeply nested. Click a result to
  jump straight to that file.
- **Native folder picker** — "Browse for folder…" opens your OS's real folder
  dialog (Explorer / Finder / GTK), so you don't have to type a path. Works
  from Windows, macOS, Linux, and WSL2 (see below). The folder picker screen
  also remembers the last 8 folders you've opened (saved in the browser, per
  device) as one-click **Recent folders** shortcuts — click ✕ next to one to
  remove it from the list.
- **Diagrams (Mermaid / PlantUML)** — fenced code blocks written as
  ` ```mermaid ` or ` ```plantuml ` render as live diagrams right in the
  editor. Each rendered diagram gets its own toolbar:
- **Mermaid check** — a dedicated popup page opens from the home screen or
  sidebar to paste a Mermaid diagram and the intended flow, then render it in
  a browser so you can verify whether the diagram matches the idea before
  saving it into a note.
  - **Download PNG** — saves the diagram as a raster image, for both Mermaid
    and PlantUML diagrams.
  - **Download SVG** — Mermaid only. Mermaid renders entirely in your browser,
    so its SVG is trustworthy to save as-is. PlantUML source is instead sent
    to the public `plantuml.com` rendering server (proxied through the
    You've got a friend in md server, with `kroki.io` as a fallback) to come
    back as SVG — since that SVG is unsanitized third-party output,
    You've got a friend in md only offers the rasterized PNG download for it,
    not the raw SVG. Don't put sensitive diagram content in PlantUML blocks if
    that matters to you.
  - **Fullscreen** — expands the diagram to fill the screen (native browser
    fullscreen, `Esc` to exit).
- **Insert image from folder** — while editing, the **🖼 Insert image**
  toolbar button opens a browser scoped to your notes folder. Navigate into
  subfolders and click an image to insert it. The markdown file itself keeps
  an ordinary relative path (e.g. `![](../assets/photo.png)`), so it stays
  readable in any other markdown tool — You've got a friend in md just
  resolves that path to display the image live while you edit.
- **Image viewer** — image files (png / jpg / gif / webp / svg / bmp / avif)
  appear in the file tree too; click one to view it. Double-click any image
  inside a note to open it fullscreen — scroll to zoom, drag to pan, `Esc` to
  close.
- **PDF export** — the **🖨 Export PDF** toolbar button opens your browser's
  print dialog scoped to just the note content (sidebar/toolbar/TOC hidden),
  so "Save as PDF" produces a clean copy of what's on screen.
- **Marp slide decks** — a markdown file with `marp: true` in its YAML front
  matter is treated as a [Marp](https://marp.app/) slide deck and opens
  read-only, rendered as actual slides (via
  [`@marp-team/marp-core`](https://github.com/marp-team/marp-core)) instead of
  the normal WYSIWYG editor — no lock/edit controls for these files, edit the
  markdown itself in another tool. A **Theme** dropdown in the toolbar
  switches between Marp's built-in `default` / `gaia` / `uncover` themes plus
  any custom ones, writing the choice back to the file's `theme:` front
  matter. Drop your own theme CSS files (using Marp's `/* @theme name */`
  convention) into a `.marp-themes/` folder at the root of your notes
  directory and they show up in the dropdown too — the same folder is passed
  to `marp-cli` for PowerPoint export, so custom themes render correctly
  there as well. A **🎞 Export PowerPoint** toolbar button converts it to `.pptx` (via
  [`@marp-team/marp-cli`](https://github.com/marp-team/marp-cli)) and
  downloads it — this requires a Chrome/Chromium install on the machine
  running the server. A **▶ Present** toolbar button starts a fullscreen
  slideshow (arrow keys/space/Backspace/Esc to navigate). A **📝 Presenter
  notes** button inside the slideshow opens the script in a separate
  window — drag it to a second display; it stays in sync with the slideshow
  either way (advance from either window). Write the
  script for a slide as a plain HTML comment inside it (`<!-- like this -->`)
  — Marp's own convention, so it never
  renders as visible slide content.

- **Settings** — the ⚙ button in the sidebar holds the editor font, the
  CSV size limit and fill-handle default, the quick-note folder, and
  sliders for the sidebar, content and table-of-contents widths. Everything
  except the quick-note folder is remembered in the browser.

## How it fits into your workflow

You've got a friend in md is a standalone tool, not something that lives
inside your notes repo. Your markdown notes stay in their own git repository
on GitHub/GitLab (or nowhere at all — git is optional);
You've got a friend in md just points at whatever local folder that repo
happens to be cloned into.

<img src="https://raw.githubusercontent.com/appare9999/friend-in-md/main/docs/images/workflow.png" alt="Workflow diagram">

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart LR
    A["GitHub / GitLab\nyour-notes repo"] -->|git clone / pull| B["local folder\ne.g. ~/notes"]
    B -.->|npx friend-in-md ~/notes| C["You've got a friend in md server\nlocalhost:4317"]
    C --> D["Browser UI\nbrowse / edit / lock"]
    D -.->|your own git add/commit/push,\nwhenever you want| A
```

</details>

- The **notes repo** and the **You've got a friend in md tool** are two
  completely separate things — different repos, different lifecycles.
- You've got a friend in md doesn't need your notes folder to be a git repo at
  all; if it is one, committing/pushing back to GitHub/GitLab is still
  entirely up to you and your normal git tooling, outside of
  You've got a friend in md.

## System architecture

<img src="https://raw.githubusercontent.com/appare9999/friend-in-md/main/docs/images/architecture.png" alt="System architecture diagram">

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart TB
    subgraph UserMachine["Your machine"]
        subgraph Browser["Browser UI"]
            Main["Main app\nfile tree / editor / search / lock UI"]
            QuickPopup["Quick-note popup\n/quick-note.html"]
        end

        subgraph Server["friend-in-md server\nFastify + Node.js"]
            Routes["HTTP routes\n/files, /search, /quick-notes, /quick-note-content"]
            State["ServerState\ncurrent vault root\nquick-note folder\nwatchers + cache"]
            QuickLib["Quick note helpers\nlistQuickNotes(), isQuickNote(), extractQuickNoteTitle()"]
            Watcher["Filesystem watcher\ninvalidates cache on edits"]
        end

        Notes["Notes folder\nMarkdown + CSV files"]
        Config["~/.friend-in-md/\nquick-note-settings.json"]
    end

    Main -->|HTTP /api/*| Routes
    QuickPopup -->|fetches note list + content| Routes
    Routes --> State
    State --> Watcher
    Watcher -->|file/tree changes| State
    Routes -->|read/write files| Notes
    Routes --> QuickLib
    QuickLib -->|scan markdown files for frontmatter\nquick: true| Notes
    State -->|persisted setting| Config
    Config -->|loaded at startup| State
```

</details>

At a high level, the browser never reads the notes folder directly. It talks to
`friend-in-md` via HTTP, and the server owns the filesystem access, the vault
state, and the optional quick-note folder state.

- The main vault root is the currently open notes directory in the app.
- The quick-note folder is a separate, global setting stored under
  `~/.friend-in-md/quick-note-settings.json` and is independent from the active
  vault root.
- The server keeps lightweight caches for quick-note scans and invalidates them
  when files change, instead of re-walking the entire folder on every popup open.

## Quick note mechanism

The quick-note popup is a second, standalone read-only view that can run even
when no vault is open.

### 1) Global config, independent from the vault

`ServerState` initializes quick-note state at server startup via
`initQuickNotes()`. That loads the saved folder from disk and starts watching it:

- `loadQuickNoteFolder()` reads `~/.friend-in-md/quick-note-settings.json`
- `saveQuickNoteFolder()` writes the same file atomically via a temp file + rename
- `setQuickNoteFolder()` updates the in-memory value, clears the cached note list,
  and restarts the folder watcher

This is intentionally separate from the active vault root: the quick-note folder
is not tied to whichever notes directory you happen to have open in the app.

### 2) Folder scanner and note detection

The backend scanner is in `src/server/lib/quickNote.ts`.

`listQuickNotes(folder)` does this:

1. Builds a file tree for the configured folder.
2. Collects all markdown file paths under it.
3. Reads those files with a bounded concurrency pool (`READ_CONCURRENCY = 16`)
   instead of opening everything at once.
4. Checks each file for a YAML frontmatter block with `quick: true`.
5. Returns only files that match, with a display title derived from the first
   `# heading` or the filename if no heading exists.

The detection is intentionally simple and cheap:

```ts
export function isQuickNote(content: string): boolean {
  const match = content.match(FRONTMATTER_RE);
  if (!match) return false;
  return /^\s*quick\s*:\s*true\s*$/m.test(match[1]);
}
```

So a file is considered a quick note when it starts like this:

```markdown
---
quick: true
---
# Meeting notes
```

### 3) HTTP API surface

The route layer is in `src/server/routes/quickNotes.ts`.

It exposes these endpoints:

- `GET /api/quick-notes` — returns `{ notes, folderOpen }`
- `GET /api/quick-note-folder` — returns the configured folder path
- `PUT /api/quick-note-folder` — updates the folder, validates that it is a real
  absolute directory path
- `POST /api/quick-note-folder/pick` — opens the native OS folder picker
  (`pickFolderNative()`) and stores the result
- `GET /api/quick-note-content?path=...` — loads the raw content of a note by a
  relative path inside the quick-note folder

All paths are resolved relative to the configured quick-note folder with
`resolveWithinRoot(...)`, so a malicious or malformed request cannot escape that
folder.

### 4) Popup UI and installability

The popup itself is served as a dedicated page (`/quick-note.html`) backed by
`QuickNoteApp.tsx`.

On load it:

1. Calls `fetchQuickNotes()` to get the list of quick notes.
2. Shows a "no folder configured" state if nothing is set yet.
3. Remembers the last opened note in `sessionStorage`.
4. Fetches the selected note's text via `fetchQuickNoteContent(selectedPath)`.
5. Renders it as markdown with `MarkdownIt`, removing the YAML frontmatter first
   via `stripFrontmatter()` before display.

The popup is intentionally read-only: it doesn't open the main vault editor or
allow direct editing. If you need to modify a note, it is expected to open in the
main app instead.

The small standalone app behavior is enabled via:

- `src/client/public/quick-note-manifest.webmanifest`
- `src/client/public/quick-note-sw.js`
- the Chromium `beforeinstallprompt` flow in `QuickNoteApp.tsx`

That makes it installable as a small app shortcut in the taskbar/dock/start
menu, even though it still lives as one more browser page behind the scenes.

### 5) Cache + watcher behavior

The quick-note folder is watched, and the list is cached. The watcher listens for
`tree-changed` and `file-changed` events and clears `quickNotesCache` when the
folder changes. That avoids re-scanning the entire directory every time the popup
opens while still updating quickly after a file is added, renamed, or edited.

In other words, the popup is intentionally optimized for a quick glance:

- discover eligible notes cheaply
- show the selected note immediately
- refresh only when the underlying file tree changes

## Usage

```bash
npx friend-in-md
```

No clone, no `npm install` step — `npx` fetches the package from the npm
registry and runs it. Opens a local server (default `http://127.0.0.1:4317`)
and your browser. If you don't pass a folder, pick one from the in-browser
folder picker; you can also launch straight into a folder:

```bash
npx friend-in-md ~/notes
```

Options:

- `--port <n>` — port to listen on (default `4317`). If that port is already
  taken (e.g. by another app or Docker container), You've got a friend in md
  automatically tries the next port up instead of failing. Without `--port`,
  it first tries whichever port it used last time.
- `--no-open` — don't auto-open the browser
- `--verbose` — print raw per-request logs (method, status, timing) in
  addition to the normal friendly log. Off by default: everyday use only
  prints short emoji lines like "📄 Opened file: notes.md" for what you
  actually did (open/save/lock/search/etc).

## Quick note popup

Want to glance at something you flagged for recall — a command, a snippet —
without opening the full editor? Click **📝 Quick note** in the sidebar. It
opens a small, read-only popup window separate from the main app.

First pick the folder to scan: open **⚙ Settings → Quick note folder** and
choose it with your OS's folder dialog. This is a separate setting from the
folder open in the main app (and stays set across restarts), so the popup
works no matter which notes folder you're browsing.

Flag any markdown file in that folder as a quick note by adding this to the
very top:

```markdown
---
quick: true
---
```

It'll show up in the popup (title = the file's first `# heading`, or its
filename). Flag more than one file and a small switcher appears so you can
flip between them. The popup is view-only by design — open the file in the
full app if you need to edit it.

From inside the popup, click **📌 Install as app** (Chrome/Edge) to install it
as a standalone app with its own icon in your taskbar/dock/start menu — so you
can minimize it and bring it back with a click, the same as any other app,
without keeping a browser tab around.

Links in a quick note are clickable: web URLs open in your browser, and folder
paths open in your OS file manager (Explorer / Finder / your Linux file
manager). Folder paths are recognized when written as plain text
(`C:\work\project`, `C:/work`, `\\server\share\dir`, `/home/me/notes`,
`~/notes`), as an inline code span (`` `C:\Program Files\App` `` — the only
form that may contain spaces), or as a markdown link
(`[project](file:///C:/work/project)`). Only paths that are **existing
folders** become links (shown with a 📁); files are never opened or run, and
mistyped or missing paths stay plain text. Running under WSL2, Windows paths
and WSL paths both open in Windows Explorer.

## Open a single .md file (Explorer "Open with")

Click **📄 Open .md file** (sidebar, or **Open .md file** on the home screen)
to open the standalone single-file page. Use **📌 Install as app**
(Chrome/Edge) there, and "Friend in MD" gets registered as a handler for
`.md` / `.markdown` files — it shows up in Explorer's **Open with** menu, and
can be set as the default app, just like any other editor.

A file opened this way starts as a locked, read-only preview. Click
**🔓 Unlock to edit** — the browser asks once for permission to write to that
file — and edit it in the same WYSIWYG editor; it autosaves ~3 seconds after
you stop typing (or press **Save** / Ctrl+S), and **🔒 Lock** saves and returns
to preview. If another program changed the file since it was opened, saving
stops and offers **Reload from disk** or **Overwrite with my version**.

Limits: the friend-in-md server must be running on the same port the app was
installed from (it remembers its last port, so normally it is). The file is
read and written directly by the browser, outside any notes folder, so
relative image paths in it aren't displayed.

## Try it: a hands-on tutorial with `test_md/`

This repo ships a `test_md/` folder with a sample `test.md` containing Mermaid
and PlantUML diagrams, so you can try the diagram/image features without
setting up your own notes first. This step needs a clone of the repo (the
`test_md/` folder isn't published in the npm package) — everyday usage against
your own notes only needs `npx friend-in-md <dir>`, no clone.

1. Start You've got a friend in md pointed at the sample folder:

   ```bash
   npx friend-in-md test_md
   ```

2. In the file tree on the left, click **test.md**. It opens **locked**
   (read-only) — you'll see two Mermaid diagrams (a flowchart and a sequence
   diagram) and two PlantUML diagrams (a class diagram and a sequence diagram)
   already rendered.
3. Hover a diagram and try its toolbar:
   - Click **Fullscreen** to expand it, `Esc` to leave fullscreen.
   - Click **Download PNG** to save it as a file (the Mermaid one also offers
     **Download SVG**).
4. Click **Unlock** in the top toolbar to make the file editable. Each
   diagram's code block now shows the raw Mermaid/PlantUML source above the
   rendered preview — edit a line (e.g. change a label in the flowchart) and
   watch the diagram re-render automatically after a short pause.

5. Try image insertion: click **🖼 Insert image** in the toolbar. Since
   `test_md/` has no images yet, first drop an image file (e.g. `logo.png`)
   into the `test_md/` folder on disk, then reopen the picker — it'll show
   up and clicking it inserts it at the cursor.
6. Click **Save** to write your changes to `test_md/test.md`, then **Lock**
   to make it read-only again.

## How locking works

- Every file starts **locked** (read-only) by default.
- **Unlock** — makes the file editable.
- Edit, then **Save** — writes the change to disk.
- **Lock** — makes it read-only again, to guard against accidental edits.
- Lock state is stored under your home directory (`~/.friend-in-md/`), not
  inside your notes folder — nothing is ever written into the folder you're
  browsing except your own edits. The same directory also holds the last
  used port and the quick-note folder setting.
