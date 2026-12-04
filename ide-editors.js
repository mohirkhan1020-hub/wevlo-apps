// === START: ide-editors.js — PART 1 OF 3 (Premium Mobile UI) ===

import {
  APP_FRAMEWORKS,
  FRAMEWORK_STARTERS,
  buildFrameworkStarter,
  detectFramework,
  ANDROID_LIBRARIES,
  DEFAULT_ANDROID_TEMPLATES,
  analyzeProjectIssues,
  extractCompilerErrors,
  createActivityTemplates,
  runTerminalCommand,
  generateWorkflowYaml,
  sanitizePackageName,
  sanitizeVersionName,
  sanitizeVersionCode,
  extractAppConfigFromFiles,
  applyAppConfigToFiles
} from "./gradle-analyzer.js";
import {
  mountCodeMirror,
  runEditorToolbarAction,
  showAndroidHints,
  renderVisualXmlDesigner,
  encryptGithubSecret
} from "./aide-features.js";

// ======================================================
// Shared Helpers
// ======================================================
async function ensureJSZip() {
  if (window.JSZip) return window.JSZip;
  await new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
  return window.JSZip;
}

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function ensureProjectFiles(proj) {
  if (!proj.files || !Array.isArray(proj.files) || proj.files.length === 0) {
    proj.files = [
      {
        name: "index.html",
        lang: "HTML",
        content:
          proj.html ||
          `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${proj.name}</title>\n</head>\n<body>\n  <h1>${proj.name}</h1>\n  <p>Built with Wevlo Studio</p>\n</body>\n</html>`
      },
      { name: "styles.css", lang: "CSS", content: proj.css || `body { font-family: sans-serif; padding: 20px; }` },
      { name: "script.js", lang: "JS", content: proj.js || `console.log("Ready!");` }
    ];
  }
  return proj.files;
}

function syncProjectPreviewData(proj) {
  const files = ensureProjectFiles(proj);
  const htmlF = files.find((f) => f.name.endsWith(".html"));
  const cssF = files.find((f) => f.name.endsWith(".css"));
  const jsF = files.find((f) => f.name.endsWith(".js"));
  if (htmlF) proj.html = htmlF.content;
  if (cssF) proj.css = cssF.content;
  if (jsF) proj.js = jsF.content;
}

function isImageFile(path = "") {
  return /\.(png|jpe?g|webp|gif)$/i.test(path);
}

function getFileBadge(path) {
  if (path.endsWith(".java")) return `<span class="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">J</span>`;
  if (path.endsWith(".kt") || path.endsWith(".kts")) return `<span class="w-6 h-6 rounded-lg bg-purple-500/20 text-purple-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">K</span>`;
  if (path.endsWith(".dart")) return `<span class="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">D</span>`;
  if (path.endsWith(".py")) return `<span class="w-6 h-6 rounded-lg bg-yellow-500/20 text-yellow-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">Py</span>`;
  if (path.endsWith(".gradle")) return `<span class="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">G</span>`;
  if (path.endsWith(".xml") || path.endsWith(".html")) return `<span class="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">&lt;&gt;</span>`;
  if (path.endsWith(".css")) return `<span class="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">#</span>`;
  if (path.endsWith(".js")) return `<span class="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">JS</span>`;
  if (path.endsWith(".yaml") || path.endsWith(".yml")) return `<span class="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">Y</span>`;
  if (path.endsWith(".json")) return `<span class="w-6 h-6 rounded-lg bg-indigo-500/20 text-indigo-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">{}</span>`;
  if (path.endsWith(".md")) return `<span class="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">MD</span>`;
  if (isImageFile(path) || path.endsWith(".svg")) return `<span class="w-6 h-6 rounded-lg bg-rose-500/20 text-rose-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">IMG</span>`;
  if (path.endsWith(".properties") || path.endsWith(".spec")) return `<span class="w-6 h-6 rounded-lg bg-slate-500/25 text-slate-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">P</span>`;
  if (path.endsWith(".jks") || path.endsWith(".keystore")) return `<span class="w-6 h-6 rounded-lg bg-emerald-500/25 text-emerald-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">KEY</span>`;
  return `<span class="w-6 h-6 rounded-lg bg-slate-500/20 text-slate-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">•</span>`;
}

function toBase64Utf8(str) {
  let bin = "";
  new TextEncoder().encode(str || "").forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const clean = (b64 || "").replace(/\s/g, "");
  if (!clean) return "";
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function sanitizeRepoName(raw) {
  return (
    (raw || "wevlo-app")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .replace(/^-+|-+$/g, "") || "wevlo-app"
  );
}

// ======================================================
// 1. Full-Screen Pro Mobile Web Code Editor
// ======================================================
export function renderProCodeEditor(ctx) {
  const { state, saveProjects, navigate, showToast, render } = ctx;
  const proj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];

  if (!proj) {
    return `
      <div class="max-w-5xl mx-auto px-4 py-6">
        <div class="wevlo-card p-6">
          <div class="flex items-center justify-between mb-8">
            <div class="flex items-center gap-2.5"><i data-lucide="folder" class="w-5 h-5 text-violet-600"></i><h2 class="font-extrabold text-base">Choose a project</h2></div>
            <button onclick="openNewProjectModal()" class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold">+ New project</button>
          </div>
          <div class="py-10 text-center space-y-2"><i data-lucide="folder" class="w-10 h-10 mx-auto text-muted"></i><p class="font-bold">No projects yet</p></div>
        </div>
      </div>`;
  }

  const files = ensureProjectFiles(proj);
  if (!state.edActiveFile || !files.some((f) => f.name === state.edActiveFile)) state.edActiveFile = files[0].name;
  const activeFile = files.find((f) => f.name === state.edActiveFile) || files[0];

  function flushWebEditorBuffer() {
    if (window.__wevloCM && window.__wevloCMHostId === "proCmHost" && window.__wevloCMPath === activeFile.name) {
      activeFile.content = window.__wevloCM.getValue();
    }
    syncProjectPreviewData(proj);
    saveProjects();
  }

  window.cmToolbarAct = (act) => runEditorToolbarAction(act, showToast);
  window.saveWebEditorNow = () => { flushWebEditorBuffer(); showToast("Saved!", "success"); };
  window.previewWebEditorNow = () => { flushWebEditorBuffer(); state.edQuickPreview = true; render(); };
  window.buildWebEditorNow = () => { flushWebEditorBuffer(); navigate("#/build"); };
  window.toggleEdDrawer = (open) => { flushWebEditorBuffer(); state.edDrawerOpen = open; render(); };
  window.selectEdFile = (name) => { flushWebEditorBuffer(); state.edActiveFile = name; state.edDrawerOpen = false; render(); };
  window.createEdNewFile = () => {
    const name = prompt("New file name (e.g. about.html):");
    if (!name || !name.trim()) return;
    flushWebEditorBuffer();
    files.push({ name: name.trim(), lang: name.trim().split(".").pop().toUpperCase(), content: "" });
    state.edActiveFile = name.trim();
    state.edDrawerOpen = false;
    saveProjects();
    render();
  };
  window.importEdFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const existing = files.find((x) => x.name === f.name);
      if (existing) existing.content = r.result;
      else files.push({ name: f.name, lang: f.name.split(".").pop().toUpperCase(), content: r.result });
      state.edActiveFile = f.name;
      state.edDrawerOpen = false;
      syncProjectPreviewData(proj);
      saveProjects();
      render();
      showToast(`Imported ${f.name}!`, "success");
    };
    r.readAsText(f);
    e.target.value = "";
  };
  window.exportEdProject = () => {
    flushWebEditorBuffer();
    const full = `<!DOCTYPE html><html><head><style>${proj.css}</style></head><body>${proj.html}<script>${proj.js}<\/script></body></html>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([full], { type: "text/html" }));
    a.download = `${proj.name.replace(/\s+/g, "-").toLowerCase()}.html`;
    a.click();
  };
  window.deleteEdFile = (name) => {
    if (files.length <= 1) return showToast("At least 1 file is required!", "error");
    proj.files = files.filter((f) => f.name !== name);
    state.edActiveFile = proj.files[0].name;
    syncProjectPreviewData(proj);
    saveProjects();
    render();
  };
  window.insertWebSymbol = (sym) => {
    const cm = window.__wevloCM;
    if (!cm) return;
    cm.replaceSelection(sym === "TAB" ? "  " : sym);
    cm.focus();
  };

  syncProjectPreviewData(proj);
  const quickPreviewDoc = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${proj.css}</style></head><body>${proj.html}<script>${proj.js}<\/script></body></html>`;

  requestAnimationFrame(() => {
    if (!state.edQuickPreview && !state.edDrawerOpen) {
      mountCodeMirror({
        hostId: "proCmHost",
        value: activeFile.content || "",
        filePath: activeFile.name,
        onChange: (val) => {
          activeFile.content = val;
          syncProjectPreviewData(proj);
          saveProjects();
        },
        onCursor: (ln, col) => {
          const el = document.getElementById("webCursorPos");
          if (el) el.textContent = `${activeFile.lang}  Ln ${ln}, Col ${col}`;
        }
      });
    }
  });

  return `
    <div class="h-[100dvh] w-full flex flex-col bg-[#121024] text-slate-100 relative overflow-hidden">
      <!-- Sleek Pro Dark IDE Header -->
      <div class="bg-[#17142e] px-3 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <button onclick="navigate('#/projects')" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
          <button onclick="toggleEdDrawer(true)" class="p-2 rounded-xl bg-[#27234a] active:scale-95 transition"><i data-lucide="menu" class="w-4 h-4 text-purple-200"></i></button>
          <span class="font-extrabold text-sm sm:text-base truncate pl-1">${escapeAttr(proj.name)}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="saveWebEditorNow()" title="Save" class="p-2.5 rounded-xl bg-[#27234a] text-emerald-300 active:scale-95 transition"><i data-lucide="save" class="w-4 h-4"></i></button>
          <button onclick="previewWebEditorNow()" title="Run Preview" class="btn-purple px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"><i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i><span>Run</span></button>
          <button onclick="buildWebEditorNow()" title="Build APK" class="p-2.5 rounded-xl bg-[#27234a] text-purple-300 active:scale-95 transition"><i data-lucide="rocket" class="w-4 h-4"></i></button>
        </div>
      </div>

      <!-- File Tabs + Quick Clipboard Actions -->
      <div class="bg-[#1b1836] px-2 pt-1.5 flex items-center justify-between gap-2 border-b border-[#2b264e] shrink-0">
        <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">
          ${files.map((f) => `<button data-fname="${escapeAttr(f.name)}" onclick="selectEdFile(this.dataset.fname)" class="px-3.5 py-2 rounded-t-xl text-xs font-bold shrink-0 transition ${f.name === activeFile.name ? "bg-[#282a36] text-white border-t-2 border-violet-500" : "text-slate-400 hover:text-slate-200"}">${escapeAttr(f.name)}</button>`).join("")}
        </div>
        <div class="flex items-center gap-1 pb-1 shrink-0">
          <button onclick="cmToolbarAct('all')" class="px-2.5 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200 active:scale-95">All</button>
          <button onclick="cmToolbarAct('clear')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-[10px] font-bold text-rose-300 active:scale-95">Clear</button>
          <button onclick="cmToolbarAct('paste')" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-[10px] font-bold text-emerald-300 active:scale-95">Paste</button>
          <button onclick="cmToolbarAct('copy')" class="px-2.5 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200 active:scale-95">Copy</button>
        </div>
      </div>

      <!-- CodeMirror Host -->
      <div id="proCmHost" class="flex-1 min-h-0 overflow-hidden bg-[#282a36]"></div>

      <!-- Thumb-Friendly Mobile Symbol Bar -->
      <div class="bg-[#1b1836] px-2 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-[#2b264e] shrink-0">
        <button onclick="cmToolbarAct('undo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0 active:scale-95">↶</button>
        <button onclick="cmToolbarAct('redo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0 active:scale-95">↷</button>
        ${[["Tab", "TAB"], ["{ }", "{}"], ["( )", "()"], ["[ ]", "[]"], ['" "', '""'], ["< >", "<>"], [";", ";"], ["=", "="]].map(([lbl, val]) => `<button onclick='insertWebSymbol(${JSON.stringify(val)})' class="px-3.5 h-10 rounded-xl bg-[#27234a] text-white font-mono text-xs font-bold shrink-0 active:scale-95">${lbl}</button>`).join("")}
      </div>

      <!-- Status Strip -->
      <div class="bg-[#0e0c1a] px-3.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex justify-between text-[11px] text-slate-400 shrink-0">
        <span id="webCursorPos">${activeFile.lang}  Ln 1, Col 1</span>
        <span class="text-emerald-400 font-semibold">● Auto-Saved</span>
      </div>

      <!-- File Drawer -->
      ${state.edDrawerOpen ? `
        <div class="absolute inset-0 z-40 flex">
          <div class="w-72 bg-[#17142e] text-slate-100 h-full flex flex-col justify-between p-4 shadow-2xl border-r border-[#2b264e]">
            <div class="space-y-4 overflow-y-auto">
              <div class="flex items-center justify-between">
                <span class="font-extrabold text-sm truncate">${escapeAttr(proj.name)}</span>
                <button onclick="toggleEdDrawer(false)" class="p-2 rounded-xl bg-[#27234a]"><i data-lucide="x" class="w-4 h-4"></i></button>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
                <button onclick="createEdNewFile()" class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61]">+ File</button>
                <label class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61] cursor-pointer">Import<input type="file" class="hidden" onchange="importEdFile(event)" /></label>
                <button onclick="exportEdProject()" class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61]">Export</button>
              </div>
              <div class="space-y-1.5">
                ${files.map((f) => `
                  <div class="flex items-center justify-between px-3 py-2.5 rounded-xl ${f.name === activeFile.name ? "bg-violet-600/30 text-white font-bold border border-violet-500/40" : "hover:bg-white/5"}">
                    <button data-fname="${escapeAttr(f.name)}" onclick="selectEdFile(this.dataset.fname)" class="text-xs flex-1 text-left truncate">${escapeAttr(f.name)}</button>
                    <button data-fname="${escapeAttr(f.name)}" onclick="deleteEdFile(this.dataset.fname)" class="text-rose-400 px-2 text-sm">×</button>
                  </div>`).join("")}
              </div>
            </div>
          </div>
          <div onclick="toggleEdDrawer(false)" class="flex-1 bg-black/55 backdrop-blur-xs"></div>
        </div>` : ""}

      <!-- Quick Live Preview -->
      ${state.edQuickPreview ? `
        <div class="fixed inset-0 z-50 bg-white text-slate-900 flex flex-col">
          <div class="h-14 px-4 bg-[#17142e] text-white border-b border-[#2b264e] flex items-center justify-between">
            <button onclick="state.edQuickPreview=false; render()" class="font-bold text-xs px-3 py-2 rounded-xl bg-[#27234a]">← Editor</button>
            <span class="font-extrabold text-xs text-purple-200 truncate px-2">${escapeAttr(proj.name)}</span>
            <button onclick="buildWebEditorNow()" class="btn-purple px-3 py-1.5 rounded-xl text-xs font-bold">APK →</button>
          </div>
          <iframe class="flex-1 w-full bg-white" srcdoc="${escapeAttr(quickPreviewDoc)}"></iframe>
        </div>` : ""}
    </div>`;
}

// ======================================================
// 2. Multi-Language GitHub Build + Full AIDE IDE Tree Helpers
// ======================================================
function buildNestedTree(blobs) {
  const root = { folders: {}, files: [] };
  for (const item of blobs) {
    const parts = item.path.split("/");
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const f = parts[i];
      if (!cur.folders[f]) cur.folders[f] = { folders: {}, files: [] };
      cur = cur.folders[f];
    }
    cur.files.push({ name: parts[parts.length - 1], path: item.path, sha: item.sha });
  }
  return root;
}

function renderFolderTreeHtml(node, prefix, expandedMap, activePath, dirtyMap = {}, repoFull = "") {
  let html = "";
  for (const fname of Object.keys(node.folders).sort()) {
    const fullFolder = prefix ? `${prefix}/${fname}` : fname;
    const isOpen = !!expandedMap[fullFolder];
    const folderColor = fname === "res" || fname === "assets" ? "text-amber-400" : fname === "keystore" ? "text-emerald-400" : "text-sky-400";
    html += `
      <div>
        <div class="flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-white/5 active:bg-white/10 transition">
          <button data-folder="${escapeAttr(fullFolder)}" onclick="toggleGhFolder(this.dataset.folder)" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
            <span class="text-slate-400 text-[10px] w-3">${isOpen ? "▾" : "▸"}</span>
            <i data-lucide="folder" class="w-4 h-4 ${folderColor} shrink-0"></i>
            <span class="text-sm font-semibold text-slate-100 truncate">${escapeAttr(fname)}</span>
          </button>
          <button data-path="${escapeAttr(fullFolder)}" onclick="openGhItemMenu('folder', this.dataset.path)" class="text-slate-400 hover:text-white p-1.5"><i data-lucide="more-vertical" class="w-4 h-4"></i></button>
        </div>
        ${isOpen ? `<div class="pl-3.5 border-l border-[#2c2750] ml-3.5">${renderFolderTreeHtml(node.folders[fname], fullFolder, expandedMap, activePath, dirtyMap, repoFull)}</div>` : ""}
      </div>`;
  }
  for (const file of node.files.sort((a, b) => a.name.localeCompare(b.name))) {
    const active = file.path === activePath;
    const isDirty = !!dirtyMap[`${repoFull}::${file.path}`];
    html += `
      <div class="flex items-center justify-between py-2 px-2.5 rounded-xl ${active ? "bg-violet-600/35 text-white font-bold shadow-sm border border-violet-500/40" : "hover:bg-white/5 text-slate-200"}">
        <button data-path="${escapeAttr(file.path)}" onclick="openGhIdeFile(this.dataset.path)" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
          ${getFileBadge(file.name)}
          <span class="text-sm truncate">${escapeAttr(file.name)}</span>
          ${isDirty ? `<span class="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Unsaved changes"></span>` : ""}
        </button>
        <button data-path="${escapeAttr(file.path)}" onclick="openGhItemMenu('file', this.dataset.path)" class="text-slate-400 hover:text-white p-1.5"><i data-lucide="more-vertical" class="w-4 h-4"></i></button>
      </div>`;
  }
  return html;
}
// === END: ide-editors.js — PART 1 OF 3 ===
// === START: ide-editors.js — PART 1 OF 3 (Premium Mobile UI) ===

import {
  APP_FRAMEWORKS,
  FRAMEWORK_STARTERS,
  buildFrameworkStarter,
  detectFramework,
  ANDROID_LIBRARIES,
  DEFAULT_ANDROID_TEMPLATES,
  analyzeProjectIssues,
  extractCompilerErrors,
  createActivityTemplates,
  runTerminalCommand,
  generateWorkflowYaml,
  sanitizePackageName,
  sanitizeVersionName,
  sanitizeVersionCode,
  extractAppConfigFromFiles,
  applyAppConfigToFiles
} from "./gradle-analyzer.js";
import {
  mountCodeMirror,
  runEditorToolbarAction,
  showAndroidHints,
  renderVisualXmlDesigner,
  encryptGithubSecret
} from "./aide-features.js";

// ======================================================
// Shared Helpers
// ======================================================
async function ensureJSZip() {
  if (window.JSZip) return window.JSZip;
  await new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
  return window.JSZip;
}

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function ensureProjectFiles(proj) {
  if (!proj.files || !Array.isArray(proj.files) || proj.files.length === 0) {
    proj.files = [
      {
        name: "index.html",
        lang: "HTML",
        content:
          proj.html ||
          `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${proj.name}</title>\n</head>\n<body>\n  <h1>${proj.name}</h1>\n  <p>Built with Wevlo Studio</p>\n</body>\n</html>`
      },
      { name: "styles.css", lang: "CSS", content: proj.css || `body { font-family: sans-serif; padding: 20px; }` },
      { name: "script.js", lang: "JS", content: proj.js || `console.log("Ready!");` }
    ];
  }
  return proj.files;
}

function syncProjectPreviewData(proj) {
  const files = ensureProjectFiles(proj);
  const htmlF = files.find((f) => f.name.endsWith(".html"));
  const cssF = files.find((f) => f.name.endsWith(".css"));
  const jsF = files.find((f) => f.name.endsWith(".js"));
  if (htmlF) proj.html = htmlF.content;
  if (cssF) proj.css = cssF.content;
  if (jsF) proj.js = jsF.content;
}

function isImageFile(path = "") {
  return /\.(png|jpe?g|webp|gif)$/i.test(path);
}

function getFileBadge(path) {
  if (path.endsWith(".java")) return `<span class="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">J</span>`;
  if (path.endsWith(".kt") || path.endsWith(".kts")) return `<span class="w-6 h-6 rounded-lg bg-purple-500/20 text-purple-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">K</span>`;
  if (path.endsWith(".dart")) return `<span class="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">D</span>`;
  if (path.endsWith(".py")) return `<span class="w-6 h-6 rounded-lg bg-yellow-500/20 text-yellow-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">Py</span>`;
  if (path.endsWith(".gradle")) return `<span class="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">G</span>`;
  if (path.endsWith(".xml") || path.endsWith(".html")) return `<span class="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">&lt;&gt;</span>`;
  if (path.endsWith(".css")) return `<span class="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">#</span>`;
  if (path.endsWith(".js")) return `<span class="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">JS</span>`;
  if (path.endsWith(".yaml") || path.endsWith(".yml")) return `<span class="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">Y</span>`;
  if (path.endsWith(".json")) return `<span class="w-6 h-6 rounded-lg bg-indigo-500/20 text-indigo-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">{}</span>`;
  if (path.endsWith(".md")) return `<span class="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">MD</span>`;
  if (isImageFile(path) || path.endsWith(".svg")) return `<span class="w-6 h-6 rounded-lg bg-rose-500/20 text-rose-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">IMG</span>`;
  if (path.endsWith(".properties") || path.endsWith(".spec")) return `<span class="w-6 h-6 rounded-lg bg-slate-500/25 text-slate-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">P</span>`;
  if (path.endsWith(".jks") || path.endsWith(".keystore")) return `<span class="w-6 h-6 rounded-lg bg-emerald-500/25 text-emerald-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">KEY</span>`;
  return `<span class="w-6 h-6 rounded-lg bg-slate-500/20 text-slate-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">•</span>`;
}

function toBase64Utf8(str) {
  let bin = "";
  new TextEncoder().encode(str || "").forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const clean = (b64 || "").replace(/\s/g, "");
  if (!clean) return "";
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function sanitizeRepoName(raw) {
  return (
    (raw || "wevlo-app")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .replace(/^-+|-+$/g, "") || "wevlo-app"
  );
}

// ======================================================
// 1. Full-Screen Pro Mobile Web Code Editor
// ======================================================
export function renderProCodeEditor(ctx) {
  const { state, saveProjects, navigate, showToast, render } = ctx;
  const proj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];

  if (!proj) {
    return `
      <div class="max-w-5xl mx-auto px-4 py-6">
        <div class="wevlo-card p-6">
          <div class="flex items-center justify-between mb-8">
            <div class="flex items-center gap-2.5"><i data-lucide="folder" class="w-5 h-5 text-violet-600"></i><h2 class="font-extrabold text-base">Choose a project</h2></div>
            <button onclick="openNewProjectModal()" class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold">+ New project</button>
          </div>
          <div class="py-10 text-center space-y-2"><i data-lucide="folder" class="w-10 h-10 mx-auto text-muted"></i><p class="font-bold">No projects yet</p></div>
        </div>
      </div>`;
  }

  const files = ensureProjectFiles(proj);
  if (!state.edActiveFile || !files.some((f) => f.name === state.edActiveFile)) state.edActiveFile = files[0].name;
  const activeFile = files.find((f) => f.name === state.edActiveFile) || files[0];

  function flushWebEditorBuffer() {
    if (window.__wevloCM && window.__wevloCMHostId === "proCmHost" && window.__wevloCMPath === activeFile.name) {
      activeFile.content = window.__wevloCM.getValue();
    }
    syncProjectPreviewData(proj);
    saveProjects();
  }

  window.cmToolbarAct = (act) => runEditorToolbarAction(act, showToast);
  window.saveWebEditorNow = () => { flushWebEditorBuffer(); showToast("Saved!", "success"); };
  window.previewWebEditorNow = () => { flushWebEditorBuffer(); state.edQuickPreview = true; render(); };
  window.buildWebEditorNow = () => { flushWebEditorBuffer(); navigate("#/build"); };
  window.toggleEdDrawer = (open) => { flushWebEditorBuffer(); state.edDrawerOpen = open; render(); };
  window.selectEdFile = (name) => { flushWebEditorBuffer(); state.edActiveFile = name; state.edDrawerOpen = false; render(); };
  window.createEdNewFile = () => {
    const name = prompt("New file name (e.g. about.html):");
    if (!name || !name.trim()) return;
    flushWebEditorBuffer();
    files.push({ name: name.trim(), lang: name.trim().split(".").pop().toUpperCase(), content: "" });
    state.edActiveFile = name.trim();
    state.edDrawerOpen = false;
    saveProjects();
    render();
  };
  window.importEdFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const existing = files.find((x) => x.name === f.name);
      if (existing) existing.content = r.result;
      else files.push({ name: f.name, lang: f.name.split(".").pop().toUpperCase(), content: r.result });
      state.edActiveFile = f.name;
      state.edDrawerOpen = false;
      syncProjectPreviewData(proj);
      saveProjects();
      render();
      showToast(`Imported ${f.name}!`, "success");
    };
    r.readAsText(f);
    e.target.value = "";
  };
  window.exportEdProject = () => {
    flushWebEditorBuffer();
    const full = `<!DOCTYPE html><html><head><style>${proj.css}</style></head><body>${proj.html}<script>${proj.js}<\/script></body></html>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([full], { type: "text/html" }));
    a.download = `${proj.name.replace(/\s+/g, "-").toLowerCase()}.html`;
    a.click();
  };
  window.deleteEdFile = (name) => {
    if (files.length <= 1) return showToast("At least 1 file is required!", "error");
    proj.files = files.filter((f) => f.name !== name);
    state.edActiveFile = proj.files[0].name;
    syncProjectPreviewData(proj);
    saveProjects();
    render();
  };
  window.insertWebSymbol = (sym) => {
    const cm = window.__wevloCM;
    if (!cm) return;
    cm.replaceSelection(sym === "TAB" ? "  " : sym);
    cm.focus();
  };

  syncProjectPreviewData(proj);
  const quickPreviewDoc = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${proj.css}</style></head><body>${proj.html}<script>${proj.js}<\/script></body></html>`;

  requestAnimationFrame(() => {
    if (!state.edQuickPreview && !state.edDrawerOpen) {
      mountCodeMirror({
        hostId: "proCmHost",
        value: activeFile.content || "",
        filePath: activeFile.name,
        onChange: (val) => {
          activeFile.content = val;
          syncProjectPreviewData(proj);
          saveProjects();
        },
        onCursor: (ln, col) => {
          const el = document.getElementById("webCursorPos");
          if (el) el.textContent = `${activeFile.lang}  Ln ${ln}, Col ${col}`;
        }
      });
    }
  });

  return `
    <div class="h-[100dvh] w-full flex flex-col bg-[#121024] text-slate-100 relative overflow-hidden">
      <!-- Sleek Pro Dark IDE Header -->
      <div class="bg-[#17142e] px-3 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <button onclick="navigate('#/projects')" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
          <button onclick="toggleEdDrawer(true)" class="p-2 rounded-xl bg-[#27234a] active:scale-95 transition"><i data-lucide="menu" class="w-4 h-4 text-purple-200"></i></button>
          <span class="font-extrabold text-sm sm:text-base truncate pl-1">${escapeAttr(proj.name)}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="saveWebEditorNow()" title="Save" class="p-2.5 rounded-xl bg-[#27234a] text-emerald-300 active:scale-95 transition"><i data-lucide="save" class="w-4 h-4"></i></button>
          <button onclick="previewWebEditorNow()" title="Run Preview" class="btn-purple px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"><i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i><span>Run</span></button>
          <button onclick="buildWebEditorNow()" title="Build APK" class="p-2.5 rounded-xl bg-[#27234a] text-purple-300 active:scale-95 transition"><i data-lucide="rocket" class="w-4 h-4"></i></button>
        </div>
      </div>

      <!-- File Tabs + Quick Clipboard Actions -->
      <div class="bg-[#1b1836] px-2 pt-1.5 flex items-center justify-between gap-2 border-b border-[#2b264e] shrink-0">
        <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">
          ${files.map((f) => `<button data-fname="${escapeAttr(f.name)}" onclick="selectEdFile(this.dataset.fname)" class="px-3.5 py-2 rounded-t-xl text-xs font-bold shrink-0 transition ${f.name === activeFile.name ? "bg-[#282a36] text-white border-t-2 border-violet-500" : "text-slate-400 hover:text-slate-200"}">${escapeAttr(f.name)}</button>`).join("")}
        </div>
        <div class="flex items-center gap-1 pb-1 shrink-0">
          <button onclick="cmToolbarAct('all')" class="px-2.5 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200 active:scale-95">All</button>
          <button onclick="cmToolbarAct('clear')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-[10px] font-bold text-rose-300 active:scale-95">Clear</button>
          <button onclick="cmToolbarAct('paste')" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-[10px] font-bold text-emerald-300 active:scale-95">Paste</button>
          <button onclick="cmToolbarAct('copy')" class="px-2.5 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200 active:scale-95">Copy</button>
        </div>
      </div>

      <!-- CodeMirror Host -->
      <div id="proCmHost" class="flex-1 min-h-0 overflow-hidden bg-[#282a36]"></div>

      <!-- Thumb-Friendly Mobile Symbol Bar -->
      <div class="bg-[#1b1836] px-2 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-[#2b264e] shrink-0">
        <button onclick="cmToolbarAct('undo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0 active:scale-95">↶</button>
        <button onclick="cmToolbarAct('redo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0 active:scale-95">↷</button>
        ${[["Tab", "TAB"], ["{ }", "{}"], ["( )", "()"], ["[ ]", "[]"], ['" "', '""'], ["< >", "<>"], [";", ";"], ["=", "="]].map(([lbl, val]) => `<button onclick='insertWebSymbol(${JSON.stringify(val)})' class="px-3.5 h-10 rounded-xl bg-[#27234a] text-white font-mono text-xs font-bold shrink-0 active:scale-95">${lbl}</button>`).join("")}
      </div>

      <!-- Status Strip -->
      <div class="bg-[#0e0c1a] px-3.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex justify-between text-[11px] text-slate-400 shrink-0">
        <span id="webCursorPos">${activeFile.lang}  Ln 1, Col 1</span>
        <span class="text-emerald-400 font-semibold">● Auto-Saved</span>
      </div>

      <!-- File Drawer -->
      ${state.edDrawerOpen ? `
        <div class="absolute inset-0 z-40 flex">
          <div class="w-72 bg-[#17142e] text-slate-100 h-full flex flex-col justify-between p-4 shadow-2xl border-r border-[#2b264e]">
            <div class="space-y-4 overflow-y-auto">
              <div class="flex items-center justify-between">
                <span class="font-extrabold text-sm truncate">${escapeAttr(proj.name)}</span>
                <button onclick="toggleEdDrawer(false)" class="p-2 rounded-xl bg-[#27234a]"><i data-lucide="x" class="w-4 h-4"></i></button>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
                <button onclick="createEdNewFile()" class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61]">+ File</button>
                <label class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61] cursor-pointer">Import<input type="file" class="hidden" onchange="importEdFile(event)" /></label>
                <button onclick="exportEdProject()" class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61]">Export</button>
              </div>
              <div class="space-y-1.5">
                ${files.map((f) => `
                  <div class="flex items-center justify-between px-3 py-2.5 rounded-xl ${f.name === activeFile.name ? "bg-violet-600/30 text-white font-bold border border-violet-500/40" : "hover:bg-white/5"}">
                    <button data-fname="${escapeAttr(f.name)}" onclick="selectEdFile(this.dataset.fname)" class="text-xs flex-1 text-left truncate">${escapeAttr(f.name)}</button>
                    <button data-fname="${escapeAttr(f.name)}" onclick="deleteEdFile(this.dataset.fname)" class="text-rose-400 px-2 text-sm">×</button>
                  </div>`).join("")}
              </div>
            </div>
          </div>
          <div onclick="toggleEdDrawer(false)" class="flex-1 bg-black/55 backdrop-blur-xs"></div>
        </div>` : ""}

      <!-- Quick Live Preview -->
      ${state.edQuickPreview ? `
        <div class="fixed inset-0 z-50 bg-white text-slate-900 flex flex-col">
          <div class="h-14 px-4 bg-[#17142e] text-white border-b border-[#2b264e] flex items-center justify-between">
            <button onclick="state.edQuickPreview=false; render()" class="font-bold text-xs px-3 py-2 rounded-xl bg-[#27234a]">← Editor</button>
            <span class="font-extrabold text-xs text-purple-200 truncate px-2">${escapeAttr(proj.name)}</span>
            <button onclick="buildWebEditorNow()" class="btn-purple px-3 py-1.5 rounded-xl text-xs font-bold">APK →</button>
          </div>
          <iframe class="flex-1 w-full bg-white" srcdoc="${escapeAttr(quickPreviewDoc)}"></iframe>
        </div>` : ""}
    </div>`;
}

// ======================================================
// 2. Multi-Language GitHub Build + Full AIDE IDE Tree Helpers
// ======================================================
function buildNestedTree(blobs) {
  const root = { folders: {}, files: [] };
  for (const item of blobs) {
    const parts = item.path.split("/");
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const f = parts[i];
      if (!cur.folders[f]) cur.folders[f] = { folders: {}, files: [] };
      cur = cur.folders[f];
    }
    cur.files.push({ name: parts[parts.length - 1], path: item.path, sha: item.sha });
  }
  return root;
}

function renderFolderTreeHtml(node, prefix, expandedMap, activePath, dirtyMap = {}, repoFull = "") {
  let html = "";
  for (const fname of Object.keys(node.folders).sort()) {
    const fullFolder = prefix ? `${prefix}/${fname}` : fname;
    const isOpen = !!expandedMap[fullFolder];
    const folderColor = fname === "res" || fname === "assets" ? "text-amber-400" : fname === "keystore" ? "text-emerald-400" : "text-sky-400";
    html += `
      <div>
        <div class="flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-white/5 active:bg-white/10 transition">
          <button data-folder="${escapeAttr(fullFolder)}" onclick="toggleGhFolder(this.dataset.folder)" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
            <span class="text-slate-400 text-[10px] w-3">${isOpen ? "▾" : "▸"}</span>
            <i data-lucide="folder" class="w-4 h-4 ${folderColor} shrink-0"></i>
            <span class="text-sm font-semibold text-slate-100 truncate">${escapeAttr(fname)}</span>
          </button>
          <button data-path="${escapeAttr(fullFolder)}" onclick="openGhItemMenu('folder', this.dataset.path)" class="text-slate-400 hover:text-white p-1.5"><i data-lucide="more-vertical" class="w-4 h-4"></i></button>
        </div>
        ${isOpen ? `<div class="pl-3.5 border-l border-[#2c2750] ml-3.5">${renderFolderTreeHtml(node.folders[fname], fullFolder, expandedMap, activePath, dirtyMap, repoFull)}</div>` : ""}
      </div>`;
  }
  for (const file of node.files.sort((a, b) => a.name.localeCompare(b.name))) {
    const active = file.path === activePath;
    const isDirty = !!dirtyMap[`${repoFull}::${file.path}`];
    html += `
      <div class="flex items-center justify-between py-2 px-2.5 rounded-xl ${active ? "bg-violet-600/35 text-white font-bold shadow-sm border border-violet-500/40" : "hover:bg-white/5 text-slate-200"}">
        <button data-path="${escapeAttr(file.path)}" onclick="openGhIdeFile(this.dataset.path)" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
          ${getFileBadge(file.name)}
          <span class="text-sm truncate">${escapeAttr(file.name)}</span>
          ${isDirty ? `<span class="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Unsaved changes"></span>` : ""}
        </button>
        <button data-path="${escapeAttr(file.path)}" onclick="openGhItemMenu('file', this.dataset.path)" class="text-slate-400 hover:text-white p-1.5"><i data-lucide="more-vertical" class="w-4 h-4"></i></button>
      </div>`;
  }
  return html;
}
// === END: ide-editors.js — PART 1 OF 3 ===
// === START: ide-editors.js — PART 3 OF 3 (paste directly below PART 2) ===

  // Helper: Smart Import Strategy Bottom-Sheet Modal
  function renderSmartImportModalHtml() {
    if (!state.ghImportModalOpen || !state.ghPendingImport || !state.ghImportCfg) return "";
    const ic = state.ghImportCfg;
    const pending = state.ghPendingImport;
    const allRepos = state.githubRepos || [];
    return `
      <div onclick="if(event.target===this){state.ghImportModalOpen=false; state.ghPendingImport=null; render()}" class="fixed inset-0 z-[68] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
        <div class="surface-card w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[30px] sm:rounded-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-slide-up text-xs">
          <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
          <div class="flex justify-between items-center">
            <h3 class="text-base font-extrabold flex items-center gap-2"><i data-lucide="archive" class="w-5 h-5 text-violet-600"></i> Smart ZIP / Files Deploy</h3>
            <button onclick="state.ghImportModalOpen=false; state.ghPendingImport=null; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button>
          </div>
          <p class="text-[11px] text-muted">মোট <b>${pending.entries.length}</b>টি ফাইল পাওয়া গেছে। কোথায় এবং কীভাবে আপলোড করবেন তা বেছে নিন:</p>

          <!-- Target Repository Choice -->
          <div class="space-y-2.5">
            <label class="font-bold text-muted">১. কোন Repository-তে আপলোড করবেন?</label>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" ${allRepos.length ? "" : "disabled"} onclick="state.ghImportCfg.targetMode='existing'; render()" class="py-3 px-2 rounded-2xl border font-bold transition ${ic.targetMode === "existing" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft text-muted"}">● Existing Repo</button>
              <button type="button" onclick="state.ghImportCfg.targetMode='new'; render()" class="py-3 px-2 rounded-2xl border font-bold transition ${ic.targetMode === "new" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft text-muted"}">+ New Repo</button>
            </div>
            ${
              ic.targetMode === "existing"
                ? `<select onchange="state.ghImportCfg.targetRepo=this.value" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 bg-transparent font-bold">${allRepos.map((r) => `<option value="${escapeAttr(r.full_name)}" ${ic.targetRepo === r.full_name ? "selected" : ""}>${escapeAttr(r.full_name)} (${escapeAttr(r.default_branch || "main")})</option>`).join("")}</select>`
                : `<div class="space-y-2.5">
                    <input value="${escapeAttr(ic.newRepoName)}" oninput="state.ghImportCfg.newRepoName=this.value" placeholder="New repository name" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 bg-transparent font-bold" />
                    <div class="grid grid-cols-2 gap-2">
                      <button type="button" onclick="state.ghImportCfg.newRepoPriv='private'; render()" class="py-2.5 rounded-2xl border font-bold ${ic.newRepoPriv === "private" ? "border-violet-600 bg-violet-500/12" : "border-soft"}">🔒 Private</button>
                      <button type="button" onclick="state.ghImportCfg.newRepoPriv='public'; render()" class="py-2.5 rounded-2xl border font-bold ${ic.newRepoPriv === "public" ? "border-violet-600 bg-violet-500/12" : "border-soft"}">🌐 Public</button>
                    </div>
                  </div>`
            }
          </div>

          <!-- Keep Old Files vs Delete Old Files -->
          ${ic.targetMode === "existing" ? `
          <div class="space-y-2">
            <label class="font-bold text-muted">২. GitHub-এ থাকা আগের ফাইলগুলো কি রাখবেন?</label>
            <button type="button" onclick="state.ghImportCfg.fileStrategy='clean'; render()" class="w-full text-left p-3.5 rounded-2xl border transition ${ic.fileStrategy === "clean" ? "border-rose-500 bg-rose-500/10" : "border-soft"}">
              <div class="flex items-center justify-between gap-2"><b class="text-rose-600">🧹 না, আগের ফাইল Delete করে নতুন ZIP দাও</b><span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 shrink-0">Clean</span></div>
              <p class="text-[11px] text-muted mt-1">পুরোনো সব কোড GitHub থেকে ডিলিট হয়ে নতুন জিপের কোড ফ্রেশভাবে পুশ হবে।</p>
            </button>
            <button type="button" onclick="state.ghImportCfg.fileStrategy='keep'; render()" class="w-full text-left p-3.5 rounded-2xl border transition ${ic.fileStrategy === "keep" ? "border-violet-600 bg-violet-500/10" : "border-soft"}">
              <div class="flex items-center justify-between gap-2"><b class="text-violet-700">⚡ হ্যাঁ, আগের ফাইল রেখে শুধু Update করো</b><span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 shrink-0">Merge</span></div>
              <p class="text-[11px] text-muted mt-1">আগের সব ফাইল থাকবে, শুধু নতুন ZIP-এর ফাইলগুলো যুক্ত বা আপডেট হবে।</p>
            </button>
          </div>` : ""}

          <!-- Safety Options -->
          <div class="space-y-2.5 pt-2 border-t border-soft">
            ${ic.targetMode === "existing" && ic.fileStrategy === "clean" ? `
            <label class="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" ${ic.preserveKeys ? "checked" : ""} onchange="state.ghImportCfg.preserveKeys=this.checked" class="mt-0.5 accent-emerald-600 w-4 h-4 shrink-0" />
              <span><b>Keystore ও Workflow সংরক্ষণ করুন</b> — আগের অ্যাপ ডিলিট না করে আপডেটের জন্য <code>keystore/</code> ও <code>.github/</code> সুরক্ষিত থাকবে।</span>
            </label>` : ""}
            <label class="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" ${ic.bumpVersion ? "checked" : ""} onchange="state.ghImportCfg.bumpVersion=this.checked" class="mt-0.5 accent-violet-600 w-4 h-4 shrink-0" />
              <span><b>Auto-Increment Version (+1)</b> — স্বয়ংক্রিয়ভাবে <code>versionCode</code> ১ বাড়বে।</span>
            </label>
            ${pending.wrapperPrefix ? `
            <label class="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" ${ic.stripWrapper ? "checked" : ""} onchange="state.ghImportCfg.stripWrapper=this.checked" class="mt-0.5 accent-violet-600 w-4 h-4 shrink-0" />
              <span>বাইরের ফোল্ডার (<code>${escapeAttr(pending.wrapperPrefix)}</code>) বাদ দিয়ে মূল ফাইল পুশ করুন।</span>
            </label>` : ""}
          </div>

          <div class="grid grid-cols-2 sm:flex gap-2.5 sm:justify-end pt-2">
            <button onclick="state.ghImportModalOpen=false; state.ghPendingImport=null; render()" class="py-3 px-4 rounded-2xl border border-soft font-bold">Cancel</button>
            <button onclick="confirmSmartImportDeploy()" class="btn-purple py-3 px-5 rounded-2xl font-bold">🚀 Deploy</button>
          </div>
        </div>
      </div>`;
  }

  // ======================================================
  // STEP 3: Full-Screen Pro Mobile Multi-Language AIDE IDE
  // ======================================================
  if (state.ghIdeOpen && state.selectedGhRepo) {
    const files = state.ghTreeFiles || [];
    const activeFw = state.ghManualFw || detectFramework(files);
    const fwInfo = APP_FRAMEWORKS.find((f) => f.id === activeFw) || APP_FRAMEWORKS[0];
    const repoName = state.selectedGhRepo.split("/")[1];
    const activePath = state.ghIdeActivePath || "";
    const fileCode = state.ghIdeContent || "";
    const tab = state.ghMobileTab || "files";
    const treeRoot = buildNestedTree(files);
    const activeIsImg = isImageFile(activePath);
    const dirtyCount = getRepoDirtyPaths(state.selectedGhRepo).length;
    const appCfg = getRepoAppConfig(state.selectedGhRepo);
    const hasSavedRepoKeystore = files.some((f) => f.path === "keystore/wevlo_release.jks");

    const issues = analyzeProjectIssues({
      treeFiles: files,
      activePath: activeIsImg ? "" : activePath,
      activeContent: activeIsImg ? "" : fileCode,
      branch: state.ghBranch || "main",
      compilerErrors: state.activeBuild?.compilerErrors || [],
      framework: activeFw
    });
    const ab = state.activeBuild;
    const isXmlLayout = activePath.endsWith(".xml") && !activePath.endsWith("AndroidManifest.xml");
    const gradleTasks =
      activeFw === "flutter"
        ? [["assembleDebug", "Flutter Debug APK"], ["assembleRelease", "Flutter Release APK"], ["bundleRelease", "Flutter Play Store AAB"]]
        : activeFw === "python"
        ? [["assembleDebug", "Buildozer Python Debug APK"]]
        : [["assembleDebug", "APK • Debug (installable)"], ["assembleRelease", "APK • Release"], ["bundleRelease", "AAB • Release (Play Store)"], ["assembleRelease + bundleRelease", "APK + AAB • Release"]];
    const curTaskDesc = (gradleTasks.find(([t]) => t === state.ghGradleTask) || gradleTasks[0])[1];

    if (tab === "editor" && !activeIsImg && state.ghEditorView !== "visual" && !state.ghIdeFileLoading && !state.ghWizardOpen && !state.ghLibModalOpen && !state.ghImportModalOpen) {
      const errLines = issues.filter((i) => i.file === activePath && i.line).map((i) => i.line);
      requestAnimationFrame(() => {
        mountCodeMirror({
          hostId: "ghCmHost",
          value: fileCode,
          filePath: activePath,
          errorLines: errLines,
          onChange: (val) => {
            state.ghIdeContent = val;
            const k = draftKey(activePath);
            state.ghDrafts[k] = val;
            state.ghDirtyMap[k] = true;
            if (!state.ghIdeDirty) {
              state.ghIdeDirty = true;
              document.getElementById("saveDirtyDot")?.classList.remove("hidden");
              document.getElementById("editorTabDot")?.classList.remove("hidden");
            }
          },
          onCursor: (ln, col) => {
            const el = document.getElementById("ghCursorInfo");
            if (el) el.textContent = `Ln ${ln}, Col ${col}`;
          }
        }).then((cm) => {
          if (cm && state.pendingJumpLine) {
            const target = Math.max(0, state.pendingJumpLine - 1);
            cm.setCursor(target, 0);
            cm.scrollIntoView({ line: target, ch: 0 }, 120);
            state.pendingJumpLine = null;
          }
        });
      });
    }

    return `
      <div class="h-[100dvh] w-full flex flex-col bg-[#110f22] text-slate-100 overflow-hidden relative">
        <!-- Mobile Pro IDE Topbar -->
        <div class="bg-[#17142e] px-2.5 sm:px-4 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0 relative">
          <div class="flex items-center gap-1.5 min-w-0">
            <button onclick="exitGhIdeView()" title="Back to Repo List" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
            <button onclick="state.ghNavMenuOpen=!state.ghNavMenuOpen; render()" class="px-2.5 py-1.5 rounded-xl bg-[#27234a] text-[11px] font-bold text-purple-200 shrink-0 active:scale-95">⇄ Pages</button>
            <div class="min-w-0 pl-1">
              <p class="font-extrabold text-sm truncate max-w-[95px] sm:max-w-[180px]">${escapeAttr(repoName)}</p>
              <p class="text-[10px] text-purple-300 font-bold truncate">${fwInfo.badge} • ${escapeAttr(state.ghBranch || "main")}</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${activeFw === "java" || activeFw === "kotlin" ? `<button onclick="openLibraryManager()" class="px-2.5 py-1.5 rounded-xl bg-[#27234a] text-[11px] font-bold text-emerald-300 active:scale-95">Libs</button><button onclick="state.ghWizardOpen=true; render()" class="px-2.5 py-1.5 rounded-xl bg-[#27234a] text-[11px] font-bold text-purple-300 active:scale-95">+Act</button>` : ""}
            <button onclick="saveGhToolbarBtn()" title="Push Changes to GitHub" class="relative p-2.5 rounded-xl bg-[#27234a]/70 hover:bg-white/10 active:scale-95">
              <i data-lucide="save" class="w-4 h-4 text-slate-200"></i>
              <span id="saveDirtyDot" class="${dirtyCount > 0 || state.ghIdeDirty ? "" : "hidden"} absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">${dirtyCount > 1 ? dirtyCount : ""}</span>
            </button>
            <button onclick="startPersistentIdeBuild()" class="btn-purple p-2.5 rounded-xl active:scale-95"><i data-lucide="play" class="w-4 h-4 fill-current"></i></button>
          </div>

          ${state.ghNavMenuOpen ? `<div class="absolute left-3 top-14 z-50 w-60 bg-[#1e1a3a] border border-[#3a3469] rounded-2xl shadow-2xl p-2 space-y-1 text-xs font-bold animate-slide-up">
            <button onclick="switchPageFromIde('#/')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">🏠 Dashboard</button>
            <button onclick="switchPageFromIde('#/projects')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">📁 My Projects</button>
            <button onclick="switchPageFromIde('#/editor')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">💻 Web Editor</button>
            <button onclick="switchPageFromIde('#/web2app')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">🌐 Website to App</button>
            <button onclick="switchPageFromIde('#/docs')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">📖 Documentation</button>
            <button onclick="state.ghNavMenuOpen=false; exitGhIdeView()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-purple-300">⚙ Change Repository</button>
          </div>` : ""}
        </div>

        ${ab && ab.status === "running" ? `<button onclick="switchGhIdeTab('output'); state.ghOutputSubTab='output'; render()" class="bg-purple-900/55 border-b border-purple-500/40 px-3.5 py-2 flex items-center justify-between text-xs shrink-0"><span class="flex items-center gap-2 font-bold text-purple-200"><span class="spinner"></span> <span id="buildStatusBannerText">Building ${(ab.framework || "").toUpperCase()} (${ab.progress}%)...</span></span><span class="text-purple-300 underline font-bold">Output →</span></button>` : ""}

        <div class="flex-1 min-h-0 overflow-hidden flex flex-col">
          <!-- TAB 1: PROJECT FILES EXPLORER -->
          ${tab === "files" ? `<div class="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="font-extrabold text-base">Explorer</span>
              <div class="flex items-center gap-1.5">
                <label class="px-3 py-2 rounded-xl bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 active:scale-95"><i data-lucide="archive" class="w-3.5 h-3.5"></i> ZIP<input type="file" accept=".zip" class="hidden" onchange="handleImportZip(event)" /></label>
                <label class="px-3 py-2 rounded-xl bg-violet-600/25 border border-violet-500/40 text-violet-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 active:scale-95"><i data-lucide="upload" class="w-3.5 h-3.5"></i> Upload<input type="file" multiple class="hidden" onchange="uploadFilesToCurrentRepo(event, '')" /></label>
                <button onclick="openGhNewFileModal('')" title="New File" class="p-2 rounded-xl bg-[#1e1a3a] hover:bg-white/10"><i data-lucide="file-plus" class="w-4 h-4"></i></button>
                <button onclick="refreshGhTree()" title="Refresh Files" class="p-2 rounded-xl bg-[#1e1a3a] hover:bg-white/10"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>
              </div>
            </div>
            <div class="bg-[#191632] border border-[#2d2854] rounded-2xl p-3.5 flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-9 h-9 rounded-2xl bg-purple-600/30 text-purple-300 flex items-center justify-center shrink-0"><i data-lucide="github" class="w-4 h-4"></i></span>
                <div class="min-w-0">
                  <p class="font-extrabold text-sm truncate">${escapeAttr(repoName)}</p>
                  <p class="text-[11px] text-purple-300">${fwInfo.name} • ${files.length} files ${dirtyCount ? `• ${dirtyCount} unsaved` : ""}</p>
                </div>
              </div>
              <a href="https://github.com/${escapeAttr(state.selectedGhRepo)}" target="_blank" class="border border-[#3a3469] bg-[#242047] px-3 py-2 rounded-xl text-xs font-bold shrink-0">GitHub ↗</a>
            </div>
            ${state.ghTreeLoading ? `<div class="py-12 text-center"><span class="spinner"></span></div>` : files.length === 0 ? `
              <div class="p-6 rounded-2xl border border-dashed border-[#342f61] text-center space-y-3">
                <p class="text-sm font-bold text-slate-200">No files found in "${escapeAttr(state.ghBranch)}"</p>
                <p class="text-xs text-slate-400">${escapeAttr(state.ghTreeError || "This repository is empty.")}</p>
                <div class="flex flex-wrap justify-center gap-2">
                  <label class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer">↑ Import ZIP<input type="file" accept=".zip" class="hidden" onchange="handleImportZip(event)" /></label>
                  <button onclick="openGhNewFileModal('')" class="px-4 py-2.5 rounded-2xl bg-[#242047] text-xs font-bold">+ Create File</button>
                  <button onclick="setupMissingFilesForLang('${activeFw}')" class="px-4 py-2.5 rounded-2xl bg-emerald-600/30 text-emerald-200 text-xs font-bold">⚡ Add ${fwInfo.name} Starter</button>
                </div>
              </div>` : `<div class="space-y-0.5 pb-4">${renderFolderTreeHtml(treeRoot, "", state.ghExpandedFolders, activePath, state.ghDirtyMap, state.selectedGhRepo)}</div>`}
          </div>` : ""}

          <!-- TAB 2: CODE & VISUAL XML EDITOR -->
          ${tab === "editor" ? `<div class="flex-1 flex flex-col min-h-0">
            <div class="bg-[#191632] px-2 pt-1.5 flex items-center justify-between border-b border-[#2b264e] shrink-0 gap-2">
              <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">${(state.ghOpenTabs.length ? state.ghOpenTabs : [activePath].filter(Boolean)).map((tp) => {
                const isTabDirty = !!state.ghDirtyMap[draftKey(tp)];
                return `<div class="flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs shrink-0 ${tp === activePath ? "bg-[#282a36] text-white font-bold border-t-2 border-purple-500" : "text-slate-400"}"><button data-path="${escapeAttr(tp)}" onclick="openGhIdeFile(this.dataset.path)" class="inline-flex items-center gap-1">${isTabDirty ? `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>` : ""}${escapeAttr(tp.split("/").pop())}</button><button data-path="${escapeAttr(tp)}" onclick="closeGhTab(this.dataset.path)" class="text-slate-500 ml-1 px-1">×</button></div>`;
              }).join("")}</div>
              ${activeIsImg ? "" : `<div class="flex items-center gap-1 pb-1 shrink-0">
                <button onclick="reloadGhIdeFileFromServer()" title="Reload fresh from GitHub" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-sky-300">↻</button>
                ${isXmlLayout ? `<button onclick="state.ghEditorView=state.ghEditorView==='visual'?'code':'visual'; render()" class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold ${state.ghEditorView === "visual" ? "btn-purple" : "bg-[#27234a] text-purple-300"}">${state.ghEditorView === "visual" ? "</>" : "🎨 UI"}</button>` : `<button data-path="${escapeAttr(activePath)}" onclick="showAndroidHints(window.__wevloCM, this.dataset.path)" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-amber-300">💡</button>`}
                <button onclick="cmToolbarAct('all')" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200">All</button>
                <button onclick="cmToolbarAct('clear')" class="px-2 py-1.5 rounded-lg bg-rose-500/20 text-[10px] font-bold text-rose-300">Clear</button>
                <button onclick="cmToolbarAct('paste')" class="px-2 py-1.5 rounded-lg bg-emerald-500/20 text-[10px] font-bold text-emerald-300">Paste</button>
                <button onclick="cmToolbarAct('copy')" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200">Copy</button>
              </div>`}
            </div>
            ${!activePath
              ? `<div class="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400 gap-3"><p>No file selected.</p><button onclick="switchGhIdeTab('files')" class="btn-purple px-5 py-2.5 rounded-2xl font-bold">Open Files Tab</button></div>`
              : state.ghIdeFileLoading
              ? `<div class="flex-1 flex items-center justify-center"><span class="spinner"></span></div>`
              : activeIsImg
              ? `<div class="flex-1 flex flex-col items-center justify-center p-6 bg-[#18162b] gap-3"><img src="${fileCode}" alt="${escapeAttr(activePath)}" class="max-w-[220px] max-h-[220px] rounded-2xl border border-[#322e4a] bg-white/5 p-3 object-contain" /><p class="text-xs text-slate-300 font-bold">${escapeAttr(activePath)}</p></div>`
              : state.ghEditorView === "visual" && isXmlLayout
              ? renderVisualXmlDesigner(fileCode, state.xmlSelIdx)
              : `<div id="ghCmHost" class="flex-1 min-h-0 overflow-hidden bg-[#282a36]"></div><div class="bg-[#1b1836] px-2 py-2 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar border-t border-[#2b264e] shrink-0"><div class="flex gap-1.5"><button onclick="cmToolbarAct('undo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0">↶</button><button onclick="cmToolbarAct('redo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0">↷</button>${[["Tab", "TAB"], ["{ }", "{}"], ["( )", "()"], ["[ ]", "[]"], ['" "', '""'], ["< >", "<>"], [";", ";"]].map(([lbl, val]) => `<button onclick='insertGhSymbol(${JSON.stringify(val)})' class="px-3.5 h-10 rounded-xl bg-[#27234a] text-white font-mono text-xs font-bold shrink-0">${lbl}</button>`).join("")}</div><span id="ghCursorInfo" class="text-[10px] text-slate-400 px-2 shrink-0">Ln 1, Col 1</span></div>`}
          </div>` : ""}

          <!-- TAB 3: MOBILE BUILD & KEYSTORE HUB -->
          ${tab === "build" ? `<div class="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
            <div class="bg-[#191632] border border-[#2c2754] rounded-3xl p-4 space-y-3.5 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div><p class="font-extrabold text-sm text-purple-200">📱 App Identity &amp; Version</p><p class="text-[10px] text-slate-400">Same Package ID + Higher VersionCode = Update</p></div>
                <button onclick="loadRepoAppConfig(false)" class="px-3 py-2 rounded-xl bg-[#242047] text-sky-300 font-bold shrink-0">🔄 Load</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div><label class="text-[11px] font-bold text-slate-300">App Name</label><input value="${escapeAttr(appCfg.appName)}" oninput="updateRepoAppConfigField('appName', this.value)" placeholder="My App" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-semibold" /></div>
                <div><label class="text-[11px] font-bold text-slate-300">Package Name (Unique ID)</label><input value="${escapeAttr(appCfg.packageName)}" oninput="updateRepoAppConfigField('packageName', this.value)" placeholder="com.mycompany.myapp" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" /></div>
                <div class="grid grid-cols-2 gap-2 sm:col-span-2">
                  <div><label class="text-[11px] font-bold text-slate-300">Version Name</label><input value="${escapeAttr(appCfg.versionName)}" oninput="updateRepoAppConfigField('versionName', this.value)" placeholder="1.0.0" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" /></div>
                  <div><label class="text-[11px] font-bold text-slate-300">Version Code</label><input type="number" min="1" value="${escapeAttr(appCfg.versionCode)}" oninput="updateRepoAppConfigField('versionCode', this.value)" placeholder="1" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" /></div>
                </div>
              </div>
              <button onclick="applyRepoAppConfig(false)" class="w-full py-3 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-bold hover:bg-emerald-600/40">✅ Apply &amp; Push Config to GitHub</button>
            </div>

            <!-- KEYSTORE BACKUP, DOWNLOAD & IMPORT -->
            <div class="bg-[#191632] border border-emerald-500/40 rounded-3xl p-4 space-y-3 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <p class="font-extrabold text-sm text-emerald-300">🔐 Permanent App Keystore (.jks)</p>
                  <p class="text-[10px] text-slate-400">ফোন থেকে আগের অ্যাপ ডিলিট না করে আপডেট দিতে এটি সংরক্ষিত থাকে।</p>
                </div>
                <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${hasSavedRepoKeystore ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}">${hasSavedRepoKeystore ? "✓ SAVED" : "AUTO"}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button onclick="downloadRepoKeystoreFile()" class="py-3 px-3 rounded-2xl bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 font-bold active:scale-[0.98]">📥 Download Keystore (.jks)</button>
                <label class="py-3 px-3 rounded-2xl bg-[#242047] border border-[#3a3469] text-purple-200 font-bold text-center cursor-pointer active:scale-[0.98]">📤 Import Old Keystore (.jks)<input type="file" accept=".jks,.keystore" class="hidden" onchange="importRepoKeystoreFile(event)" /></label>
              </div>
            </div>

            <div class="bg-[#191632] border border-[#2c2754] rounded-3xl p-4 space-y-3 text-xs">
              <div><label class="font-bold text-slate-300">Project Language / Framework</label><select onchange="state.ghManualFw=this.value; render()" class="studio-input w-full mt-1.5 bg-[#121024] border border-[#342f61] rounded-2xl px-4 py-3 text-sm font-bold">${APP_FRAMEWORKS.map((fw) => `<option value="${fw.id}" ${activeFw === fw.id ? "selected" : ""}>${fw.badge} — ${fw.desc}</option>`).join("")}</select></div>
              ${issues.length ? `<button onclick="setupMissingFilesForLang('${activeFw}')" class="w-full py-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold">⚡ Auto-Setup Missing ${fwInfo.name} Files (${issues.length})</button>` : ""}
              <div class="grid grid-cols-3 gap-2"><button onclick="startPersistentIdeBuild()" class="btn-purple py-3 rounded-2xl font-bold">▶ Run</button><button onclick="startPersistentIdeBuild()" class="bg-[#231f42] border border-[#322d5c] py-3 rounded-2xl font-bold">🔨 Build</button><button onclick="state.activeBuild=null; localStorage.removeItem('wevlo_active_build'); render()" class="bg-[#231f42] border border-[#322d5c] py-3 rounded-2xl font-bold">🗑 Clean</button></div>
              <div><label class="font-bold text-slate-300">Build Task</label><button onclick="state.ghTaskPickerOpen=true; render()" class="studio-input w-full mt-1.5 bg-[#121024] border border-[#342f61] rounded-2xl px-4 py-3 text-sm font-semibold flex items-center justify-between"><span>🔨 ${escapeAttr(state.ghGradleTask)}</span><i data-lucide="chevron-down" class="w-4 h-4"></i></button><p class="text-[11px] text-slate-400 mt-1.5">${curTaskDesc}</p></div>
            </div>

            <div class="bg-[#191632] border border-[#2c2754] rounded-3xl px-4 divide-y divide-[#2b264e] text-xs">
              <label class="flex items-center justify-between py-3.5 cursor-pointer gap-3">
                <div><b>Auto-increment Version Code (+1)</b><p class="text-[10px] text-slate-400">Next APK installs over old app seamlessly</p></div>
                <input type="checkbox" ${state.ghAutoBumpVersion ? "checked" : ""} onchange="state.ghAutoBumpVersion=this.checked" class="accent-emerald-500 w-5 h-5 shrink-0" />
              </label>
              <label class="flex items-center justify-between py-3.5 cursor-pointer gap-3">
                <div><b>Overwrite wevlo-build.yml on build</b><p class="text-[10px] text-slate-400">Keep OFF to preserve custom workflow edits</p></div>
                <input type="checkbox" ${state.ghAutoSyncYaml ? "checked" : ""} onchange="state.ghAutoSyncYaml=this.checked" class="accent-purple-600 w-5 h-5 shrink-0" />
              </label>
            </div>

            <button onclick="resetRepairWorkflowYaml()" class="w-full py-3 rounded-2xl bg-[#231f42] border border-[#322d5c] text-purple-200 text-xs font-bold">🔧 Update / Repair wevlo-build.yml (Fixed Keystore &amp; Auto-Updater)</button>
            <button onclick="startPersistentIdeBuild()" class="w-full btn-purple py-4 rounded-2xl text-sm font-extrabold">🚀 Start ${fwInfo.badge} Build ${dirtyCount ? `(Push ${dirtyCount} Edited File${dirtyCount > 1 ? "s" : ""})` : ""}</button>
            <button onclick="enableCloudReleaseSigning()" class="w-full py-3.5 rounded-2xl border border-purple-500/40 bg-purple-900/20 text-purple-200 text-xs font-bold">${localStorage.getItem("wevlo_cloud_signed_" + state.selectedGhRepo) ? "✓ Cloud Keystore Signing Active" : "🔐 Setup Play Store Cloud Signing"}</button>
          </div>` : ""}

          <!-- TAB 4: OUTPUT / TERMINAL / LOGCAT / PROBLEMS -->
          ${tab === "output" ? `<div class="flex-1 flex flex-col min-h-0">
            <div class="bg-[#191632] px-3 flex items-center gap-3 overflow-x-auto no-scrollbar border-b border-[#2b264e] text-xs font-bold shrink-0">
              <button onclick="state.ghOutputSubTab='terminal'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "terminal" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">&gt;_ Terminal</button>
              <button onclick="state.ghOutputSubTab='output'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "output" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">≡ Build Output</button>
              <button onclick="state.ghOutputSubTab='logcat'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "logcat" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">📱 Logcat</button>
              <button onclick="state.ghOutputSubTab='problems'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "problems" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">ⓘ Problems (${issues.length})</button>
            </div>
            ${state.ghOutputSubTab === "terminal" ? `<div class="flex-1 flex flex-col min-h-0 p-3 font-mono text-xs"><div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 shrink-0">${["gradle check", "ls", "build", "clear", "help"].map((c) => `<button onclick="execTerminalInput('${c}')" class="px-3 py-1.5 rounded-xl bg-[#231f42] text-purple-300 shrink-0">${c}</button>`).join("")}</div><div class="flex-1 overflow-y-auto space-y-1 text-slate-200 bg-[#0d0c18] p-3 rounded-2xl border border-[#252142]">${state.ghTerminalLines.map((l) => `<div class="whitespace-pre-wrap">${l.replace(/</g, "&lt;")}</div>`).join("")}</div><div class="mt-2 flex gap-2 shrink-0"><input id="ghTermInput" onkeydown="if(event.key==='Enter') execTerminalInput()" placeholder="Type command..." class="flex-1 bg-[#1b1836] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-xs text-white" /><button onclick="execTerminalInput()" class="btn-purple px-5 rounded-2xl font-bold">Run</button></div></div>` : ""}
            ${state.ghOutputSubTab === "output" ? `<div class="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">${!ab ? `<p class="text-slate-400 font-mono">$ Ready — press Start Build.</p>` : `<div class="bg-[#191632] border border-[#2f2a57] rounded-3xl p-4 space-y-3.5">
              <div class="flex justify-between items-center gap-2">
                <span class="font-extrabold text-sm">${ab.status === "running" ? "⏳ Building..." : ab.status === "success" ? "✓ Build Succeeded" : "✖ Build Failed"}</span>
                <div class="flex gap-1.5">
                  ${ab.status === "success" ? `<button onclick="refreshBuildOutputs()" title="Check APK Download" class="bg-[#27234a] px-3 py-1.5 rounded-xl font-bold text-sky-300">↻ APK</button>` : ""}
                  <button onclick="downloadBuildReportTxt()" class="bg-[#27234a] px-3 py-1.5 rounded-xl font-bold text-purple-300">⬇ Log</button>
                </div>
              </div>
              <div class="w-full h-2.5 bg-[#121024] rounded-full overflow-hidden"><div class="h-full bg-purple-600 transition-all" style="width:${ab.progress}%"></div></div>
              ${ab.errorSummary ? `<div class="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold">${escapeAttr(ab.errorSummary)}</div>` : ""}
              ${ab.apkUrl ? `<button data-api="${escapeAttr(ab.apkApiUrl)}" data-name="${escapeAttr(ab.apkName)}" data-url="${escapeAttr(ab.apkUrl)}" onclick="downloadBuiltApkAsset(this.dataset.api, this.dataset.name, this.dataset.url)" class="w-full btn-purple py-3.5 rounded-2xl font-extrabold text-sm">⬇ Download ${escapeAttr(ab.apkName)} (${escapeAttr(ab.apkSize)})</button>` : ""}
              ${ab.artifactApiUrl ? `<button data-api="${escapeAttr(ab.artifactApiUrl)}" data-name="${escapeAttr(ab.artifactName)}" data-url="${escapeAttr(ab.runUrl || "")}" onclick="downloadArtifactApk(this.dataset.api, this.dataset.name, this.dataset.url)" class="w-full py-3 rounded-2xl font-bold bg-emerald-600 text-white">⬇ Download APK from Artifact (${escapeAttr(ab.artifactName)} • ${escapeAttr(ab.artifactSize)})</button>` : ""}
              ${ab.status === "success" && !ab.apkUrl && !ab.artifactApiUrl ? `<div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-200 space-y-2"><p class="font-bold">Build succeeded, but no APK Release or Artifact was found.</p><div class="flex flex-wrap gap-2"><button onclick="refreshBuildOutputs()" class="px-3.5 py-2 rounded-xl bg-[#27234a] font-bold text-sky-300">🔄 Refresh</button><button onclick="repairWorkflowAndRebuild()" class="btn-purple px-3.5 py-2 rounded-xl font-bold">🔧 Update wevlo-build.yml &amp; Rebuild</button></div></div>` : ""}
              ${(ab.compilerErrors || []).length ? `<div class="space-y-1.5 pt-2 border-t border-[#2b264e]"><p class="font-bold text-rose-300">Compiler Errors (Tap to Jump):</p>${ab.compilerErrors.map((e) => `<button data-file="${escapeAttr(e.file)}" data-line="${e.line}" onclick="jumpToProblemLine(this.dataset.file, Number(this.dataset.line))" class="w-full text-left p-2.5 rounded-xl bg-rose-500/15 text-rose-200 font-mono text-[11px]"><b>${escapeAttr(e.file)}:${e.line}</b> — ${escapeAttr(e.message)}</button>`).join("")}</div>` : ""}
              ${(ab.steps || []).length ? `<div class="space-y-1.5 pt-2 border-t border-[#2b264e]">${ab.steps.map((s) => `<div class="flex justify-between font-mono text-[11px]"><span>${escapeAttr(s.name)}</span><span class="${s.conclusion === "failure" ? "text-rose-400" : s.conclusion === "success" ? "text-emerald-400" : "text-amber-300"}">${escapeAttr(s.conclusion || s.status)}</span></div>`).join("")}</div>` : ""}
              ${ab.runUrl ? `<a href="${escapeAttr(ab.runUrl)}" target="_blank" class="inline-block text-purple-400 underline font-bold">Full GitHub Logs ↗</a>` : ""}
            </div>`}</div>` : ""}
            ${state.ghOutputSubTab === "logcat" ? `<div class="flex-1 flex flex-col min-h-0 p-3 space-y-2 text-xs"><div class="flex justify-between items-center"><span class="font-bold text-slate-400">Live Logcat</span><div class="flex gap-2"><button onclick="exportLogcatTxt()" class="px-3 py-1.5 rounded-xl bg-[#231f42] font-bold">Export .txt</button><button onclick="state.ghLogcat=[]; localStorage.removeItem('wevlo_logcat'); render()" class="px-3 py-1.5 rounded-xl bg-[#231f42] text-rose-400 font-bold">Clear</button></div></div><div class="flex-1 overflow-y-auto bg-[#0d0c18] border border-[#252142] rounded-2xl p-3 font-mono text-[11px] space-y-1">${state.ghLogcat.length === 0 ? `<p class="text-slate-500">No events yet.</p>` : state.ghLogcat.map((l) => `<div class="${l.level === "E" ? "text-rose-400" : l.level === "W" ? "text-amber-300" : "text-emerald-300"}">[${escapeAttr(l.time)}] ${escapeAttr(l.level)}/${escapeAttr(l.tag)}: ${escapeAttr(l.msg)}</div>`).join("")}</div></div>` : ""}
            ${state.ghOutputSubTab === "problems" ? `<div class="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">${issues.length === 0 ? `<p class="text-emerald-400 font-bold">✓ No problems found for ${fwInfo.name}.</p>` : issues.map((p, idx) => `<div class="p-3.5 rounded-2xl border ${p.severity === "error" ? "bg-rose-500/10 border-rose-500/40" : "bg-amber-500/10 border-amber-500/40"} space-y-2"><div class="flex justify-between items-center"><b class="text-rose-300">${escapeAttr(p.file)}:${p.line || 1}</b><span class="uppercase text-[10px] font-extrabold">${escapeAttr(p.severity)}</span></div><p class="text-slate-200">${escapeAttr(p.message)}</p><div class="flex gap-2">${p.fixPath ? `<button onclick="autoFixProblem(${idx})" class="btn-purple px-4 py-2 rounded-xl text-[11px] font-bold">⚡ Auto-Fix</button>` : `<button data-file="${escapeAttr(p.file)}" data-line="${p.line || 1}" onclick="jumpToProblemLine(this.dataset.file, Number(this.dataset.line))" class="bg-[#27234a] px-4 py-2 rounded-xl text-[11px] font-bold text-purple-200">Go to Line →</button>`}</div></div>`).join("")}</div>` : ""}
          </div>` : ""}
        </div>

        <!-- Bottom IDE Navigation Bar (Mobile Safe-Area Ready) -->
        <div class="bg-[#17142e] border-t border-[#2b264e] px-2 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-1 text-[11px] font-bold shrink-0">
          ${[["files", "folder", "Files"], ["editor", "code-2", "Editor"], ["build", "rocket", "Build"], ["output", "terminal", "Output"]].map(([id, ic, lbl]) => `<button onclick="switchGhIdeTab('${id}')" class="relative py-2 rounded-2xl flex flex-col items-center gap-0.5 transition ${tab === id ? "text-purple-300 bg-purple-600/20" : "text-slate-400"}"><i data-lucide="${ic}" class="w-4 h-4"></i>${id === "editor" ? `<span id="editorTabDot" class="${dirtyCount > 0 || state.ghIdeDirty ? "" : "hidden"} absolute top-1.5 right-[32%] w-2 h-2 rounded-full bg-amber-400"></span>` : ""}<span>${lbl}</span></button>`).join("")}
        </div>

        ${renderSmartImportModalHtml()}
        ${state.ghWizardOpen ? `<div class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3.5 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">⚡ New Activity Wizard</h3><button onclick="state.ghWizardOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div><div><label class="font-bold">Activity Name</label><input id="wizActName" placeholder="ProfileActivity" class="studio-input w-full mt-1 bg-[#121024] border border-[#3b3569] rounded-2xl px-3.5 py-2.5 text-white" /></div><div><label class="font-bold">Package Name</label><input id="wizPkgName" value="${escapeAttr(appCfg.packageName || "com.wevlo.app")}" class="studio-input w-full mt-1 bg-[#121024] border border-[#3b3569] rounded-2xl px-3.5 py-2.5 text-white" /></div><button onclick="confirmCreateActivityWizard()" class="w-full btn-purple py-3.5 rounded-2xl font-bold text-sm">Create Activity + XML</button></div></div>` : ""}
        ${state.ghLibModalOpen ? `<div class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">📦 Gradle Library Manager</h3><button onclick="state.ghLibModalOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div>${ANDROID_LIBRARIES.map((lib) => { const coord = lib.impl.split("\n")[0].match(/['"]([^'"]+)['"]/)?.[1] || lib.impl.split("\n")[0]; const added = (state.ghGradleFileText || "").includes(coord); return `<div class="p-3.5 rounded-2xl bg-[#121024] border border-[#2c2754] flex items-center justify-between gap-2"><div><p class="font-bold text-white">${lib.name}</p><p class="text-[11px] text-slate-400">${lib.desc}</p></div><button onclick="addGradleLibrary('${lib.id}')" class="px-3.5 py-2 rounded-xl font-bold shrink-0 ${added ? "bg-emerald-500/20 text-emerald-300" : "btn-purple"}">${added ? "✓ Added" : "+ Add"}</button></div>`; }).join("")}</div></div>` : ""}
        ${state.ghItemMenu ? `<div onclick="if(event.target===this){state.ghItemMenu=null; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-sm rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2.5 animate-slide-up text-xs font-bold"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center pb-1"><span class="truncate text-purple-300">${escapeAttr(state.ghItemMenu.path)}</span><button onclick="state.ghItemMenu=null; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div>${state.ghItemMenu.type === "folder" ? `<button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="openGhNewFileModal(this.dataset.path + '/')" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">+ New file in this folder</button><label class="block w-full text-left p-3.5 rounded-2xl bg-[#242047] cursor-pointer">↑ Upload files into this folder<input type="file" multiple class="hidden" data-prefix="${escapeAttr(state.ghItemMenu.path)}" onchange="uploadFilesToCurrentRepo(event, this.dataset.prefix)" /></label>` : `<button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="state.ghItemMenu=null; openGhIdeFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">Open in Editor</button><button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="deleteGhRepoFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-rose-500/20 text-rose-300">Delete from GitHub</button>`}<button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="navigator.clipboard?.writeText(this.dataset.path); state.ghItemMenu=null; render(); showToast('Copied!','success')" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">Copy path</button></div></div>` : ""}
        ${state.ghTaskPickerOpen ? `<div onclick="if(event.target===this){state.ghTaskPickerOpen=false; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1c1936] border border-[#342f61] w-full sm:max-w-md rounded-t-[30px] sm:rounded-3xl p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2 animate-slide-up"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden mb-2"></div>${gradleTasks.map(([t, d]) => `<button onclick="state.ghGradleTask='${t}'; state.ghTaskPickerOpen=false; render()" class="w-full text-left p-4 rounded-2xl ${state.ghGradleTask === t ? "bg-purple-600/30 border border-purple-500" : "hover:bg-white/5"}"><p class="font-extrabold text-sm text-white">${t}</p><p class="text-xs text-slate-400">${d}</p></button>`).join("")}</div></div>` : ""}
        ${state.ghNewFileModalOpen ? `<div class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 animate-slide-up"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-lg text-white">New file</h3><button onclick="state.ghNewFileModalOpen=false; render()" class="w-8 h-8 rounded-full bg-[#2a254d] flex items-center justify-center"><i data-lucide="x" class="w-4 h-4"></i></button></div><div><label class="text-xs text-slate-400">File path (folders separated by /)</label><input id="ghNewFilePathInput" value="${escapeAttr(state.ghNewFilePrefix || "")}" placeholder="lib/screens/chat_screen.dart" class="studio-input w-full mt-1.5 bg-[#121024] border border-[#3b3569] rounded-2xl px-4 py-3 text-sm text-white focus:outline-none" /></div><div class="grid grid-cols-2 gap-3"><button onclick="state.ghNewFileModalOpen=false; render()" class="py-3 rounded-2xl bg-[#2a254d] font-bold text-sm">Cancel</button><button onclick="createGhNewFileConfirm()" class="py-3 rounded-2xl btn-purple font-bold text-sm">Create</button></div></div></div>` : ""}
      </div>`;
  }

  // ======================================================
  // STEP 1 & 2: Mobile-First Repository Hub + Smart Import Bottom Sheet
  // ======================================================
  const repos = (state.githubRepos || []).filter((r) => r.full_name.toLowerCase().includes((state.repoFilter || "").toLowerCase()));
  const selectedLang = state.newRepoLang || "java";
  const autoFilesList = Object.keys(FRAMEWORK_STARTERS[selectedLang] || {});
  const defaultPrefix = sanitizePackageName(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");

  return `
    <div class="max-w-5xl mx-auto space-y-4 relative">
      ${state.githubToken && state.selectedGhRepo ? `
      <div class="wevlo-card p-4 bg-violet-600/10 border-violet-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[10px] font-extrabold text-violet-600 uppercase tracking-wider">Active Workspace Ready</p>
          <p class="font-extrabold text-sm truncate">${escapeAttr(state.selectedGhRepo)} <span class="text-xs text-muted">(${escapeAttr(state.ghBranch || "main")})</span></p>
        </div>
        <div class="grid grid-cols-2 sm:flex items-center gap-2">
          <label class="py-2.5 px-4 rounded-2xl border border-violet-500/40 text-violet-700 text-xs font-bold text-center cursor-pointer hover:bg-violet-500/10">↑ Upload<input type="file" multiple class="hidden" onchange="uploadFilesToCurrentRepo(event, '')" /></label>
          <button data-repo="${escapeAttr(state.selectedGhRepo)}" data-branch="${escapeAttr(state.ghBranch || "main")}" onclick="openGhVsCodeIde(this.dataset.repo, this.dataset.branch)" class="btn-purple px-5 py-2.5 rounded-2xl text-xs font-bold">⚡ Open IDE →</button>
        </div>
      </div>` : ""}

      <!-- Compact Mobile 3-Step Indicator -->
      <div class="wevlo-card p-3.5 flex items-center justify-between text-[11px] sm:text-xs font-bold">
        <div class="flex items-center gap-1.5 text-violet-700"><span class="w-6 h-6 rounded-full btn-purple flex items-center justify-center shrink-0">${state.githubToken ? "✓" : "1"}</span><span class="truncate">Connect</span></div>
        <div class="flex-1 h-0.5 bg-violet-500/20 mx-2"></div>
        <div class="flex items-center gap-1.5 ${state.githubToken ? "text-violet-700" : "text-muted"}"><span class="w-6 h-6 rounded-full ${state.githubToken ? "btn-purple" : "bg-slate-500/20 text-muted"} flex items-center justify-center shrink-0">2</span><span class="truncate">Repository</span></div>
        <div class="flex-1 h-0.5 bg-slate-500/20 mx-2"></div>
        <div class="flex items-center gap-1.5 text-muted"><span class="w-6 h-6 rounded-full bg-slate-500/20 text-muted flex items-center justify-center shrink-0">3</span><span class="truncate">Build APK</span></div>
      </div>

      <!-- Swipeable Language Starters -->
      <div class="space-y-2 text-xs">
        <p class="font-extrabold text-sm px-1">🚀 New Hello World App by Language</p>
        <div class="flex sm:grid sm:grid-cols-5 gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
          ${APP_FRAMEWORKS.map((fw) => `<button onclick="state.newRepoLang='${fw.id}'; state.ghNewProjModalOpen=true; render()" class="snap-start min-w-[140px] sm:min-w-0 wevlo-card wevlo-card-hover p-3.5 text-left transition shrink-0"><p class="font-extrabold text-sm">${fw.badge}</p><p class="text-[10px] text-muted mt-0.5">${fw.desc}</p></button>`).join("")}
        </div>
      </div>

      <!-- Step 1: GitHub Connection -->
      <div class="wevlo-card p-4 sm:p-5 space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h3 class="font-extrabold text-sm sm:text-base">1. GitHub Account</h3>
          <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${state.githubToken ? "bg-emerald-500/15 text-emerald-600" : "bg-violet-500/15 text-violet-700"}">${state.githubToken ? "CONNECTED" : "REQUIRED"}</span>
        </div>
        ${state.githubToken
          ? `<div class="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3 flex justify-between items-center"><span class="font-bold text-emerald-700">✓ @${escapeAttr(state.githubUser?.login || "Connected")}</span><button onclick="confirmLogout()" class="surface-card border border-soft px-3.5 py-1.5 rounded-xl font-bold">Disconnect</button></div>`
          : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5"><button onclick="loginWithGithub()" class="btn-purple py-3 px-5 rounded-2xl font-bold">Connect GitHub Account</button><button onclick="openGhTokenModal()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold">Connect via Token</button></div>`}
      </div>

      <!-- Step 2: Repositories + Upload/Import -->
      <div class="wevlo-card p-4 sm:p-5 space-y-4 text-xs relative">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-extrabold text-sm sm:text-base">2. Repositories (${repos.length})</h3>
          <div class="flex items-center gap-1.5">
            <button onclick="loadGithubRepos().then(()=>render())" class="surface-soft border border-soft p-2.5 rounded-xl font-bold" title="Refresh"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>
            <button onclick="state.ghNewProjModalOpen=true; render()" class="btn-purple px-3.5 py-2.5 rounded-xl font-bold">+ New</button>
            <button onclick="state.ghImportMenuOpen=true; render()" class="surface-soft border border-violet-500/35 text-violet-700 px-3.5 py-2.5 rounded-xl font-bold">↑ Import ZIP</button>
          </div>
        </div>

        <input value="${escapeAttr(state.repoFilter || "")}" oninput="state.repoFilter=this.value; render()" placeholder="Search repositories..." class="studio-input w-full border border-soft rounded-2xl px-4 py-2.5 bg-transparent focus:outline-none focus:border-violet-500" />

        ${!state.githubToken ? `<p class="text-center text-muted py-6">Connect your GitHub account above to load your repositories.</p>` : repos.length === 0 ? `<div class="text-center py-8 space-y-3"><p class="text-muted">No matching repositories found.</p><button onclick="state.ghNewProjModalOpen=true; render()" class="btn-purple px-5 py-3 rounded-2xl font-bold">+ Create First Repository</button></div>` : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">${repos.map((r) => {
          const isSelected = state.selectedGhRepo === r.full_name;
          return `<button type="button" data-repo="${escapeAttr(r.full_name)}" data-branch="${escapeAttr(r.default_branch || "main")}" onclick="openGhVsCodeIde(this.dataset.repo, this.dataset.branch)" class="text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-2 wevlo-card-hover ${isSelected ? "border-violet-600 bg-violet-500/10" : "border-soft surface-soft"}"><div class="min-w-0"><p class="font-extrabold text-sm truncate">${escapeAttr(r.name)}</p><p class="text-[11px] text-muted truncate">${r.private ? "🔒 Private" : "🌐 Public"} • ${escapeAttr(r.default_branch || "main")} ${r.language ? "• " + escapeAttr(r.language) : ""}</p></div><span class="px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 ${isSelected ? "btn-purple" : "bg-violet-500/12 text-violet-700"}">Open →</span></button>`;
        }).join("")}</div>`}

        <div class="pt-3 border-t border-soft flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex items-center gap-2 flex-1 min-w-[180px]"><span class="text-muted font-bold">Branch:</span><input value="${escapeAttr(state.ghBranch || "main")}" oninput="state.ghBranch=this.value" placeholder="Branch" class="flex-1 border border-soft rounded-xl px-3 py-2 bg-transparent" /></div>
          <button onclick="state.ghKeystoreModalOpen=true; render()" class="text-violet-600 font-bold px-2 py-1.5">🔒 Create keystore</button>
        </div>
      </div>

      <!-- Native Bottom Sheet for Upload / Import Options (Prevents Mobile Overflow!) -->
      ${state.ghImportMenuOpen ? `
        <div onclick="if(event.target===this){state.ghImportMenuOpen=false; render()}" class="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
          <div class="surface-card w-full sm:max-w-sm rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2.5 shadow-2xl animate-slide-up text-xs">
            <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
            <div class="flex items-center justify-between pb-1">
              <h3 class="text-base font-extrabold">Upload / Import Code</h3>
              <button onclick="state.ghImportMenuOpen=false; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            ${state.selectedGhRepo ? `<label class="flex items-center gap-3 p-3.5 rounded-2xl bg-violet-500/12 border border-violet-500/30 cursor-pointer"><i data-lucide="upload-cloud" class="w-5 h-5 text-violet-600 shrink-0"></i><div><p class="font-bold text-violet-700">Upload to ${escapeAttr(state.selectedGhRepo.split("/")[1])}</p><p class="text-[11px] text-muted">Add files directly to selected repo</p></div><input type="file" multiple class="hidden" onchange="uploadFilesToCurrentRepo(event, '')" /></label>` : ""}
            <label class="flex items-center gap-3 p-3.5 rounded-2xl surface-soft border border-soft cursor-pointer"><i data-lucide="archive" class="w-5 h-5 text-violet-600 shrink-0"></i><div><p class="font-bold text-sm">Import ZIP (Update or Clean Push)</p><p class="text-[11px] text-muted">Choose existing/new repo &amp; keep/delete old files</p></div><input type="file" accept=".zip" class="hidden" onchange="handleImportZip(event)" /></label>
            <label class="flex items-center gap-3 p-3.5 rounded-2xl surface-soft border border-soft cursor-pointer"><i data-lucide="file-plus" class="w-5 h-5 text-sky-600 shrink-0"></i><div><p class="font-bold text-sm">Import Files</p><p class="text-[11px] text-muted">Pick multiple files to push</p></div><input type="file" multiple class="hidden" onchange="handleImportFiles(event)" /></label>
            <label class="flex items-center gap-3 p-3.5 rounded-2xl surface-soft border border-soft cursor-pointer"><i data-lucide="folder-plus" class="w-5 h-5 text-emerald-600 shrink-0"></i><div><p class="font-bold text-sm">Import Project Folder</p><p class="text-[11px] text-muted">Upload an entire local folder</p></div><input type="file" webkitdirectory multiple class="hidden" onchange="handleImportFiles(event)" /></label>
          </div>
        </div>` : ""}

      ${renderSmartImportModalHtml()}

      <!-- New Project Bottom Sheet Modal -->
      ${state.ghNewProjModalOpen ? `<div onclick="if(event.target===this){state.ghNewProjModalOpen=false; render()}" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3">
        <div class="surface-card w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[30px] sm:rounded-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3.5 shadow-2xl animate-slide-up text-xs">
          <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
          <div class="flex justify-between items-center"><h3 class="text-lg font-extrabold flex items-center gap-2"><i data-lucide="github" class="w-5 h-5 text-violet-600"></i> New Project</h3><button onclick="state.ghNewProjModalOpen=false; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button></div>
          <div><label class="font-bold text-muted">Select Language</label><div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-1.5">${APP_FRAMEWORKS.map((fw) => `<button type="button" onclick="state.newRepoLang='${fw.id}'; render()" class="p-2.5 rounded-xl border text-left font-bold ${selectedLang === fw.id ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft"}">${fw.badge}</button>`).join("")}</div></div>
          <div><label class="font-bold text-muted">Repository name</label><input id="ghModalRepoName" placeholder="my-${selectedLang}-app" oninput="const slug=this.value.toLowerCase().replace(/[^a-z0-9]/g,'')||'myapp'; const appI=document.getElementById('ghModalAppName'); const pkgI=document.getElementById('ghModalPkgName'); if(appI && !appI.dataset.edited) appI.value=this.value; if(pkgI && !pkgI.dataset.edited) pkgI.value='${defaultPrefix}.'+slug;" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 text-sm bg-transparent" /></div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div><label class="font-bold text-muted">App Name</label><input id="ghModalAppName" placeholder="My App" oninput="this.dataset.edited='1'" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div>
            <div><label class="font-bold text-muted">Package Name (Unique ID)</label><input id="ghModalPkgName" placeholder="${defaultPrefix}.myapp" oninput="this.dataset.edited='1'" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono" /></div>
            <div class="grid grid-cols-2 gap-2 sm:col-span-2">
              <div><label class="font-bold text-muted">Version Name</label><input id="ghModalVerName" value="1.0.0" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono" /></div>
              <div><label class="font-bold text-muted">Version Code</label><input id="ghModalVerCode" type="number" min="1" value="1" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono" /></div>
            </div>
          </div>
          <div class="p-3 rounded-2xl bg-violet-500/5 border border-soft space-y-1"><p class="font-bold text-violet-700">Optional Demo Starter Files (${autoFilesList.length}):</p><p class="text-[11px] text-muted font-mono break-all">${autoFilesList.join(", ")}, wevlo-build.yml</p></div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="state.newRepoPriv='private'; render()" class="p-3 rounded-2xl border font-bold ${state.newRepoPriv === "private" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft"}">● Private</button>
            <button onclick="state.newRepoPriv='public'; render()" class="p-3 rounded-2xl border font-bold ${state.newRepoPriv === "public" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft"}">○ Public</button>
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-2xl border border-soft cursor-pointer"><input type="checkbox" ${state.newRepoStarter ? "checked" : ""} onchange="state.newRepoStarter=this.checked" class="mt-0.5 accent-violet-600 w-4 h-4" /><div><b>Auto-setup Demo Hello World &amp; build workflow</b><p class="text-[11px] text-muted">Uncheck if you want an empty repo to upload your own code.</p></div></label>
          <div class="grid grid-cols-2 sm:flex gap-2.5 sm:justify-end"><button onclick="state.ghNewProjModalOpen=false; render()" class="px-5 py-3 rounded-2xl border border-soft font-bold">Cancel</button><button onclick="confirmCreateGhNewProject()" class="btn-purple px-5 py-3 rounded-2xl font-bold">+ Create &amp; open</button></div>
        </div>
      </div>` : ""}

      <!-- Create Keystore Bottom Sheet Modal -->
      ${state.ghKeystoreModalOpen ? `<div onclick="if(event.target===this){state.ghKeystoreModalOpen=false; render()}" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="surface-card w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[30px] sm:rounded-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="text-lg font-extrabold flex items-center gap-2"><i data-lucide="lock" class="w-5 h-5 text-violet-600"></i> Create signing keystore</h3><button onclick="state.ghKeystoreModalOpen=false; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button></div><p class="text-muted">A keystore signs your release APK / AAB. Created safely in your browser.</p><div><label class="font-bold">Name or app</label><input id="ksName" placeholder="My Android App" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div><label class="font-bold">Organization</label><input id="ksOrg" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div class="grid grid-cols-2 gap-2.5"><div><label class="font-bold">Country</label><input id="ksCountry" value="US" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div><label class="font-bold">Valid (years)</label><input id="ksYears" value="25" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div></div><div><label class="font-bold">Key alias</label><input id="ksAlias" value="key0" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div><label class="font-bold">Password</label><div class="flex gap-1.5 mt-1"><input id="ksPassInput" type="password" placeholder="Min 6 chars" class="studio-input flex-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /><button type="button" onclick="const i=document.getElementById('ksPassInput'); i.type=i.type==='password'?'text':'password'" class="px-3.5 border border-soft rounded-2xl">👁</button><button type="button" onclick="generateRandomKeyPass()" class="px-3.5 border border-soft rounded-2xl">↻</button></div></div><div class="grid grid-cols-2 sm:flex gap-2.5 sm:justify-end pt-2"><button onclick="state.ghKeystoreModalOpen=false; render()" class="px-5 py-3 rounded-2xl border border-soft font-bold">Cancel</button><button onclick="confirmCreateKeystore()" class="btn-purple px-5 py-3 rounded-2xl font-bold">🛡 Create keystore</button></div></div></div>` : ""}
    </div>`;
}
// === END: ide-editors.js — PART 3 OF 3 ===
