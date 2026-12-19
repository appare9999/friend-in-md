import { useCallback, useEffect, useRef, useState } from "react";
import { Editor } from "./Editor.js";

const AUTOSAVE_IDLE_MS = 3000;

// File Handling API (launchQueue) and the permission half of the File System
// Access API aren't in TypeScript's DOM lib yet.
type PermissionMode = { mode: "read" | "readwrite" };
interface PermissionedFileHandle extends FileSystemFileHandle {
  queryPermission(desc: PermissionMode): Promise<PermissionState>;
  requestPermission(desc: PermissionMode): Promise<PermissionState>;
}
interface LaunchParams {
  files: readonly FileSystemHandle[];
}
declare global {
  interface Window {
    launchQueue?: { setConsumer(consumer: (params: LaunchParams) => void): void };
    showOpenFilePicker?: (options?: object) => Promise<FileSystemFileHandle[]>;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

interface OpenDoc {
  handle: PermissionedFileHandle;
  name: string;
  // Bumped per load so the editor remounts with the new content.
  version: number;
  content: string;
  // The file's mtime as of our last read/write, to notice when another
  // program (e.g. a text editor) changed it underneath us.
  lastModified: number;
}

// A note opened from Explorer has no vault around it, so relative image paths
// can't be resolved - leave them as-is rather than pointing them at whatever
// vault the server happens to have open.
const keepImageSrc = (src: string) => src;

export function OpenFileApp() {
  const [doc, setDoc] = useState<OpenDoc | null>(null);
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const draftRef = useRef("");
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  // When Ctrl+S was pressed - the editor reports edits ~200ms late, so a
  // save requested right after typing has to wait for that change to land.
  const saveRequestedAtRef = useRef(0);

  const loadHandle = useCallback(async (handle: FileSystemHandle) => {
    if (handle.kind !== "file") return;
    if (dirtyRef.current && !window.confirm("Discard unsaved changes to the current file?")) return;
    try {
      const file = await (handle as FileSystemFileHandle).getFile();
      const content = await file.text();
      draftRef.current = content;
      setDoc((prev) => ({
        handle: handle as PermissionedFileHandle,
        name: file.name,
        version: (prev?.version ?? 0) + 1,
        content,
        lastModified: file.lastModified,
      }));
      setEditing(false);
      setDirty(false);
      setConflict(false);
      setError(null);
      document.title = `${file.name} — friend in md`;
    } catch (err) {
      setError(`Could not read the file: ${(err as Error).message}`);
    }
  }, []);

  useEffect(() => {
    window.launchQueue?.setConsumer((params) => {
      if (params.files.length > 0) loadHandle(params.files[0]);
    });
  }, [loadHandle]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const pickFile = async () => {
    if (!window.showOpenFilePicker) {
      setError("This browser can't open local files directly. Use Chrome or Edge.");
      return;
    }
    try {
      const [handle] = await window.showOpenFilePicker({
        types: [{ description: "Markdown", accept: { "text/markdown": [".md", ".markdown"] } }],
      });
      await loadHandle(handle);
    } catch (err) {
      if ((err as DOMException).name !== "AbortError") setError((err as Error).message);
    }
  };

  // Writes the draft back to the file. Refuses (and flags a conflict) if the
  // file changed on disk since we read it, unless `overwrite` is set.
  const save = useCallback(
    async (overwrite = false): Promise<boolean> => {
      if (!doc) return false;
      setSaving(true);
      setError(null);
      try {
        const onDisk = await doc.handle.getFile();
        if (!overwrite && onDisk.lastModified !== doc.lastModified) {
          setConflict(true);
          return false;
        }
        const content = draftRef.current;
        const writable = await doc.handle.createWritable();
        await writable.write(content);
        await writable.close();
        const written = await doc.handle.getFile();
        setDoc((prev) => (prev && prev.handle === doc.handle ? { ...prev, lastModified: written.lastModified } : prev));
        setConflict(false);
        // Typing during the write leaves the newer draft still unsaved.
        setDirty(draftRef.current !== content);
        return true;
      } catch (err) {
        setError(`Could not save: ${(err as Error).message}`);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [doc]
  );

  useEffect(() => {
    if (!dirty || !editing || saving || conflict) return;
    const timer = setTimeout(() => save(), AUTOSAVE_IDLE_MS);
    return () => clearTimeout(timer);
  }, [dirty, editing, saving, conflict, save]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!editing) return;
        if (dirty) save();
        else saveRequestedAtRef.current = Date.now();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [editing, dirty, save]);

  useEffect(() => {
    if (!dirty || Date.now() - saveRequestedAtRef.current > 1000) return;
    saveRequestedAtRef.current = 0;
    save();
  }, [dirty, save]);

  const startEditing = async () => {
    if (!doc) return;
    // Launching from Explorer only grants read access; writing back needs
    // the user's say-so once (Chrome shows its own "allow editing?" prompt).
    let permission = await doc.handle.queryPermission({ mode: "readwrite" });
    if (permission !== "granted") permission = await doc.handle.requestPermission({ mode: "readwrite" });
    if (permission === "granted") {
      setEditing(true);
    } else {
      setError("Editing needs permission to write to this file.");
    }
  };

  const stopEditing = async () => {
    if (dirty && !(await save())) return;
    setEditing(false);
  };

  const onChange = (markdown: string) => {
    draftRef.current = markdown;
    setDirty(true);
  };

  const status = saving ? "Saving…" : dirty ? "Unsaved changes" : editing ? "Saved" : "Read-only preview";

  return (
    <div className="app open-file-app">
      <header className="open-file-toolbar">
        <span className="open-file-name" title={doc?.name}>
          {doc ? doc.name : "No file open"}
        </span>
        {doc && <span className="open-file-status">{status}</span>}
        <span className="open-file-spacer" />
        {doc &&
          (editing ? (
            <>
              <button onClick={() => save()} disabled={!dirty || saving}>
                Save
              </button>
              <button onClick={stopEditing} disabled={saving}>
                🔒 Lock
              </button>
            </>
          ) : (
            <button onClick={startEditing}>🔓 Unlock to edit</button>
          ))}
        <button onClick={pickFile}>Open file…</button>
        {installPrompt && (
          <button
            onClick={() => {
              installPrompt.prompt();
              setInstallPrompt(null);
            }}
            title="Install as an app so .md files can be opened with it from Explorer / Finder"
          >
            📌 Install as app
          </button>
        )}
      </header>
      {conflict && doc && (
        <div className="error-banner open-file-banner">
          This file was changed by another program since it was opened.
          <button onClick={() => loadHandle(doc.handle)}>Reload from disk</button>
          <button onClick={() => save(true)}>Overwrite with my version</button>
        </div>
      )}
      {error && <div className="error-banner open-file-banner">{error}</div>}
      {doc ? (
        <div className="editor-pane">
          <Editor
            key={doc.version}
            initialValue={doc.content}
            readOnly={!editing}
            filePath={doc.name}
            onChange={onChange}
            resolveImageSrc={keepImageSrc}
          />
        </div>
      ) : (
        <div className="open-file-empty">
          <p>Open a markdown file to preview and edit it.</p>
          <p>
            Install this page as an app (📌 above, or the install icon in the address bar) and it shows up in
            Explorer's <b>Open with</b> menu for <code>.md</code> files.
          </p>
        </div>
      )}
    </div>
  );
}
