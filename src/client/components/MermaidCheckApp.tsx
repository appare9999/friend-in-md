import { useEffect, useMemo, useState } from "react";
import mermaid from "mermaid";
import plantumlEncoder from "plantuml-encoder";

mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });

type DiagramType = "mermaid" | "plantuml" | "markmap" | "d2" | "nomnoml" | "table";

type DiagramTab = {
  id: string;
  name: string;
  kind: DiagramType;
  source: string;
};

type PreviewState = {
  html: string | null;
  error: string | null;
};

const DEFAULT_SAMPLES: Record<DiagramType, string> = {
  mermaid: `flowchart TD
  A[User] -->|submits| B[Form]
  B --> C{Input valid?}
  C -->|yes| D[Save data]
  C -->|no| E[Validation error]
  D --> F[Success]
  E --> G[Notify user]`,
  plantuml: `@startuml
actor User
participant App
User -> App: Submit request
App -> App: Validate input
alt valid
  App -> Database: Save
  Database --> App: OK
else invalid
  App --> User: Error
end
@enduml`,
  markmap: `# Project plan
## Goals
- Define scope
- Ship MVP
## Tasks
- Design UI
- Build backend`,
  d2: `direction: right
start: { shape: circle }
start -> app: trigger
app -> db: read
app -> ui: render
ui -> user: show`,
  nomnoml: `[Customer] -> [Order]
[Order] -> [Invoice]
[Order] -> [Payment]`,
  table: `| Name | Role | Status |
| --- | --- | --- |
| Alice | Designer | Active |
| Bob | Engineer | Review |`,
};

const FORMAT_HELP: Record<DiagramType, string> = {
  mermaid: "Flowcharts, sequence diagrams, and state diagrams.",
  plantuml: "UML and system diagrams rendered via PlantUML.",
  markmap: "Markdown mind maps for concepts and hierarchies.",
  d2: "Structured diagrams with D2 syntax.",
  nomnoml: "UML notation with Nomnoml syntax.",
  table: "Markdown-style tables rendered as HTML tables.",
};

function makeTab(kind: DiagramType, source = DEFAULT_SAMPLES[kind], name?: string): DiagramTab {
  return {
    id: crypto.randomUUID(),
    name: name ?? `Diagram ${Math.max(1, Math.round(Math.random() * 1000))}`,
    kind,
    source,
  };
}

function parseMarkdownTable(source: string): string {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("A markdown table requires a header row and at least one data row.");
  }

  const rows = lines
    .map((line) =>
      line
        .split("|")
        .map((cell) => cell.trim())
        .filter((cell, index, array) => {
          if (index === 0 && cell === "") return false;
          if (index === array.length - 1 && cell === "") return false;
          return true;
        })
    )
    .filter((cells) => cells.length > 1);

  if (rows.length < 2) {
    throw new Error("Could not parse a valid markdown table.");
  }

  const [header, ...body] = rows;
  const headerCells = header.map((cell) => `<th>${cell}</th>`).join("");
  const bodyCells = body
    .map(
      (row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`
    )
    .join("");

  return `<table><thead><tr>${headerCells}</tr></thead><tbody>${bodyCells}</tbody></table>`;
}

async function renderMermaidSource(source: string): Promise<string> {
  const { svg } = await mermaid.render(`mermaid-check-${crypto.randomUUID()}`, source);
  return svg;
}

async function renderPlantumlSource(source: string): Promise<string> {
  const encoded = plantumlEncoder.encode(source);
  const response = await fetch(`/api/diagrams/plantuml/svg/${encoded}`);
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(body.error ?? `PlantUML render failed: ${response.status}`);
  }
  return response.text();
}

async function renderMarkmapSource(source: string): Promise<string> {
  const { Transformer } = await import("markmap-lib");
  const { Markmap } = await import("markmap-view");
  const transformer = new Transformer();
  const { root } = transformer.transform(source);
  const wrapper = document.createElement("div");
  wrapper.className = "markmap-wrapper";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "markmap-svg");
  wrapper.appendChild(svg);
  Markmap.create(svg, { color: () => "#3a4f8f" }, root);
  return wrapper.innerHTML;
}

async function renderD2Source(source: string): Promise<string> {
  const { D2 } = await import("@d2lang/d2");
  const d2 = new D2();
  try {
    const result = await d2.compile(source);
    return await d2.render(result.diagram, result.renderOptions);
  } finally {
    await d2.dispose();
  }
}

async function renderNomnomlSource(source: string): Promise<string> {
  const globalRef = globalThis as typeof globalThis & {
    nomnoml?: { renderSvg: (value: string) => string };
  };

  if (globalRef.nomnoml?.renderSvg) {
    return globalRef.nomnoml.renderSvg(source);
  }

  await new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>("script[data-nomnoml-loader]");
    if (existingScript) {
      if (globalRef.nomnoml?.renderSvg) {
        resolve();
        return;
      }
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("Failed to load Nomnoml")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/nomnoml@1.6.0/dist/nomnoml.js";
    script.async = true;
    script.dataset.nomnomlLoader = "true";
    script.onload = () => {
      if (!globalRef.nomnoml?.renderSvg) {
        reject(new Error("Nomnoml library did not load correctly."));
        return;
      }
      resolve();
    };
    script.onerror = () => reject(new Error("Failed to load Nomnoml"));
    document.head.appendChild(script);
  });

  return globalRef.nomnoml!.renderSvg(source);
}

function renderTableSource(source: string): string {
  return parseMarkdownTable(source);
}

async function renderDiagramForKind(kind: DiagramType, source: string): Promise<string> {
  switch (kind) {
    case "mermaid":
      return renderMermaidSource(source);
    case "plantuml":
      return renderPlantumlSource(source);
    case "markmap":
      return renderMarkmapSource(source);
    case "d2":
      return renderD2Source(source);
    case "nomnoml":
      return renderNomnomlSource(source);
    case "table":
      return renderTableSource(source);
    default:
      return "";
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function svgToPngBlob(svgText: string, scale = 2): Promise<Blob> {
  const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 800;
      const height = img.naturalHeight || 600;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas 2d context unavailable"));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        if (blob) resolve(blob);
        else reject(new Error("PNG conversion failed"));
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not rasterize SVG"));
    };
    img.src = url;
  });
}

function sanitizeFilename(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "diagram";
}

async function saveRenderedPreview(tab: DiagramTab, previewHtml: string | null): Promise<void> {
  if (!previewHtml) {
    return;
  }

  const wrapper = document.createElement("div");
  wrapper.innerHTML = previewHtml;
  const svgNode = wrapper.querySelector("svg");
  if (!(svgNode instanceof SVGSVGElement)) {
    throw new Error("This preview does not contain a native SVG to export as an image.");
  }

  const clonedSvg = svgNode.cloneNode(true) as SVGSVGElement;
  clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const serialized = new XMLSerializer().serializeToString(clonedSvg);
  const pngBlob = await svgToPngBlob(serialized);
  downloadBlob(pngBlob, `${sanitizeFilename(tab.name)}.png`);
}

export function MermaidCheckApp() {
  const [tabs, setTabs] = useState<DiagramTab[]>(() => [
    {
      id: crypto.randomUUID(),
      name: "Diagram 1",
      kind: "mermaid",
      source: DEFAULT_SAMPLES.mermaid,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedTabIds, setSelectedTabIds] = useState<string[]>([]);
  const [previewCache, setPreviewCache] = useState<Record<string, PreviewState>>({});

  useEffect(() => {
    if (tabs.length === 0) {
      setActiveTabId(null);
      return;
    }

    if (!activeTabId || !tabs.some((tab) => tab.id === activeTabId)) {
      setActiveTabId(tabs[0].id);
    }
  }, [activeTabId, tabs]);

  useEffect(() => {
    if (tabs.length === 0) {
      setSelectedTabIds([]);
      return;
    }

    setSelectedTabIds((current) => {
      if (current.length === 0) {
        return [tabs[0].id];
      }
      const kept = current.filter((id) => tabs.some((tab) => tab.id === id));
      if (kept.length > 0) return kept;
      return [tabs[0].id];
    });
  }, [tabs]);

  useEffect(() => {
    let cancelled = false;

    const tasks = tabs.map(async (tab) => {
      if (!tab.source.trim()) {
        if (!cancelled) {
          setPreviewCache((current) => ({ ...current, [tab.id]: { html: null, error: null } }));
        }
        return;
      }

      try {
        const nextPreview = await renderDiagramForKind(tab.kind, tab.source);
        if (!cancelled) {
          setPreviewCache((current) => ({ ...current, [tab.id]: { html: nextPreview, error: null } }));
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewCache((current) => ({
            ...current,
            [tab.id]: { html: null, error: err instanceof Error ? err.message : "Render failed" },
          }));
        }
      }
    });

    void Promise.all(tasks);

    return () => {
      cancelled = true;
    };
  }, [tabs]);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0] ?? null;
  const activePreview = activeTab ? previewCache[activeTab.id] : undefined;
  const compareTabs = tabs.filter((tab) => selectedTabIds.includes(tab.id) || (!selectedTabIds.length && tab.id === activeTab?.id));

  const helpTip = useMemo(
    () =>
      "Supported formats: Mermaid, PlantUML, Markmap, D2, Nomnoml, and markdown tables. Paste source and switch formats from the dropdown.",
    []
  );

  const updateActiveTab = (patch: Partial<DiagramTab>) => {
    if (!activeTab) return;
    setTabs((current) =>
      current.map((tab) => (tab.id === activeTab.id ? { ...tab, ...patch } : tab))
    );
  };

  const addTab = () => {
    const sourceKind = activeTab?.kind ?? "mermaid";
    const nextTab = makeTab(sourceKind, DEFAULT_SAMPLES[sourceKind], `Diagram ${tabs.length + 1}`);
    setTabs((current) => [...current, nextTab]);
    setActiveTabId(nextTab.id);
    setSelectedTabIds((current) => [...current, nextTab.id]);
  };

  const removeTab = (id: string) => {
    setTabs((current) => {
      if (current.length === 1) {
        return current;
      }
      const next = current.filter((tab) => tab.id !== id);
      if (activeTabId === id) {
        setActiveTabId(next[0]?.id ?? null);
      }
      return next;
    });
    setSelectedTabIds((current) => current.filter((tabId) => tabId !== id));
  };

  const toggleSelectedTab = (id: string) => {
    setSelectedTabIds((current) =>
      current.includes(id) ? current.filter((tabId) => tabId !== id) : [...current, id]
    );
  };

  const handleTabTitleEdit = (id: string, title: string) => {
    setTabs((current) =>
      current.map((tab) => (tab.id === id ? { ...tab, name: title || tab.name } : tab))
    );
  };

  return (
    <div className="mermaid-check-app">
      <header className="mermaid-check-header">
        <div>
          <h1>Diagram Preview</h1>
        </div>
        <button
          type="button"
          className="mermaid-check-open-main"
          onClick={() => window.open("/", "friend-in-md-main", "popup,width=1200,height=800")}
        >
          Open main app
        </button>
      </header>

      <div className="mermaid-check-toolbar">
        <label htmlFor="diagram-type-select" className="mermaid-check-label">
          Format
        </label>
        <select
          id="diagram-type-select"
          className="mermaid-check-select"
          value={activeTab?.kind ?? "mermaid"}
          onChange={(event) => {
            const nextKind = event.target.value as DiagramType;
            updateActiveTab({ kind: nextKind, source: DEFAULT_SAMPLES[nextKind] });
          }}
        >
          {Object.entries(DEFAULT_SAMPLES).map(([value]) => (
            <option key={value} value={value}>
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="mermaid-check-help"
          title={helpTip}
          aria-label="Supported format help"
        >
          ?
        </button>
        <button type="button" className="mermaid-check-action" onClick={addTab}>
          + New tab
        </button>
        <button
          type="button"
          className={`mermaid-check-action ${compareMode ? "is-active" : ""}`}
          onClick={() => setCompareMode((current) => !current)}
        >
          {compareMode ? "Single view" : "Compare selected"}
        </button>
      </div>

      <div className="mermaid-check-tabs" aria-label="Diagram tabs">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`mermaid-check-tab-item ${tab.id === activeTab?.id ? "is-active" : ""}`}
          >
            <button
              type="button"
              className="mermaid-check-tab-button"
              onClick={() => setActiveTabId(tab.id)}
            >
              {tab.name}
            </button>
            {compareMode ? (
              <button
                type="button"
                className={`mermaid-check-tab-select ${selectedTabIds.includes(tab.id) ? "selected" : ""}`}
                onClick={() => toggleSelectedTab(tab.id)}
                aria-label={selectedTabIds.includes(tab.id) ? `Remove ${tab.name} from comparison` : `Add ${tab.name} to comparison`}
              >
                {selectedTabIds.includes(tab.id) ? "✓" : "+"}
              </button>
            ) : null}
            {tabs.length > 1 ? (
              <button
                type="button"
                className="mermaid-check-tab-close"
                onClick={() => removeTab(tab.id)}
                aria-label={`Remove ${tab.name}`}
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
      </div>

      {compareMode ? (
        <div className="mermaid-check-compare-grid">
          {compareTabs.map((tab) => {
            const preview = previewCache[tab.id];
            return (
              <div key={tab.id} className="mermaid-check-compare-card">
                <div className="mermaid-check-compare-header">
                  <strong>{tab.name}</strong>
                  <button
                    type="button"
                    className="mermaid-check-action small"
                    onClick={() => void saveRenderedPreview(tab, preview?.html ?? null).catch(() => {})}
                  >
                    Download PNG
                  </button>
                </div>
                {preview?.error ? (
                  <div className="mermaid-check-error">{preview.error}</div>
                ) : preview?.html ? (
                  <div className="mermaid-check-preview mermaid-check-compare-preview" dangerouslySetInnerHTML={{ __html: preview.html }} />
                ) : (
                  <div className="mermaid-check-preview mermaid-check-compare-preview">
                    <p>No preview yet</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : activeTab ? (
        <div className="mermaid-check-panels">
          <section className="mermaid-check-panel">
            <div className="mermaid-check-panel-header">
              <label htmlFor="mermaid-check-source" className="mermaid-check-label">
                {activeTab.kind === "table" ? "Markdown table" : `${activeTab.kind.charAt(0).toUpperCase() + activeTab.kind.slice(1)} source`}
              </label>
              <input
                type="text"
                className="mermaid-check-title-input"
                value={activeTab.name}
                onChange={(event) => handleTabTitleEdit(activeTab.id, event.target.value)}
                aria-label="Diagram name"
              />
            </div>
            <textarea
              id="mermaid-check-source"
              className="mermaid-check-textarea mermaid-check-source"
              value={activeTab.source}
              onChange={(event) => updateActiveTab({ source: event.target.value })}
              rows={22}
              spellCheck={false}
            />
          </section>

          <section className="mermaid-check-panel">
            <div className="mermaid-check-preview-toolbar">
              <div className="mermaid-check-format-help" title={FORMAT_HELP[activeTab.kind]}>
                {FORMAT_HELP[activeTab.kind]}
              </div>
              {activePreview && !activePreview.error ? (
                <button
                  type="button"
                  className="mermaid-check-action small"
                  onClick={() => void saveRenderedPreview(activeTab, activePreview.html)}
                >
                  Download PNG
                </button>
              ) : null}
            </div>
            <div className="mermaid-check-preview">
              {activePreview?.error ? <div className="mermaid-check-error">{activePreview.error}</div> : null}
              {activePreview?.html ? (
                <div dangerouslySetInnerHTML={{ __html: activePreview.html }} />
              ) : (
                <p>No preview yet</p>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
