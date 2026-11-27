(() => {
  const root = document.documentElement;
  const themeToggle = document.querySelector("#theme-toggle");
  const modeToggle = document.querySelector("#mode-toggle");
  const search = document.querySelector("#site-search");
  const results = document.querySelector("#search-results");
  const commandForm = document.querySelector("#command-form");
  const commandInput = document.querySelector("#command-input");
  const commandOutput = document.querySelector("#command-output");
  const authControl = document.querySelector("#auth-control");
  const authLabel = authControl?.querySelector(".auth-label");
  const editorOverlay = document.querySelector("#editor-overlay");
  const editorInput = document.querySelector("#editor-input");
  const editorHost = document.querySelector("#editor-codemirror");
  const editorPreview = document.querySelector("#editor-preview");
  const editorTitle = document.querySelector("#editor-title");
  const editorWorkspace = document.querySelector("#editor-workspace");
  const editorViewToggle = document.querySelector("#editor-view-toggle");
  const editorMode = document.querySelector("#editor-mode");
  const readableToggle = document.querySelector("#readable-line-length-toggle");
  const commandPalette = document.querySelector("#command-palette");
  const commandPaletteInput = document.querySelector("#command-palette-input");
  const commandPaletteList = document.querySelector("#command-palette-list");
  const editorPrivacy = document.querySelector("#editor-privacy");
  const editorStatus = document.querySelector("#editor-status");
  const editorCommandForm = document.querySelector("#editor-command-form");
  const editorCommandInput = document.querySelector("#editor-command-input");
  const desktopGitActions = document.querySelector("#desktop-git-actions");
  const desktopGitStatus = document.querySelector("#desktop-git-status");
  const desktopCommitMessage = document.querySelector("#desktop-commit-message");
  const desktopCommitButton = document.querySelector("#desktop-commit-button");
  const desktopPushButton = document.querySelector("#desktop-push-button");
  const draftLinkActions = document.querySelector("#draft-link-actions");
  const draftLinkValue = document.querySelector("#draft-link-value");
  const draftLinkButton = document.querySelector("#draft-link-button");
  const status = document.querySelector("#mode-status");
  const noteEditButton = document.querySelector("#note-edit-button");
  const noteSyncStatus = document.querySelector("#note-sync-status");
  const editorSyncStatus = document.querySelector("#editor-sync-status");
  const noteTitle = document.querySelector(".note-header h1");
  const defaultNoteTitle = noteTitle?.textContent || "";
  const noteContent = document.querySelector(".note-page > .note-content");
  const articles = document.querySelectorAll(".note-content");
  const editorRuntime = window.PascowlEditor;
  const desktopApi = window.__TAURI__?.core;
  const isDesktop = typeof desktopApi?.invoke === "function";
  const apiBase = (root.dataset.editorApi || "").replace(/\/+$/u, "");
  const sourcePath = document.body.dataset.sourcePath || "";
  const sessionStorageKey = "pascowl-editor-session";
  const authReturnKey = "pascowl-editor-return";
  let sessionId = sessionStorage.getItem(sessionStorageKey) || "";
  let draftToken = "";
  let draftBaseSha = "";
  let draftSyncTimer;
  let draftSyncQueue = Promise.resolve();
  let editorInstance = null;
  let publishedMarkdown = editorInput?.value || "";
  let draftState = "published";
  let suppressEditorChanges = false;
  let searchIndex;
  let viMode = false;
  let lastKeys = "";
  let paletteSelection = 0;
  let paletteCommands = [];
  let paletteVisibleCommands = [];

  if (isDesktop && desktopGitActions) {
    desktopGitActions.hidden = false;
    if (editorPrivacy) {
      editorPrivacy.textContent = "Edits save to this repository. Commit stages only this note; pushing is separate.";
    }
  }

  function initializeRandomGlitches() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const raster = document.querySelector(".crt-failure-screen");
    const traces = raster ? [...raster.querySelectorAll(".crt-raster-trace")] : [];
    if (raster && traces.length) {
      const { width, height } = raster.viewBox.baseVal;
      const bandHeight = height / traces.length;
      traces.forEach((trace, index) => {
        const bounds = trace.getBBox();
        const x = Math.random() * Math.max(0, width - bounds.width);
        const y = (index + Math.random()) * bandHeight;
        trace.setAttribute("transform", `translate(${x - bounds.x} ${y - bounds.y})`);
        trace.style.setProperty("--crt-line-breathe-duration", `${5 + Math.random() * 5}s`);
        trace.style.setProperty("--crt-line-breathe-delay", `${-Math.random() * 10}s`);
      });
    }
    root.style.setProperty("--ambient-drift-duration", `${24 + Math.random() * 20}s`);
    root.style.setProperty("--crt-raster-duration", `${8 + Math.random() * 10}s`);
    root.style.setProperty("--crt-static-duration", `${5 + Math.random() * 9}s`);
    if (reducedMotion.matches) return;

    let glitchTimer;
    let releaseTimer;
    let firstGlitch = true;
    const scheduleGlitch = () => {
      if (reducedMotion.matches) return;
      const delay = firstGlitch ? 2500 + Math.random() * 3500 : 12000 + Math.random() * 24000;
      firstGlitch = false;
      glitchTimer = window.setTimeout(() => {
        root.style.setProperty("--glitch-offset", `${Math.round(Math.random() * 90)}vh`);
        root.style.setProperty("--glitch-shift", `${Math.random() < 0.5 ? -1 : 1}px`);
        root.dataset.glitch = "true";
        releaseTimer = window.setTimeout(() => {
          delete root.dataset.glitch;
        }, 50 + Math.random() * 80);
        scheduleGlitch();
      }, delay);
    };

    reducedMotion.addEventListener("change", (event) => {
      window.clearTimeout(glitchTimer);
      window.clearTimeout(releaseTimer);
      delete root.dataset.glitch;
      if (!event.matches) scheduleGlitch();
    });
    scheduleGlitch();
  }

  initializeRandomGlitches();

  const themes = {
    amber: { label: "Default Amber", key: "A" },
    ibm: { label: "C:\\ IBM DOS", key: "I" },
    green: { label: "Default Green", key: "G" },
  };
  const systemColorScheme = window.matchMedia("(prefers-color-scheme: dark)");
  const savedTheme = localStorage.getItem("transparent-theme");
  const savedMode = localStorage.getItem("transparent-mode");
  let modePreference = ["dark", "light"].includes(savedMode) ? savedMode : "system";
  root.dataset.theme = Object.hasOwn(themes, savedTheme) ? savedTheme : "amber";

  function applyResolvedMode() {
    root.dataset.modePreference = modePreference;
    root.dataset.mode = modePreference === "system"
      ? (systemColorScheme.matches ? "dark" : "light")
      : modePreference;
  }

  applyResolvedMode();

  function updateThemeButton() {
    const theme = themes[root.dataset.theme] || themes.amber;
    if (themeToggle) {
      themeToggle.setAttribute("aria-label", `Current CRT scheme: ${theme.label}. Click to change.`);
      themeToggle.title = `${theme.label} · click to cycle schemes`;
      themeToggle.setAttribute("aria-pressed", "true");
      themeToggle.querySelector("span").textContent = theme.key;
    }
    if (modeToggle) {
      const mode = root.dataset.mode;
      const preferenceLabel = modePreference === "system" ? "system" : "manual";
      modeToggle.setAttribute("aria-label", `Current mode: ${mode} (${preferenceLabel}). Cycle system, light, and dark modes.`);
      modeToggle.title = `Current mode: ${modePreference === "system" ? "system" : mode}; click to cycle system, light, and dark`;
      modeToggle.setAttribute("aria-pressed", String(mode === "light"));
      modeToggle.querySelector("span").textContent = modePreference === "system" ? "A" : mode === "dark" ? "D" : "L";
    }
  }

  function setTheme(themeName) {
    if (!Object.hasOwn(themes, themeName)) return false;
    root.dataset.theme = themeName;
    localStorage.setItem("transparent-theme", themeName);
    updateThemeButton();
    return true;
  }

  function setMode(modeName) {
    if (modeName !== "system" && modeName !== "dark" && modeName !== "light") return false;
    modePreference = modeName;
    applyResolvedMode();
    localStorage.setItem("transparent-mode", modeName);
    updateThemeButton();
    return true;
  }

  function cycleTheme() {
    const names = Object.keys(themes);
    const next = (names.indexOf(root.dataset.theme) + 1) % names.length;
    setTheme(names[next]);
  }

  function cycleMode() {
    const nextMode = modePreference === "system" ? "light" : modePreference === "light" ? "dark" : "system";
    setMode(nextMode);
  }

  systemColorScheme.addEventListener("change", () => {
    if (modePreference !== "system") return;
    applyResolvedMode();
    updateThemeButton();
  });
  themeToggle?.addEventListener("click", cycleTheme);
  modeToggle?.addEventListener("click", cycleMode);
  updateThemeButton();

  const savedReadableLineLength = localStorage.getItem("transparent-readable-line-length");
  if (savedReadableLineLength === "false") root.dataset.readableLineLength = "false";

  function updateReadableToggle() {
    readableToggle?.setAttribute(
      "aria-checked",
      String(root.dataset.readableLineLength !== "false"),
    );
  }

  function toggleReadableLineLength() {
    const enabled = root.dataset.readableLineLength !== "false";
    root.dataset.readableLineLength = String(!enabled);
    localStorage.setItem("transparent-readable-line-length", String(!enabled));
    updateReadableToggle();
    return !enabled;
  }

  updateReadableToggle();

  function slugify(value) {
    return value.normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim()
      .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
      .replace(/^-|-$/g, "");
  }

  async function openWikiLinkEditor(link) {
    const target = new URL(link.href);
    target.searchParams.set("edit", "1");
    try {
      const response = await fetch(target.href, { method: "HEAD", cache: "no-store" });
      if (response.status === 404) {
        showCommandMessage(`The dictionary note “${link.textContent.trim()}” is not published yet. Its stub is generated after the linked Markdown reaches the repository.`);
        return;
      }
      if (!response.ok) throw new Error(`The note check returned ${response.status}.`);
    } catch (error) {
      console.error("Could not check the internal-link target:", error);
      showCommandMessage(`Could not open this dictionary note. ${error.message}`);
      return;
    }
    location.assign(target.href);
  }

  async function openDictionaryEntryEditor(term) {
    const slug = slugify(term);
    if (!slug) return;
    const target = new URL(`${root.dataset.dictionaryPath}${slug}/`, document.baseURI);
    const link = document.createElement("a");
    link.href = target.href;
    link.textContent = term;
    await openWikiLinkEditor(link);
  }

  document.addEventListener("click", (event) => {
    if (!event.altKey || event.button !== 0) return;
    const link = event.target instanceof Element ? event.target.closest("a.wiki-link") : null;
    if (!link) return;
    event.preventDefault();
    void openWikiLinkEditor(link);
  });

  function linkifyNotes(article) {
    if (!article) return;
    const pattern = /\[\[([^[\]]+)\]\]/gu;
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest("a, code, pre, script, style")) return NodeFilter.FILTER_REJECT;
        return node.textContent.includes("[[") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const node of textNodes) {
      const fragment = document.createDocumentFragment();
      let last = 0;
      for (const match of node.textContent.matchAll(pattern)) {
        const start = match.index;
        if (start > 0 && node.textContent[start - 1] === "!") continue;
        const [target, alias] = match[1].split("|", 2);
        const term = target.split("#", 1)[0].trim();
        const label = (alias || term).trim();
        if (!term) continue;
        fragment.append(document.createTextNode(node.textContent.slice(last, start)));
        const link = document.createElement("a");
        link.className = "wiki-link";
        link.href = new URL(`${root.dataset.dictionaryPath}${slugify(term)}/`, document.baseURI).href;
        link.textContent = label;
        fragment.append(link);
        last = start + match[0].length;
      }
      if (last > 0) {
        fragment.append(document.createTextNode(node.textContent.slice(last)));
        node.replaceWith(fragment);
      }
    }
  }

  for (const article of articles) linkifyNotes(article);

  function markdownTitle(source) {
    const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u)?.[1] || "";
    const title = frontmatter.match(/^title:\s*(?:"([^"]*)"|'([^']*)'|(.+))\s*$/mu);
    return title ? (title[1] || title[2] || title[3]).trim() : "";
  }

  function renderEditorPreview(source) {
    if (!editorPreview || !editorRuntime) return;
    editorPreview.innerHTML = editorRuntime.renderMarkdown(source);
    linkifyNotes(editorPreview);
    if (editorTitle) editorTitle.textContent = markdownTitle(source) || defaultNoteTitle || "Untitled note";
  }

  function applyDraftToPage(source) {
    if (!noteContent || !editorRuntime) return;
    noteContent.innerHTML = editorRuntime.renderMarkdown(source);
    linkifyNotes(noteContent);
    const title = markdownTitle(source);
    if (noteTitle) noteTitle.textContent = title || defaultNoteTitle;
    if (noteTitle) document.title = `${title || defaultNoteTitle} · pascowl`;
  }

  function setDraftStatus(state, label) {
    draftState = state;
    for (const badge of [noteSyncStatus, editorSyncStatus]) {
      if (!badge) continue;
      badge.dataset.state = state;
      badge.textContent = label;
    }
  }

  async function updateDesktopGitStatus() {
    if (!isDesktop || !desktopGitStatus || !sourcePath) return;
    try {
      const result = await desktopApi.invoke("note_git_status", { path: sourcePath });
      desktopGitStatus.textContent = result.summary;
      desktopGitStatus.dataset.state = result.changed ? "local" : "published";
    } catch (error) {
      console.error("Could not read local Git status:", error);
      desktopGitStatus.textContent = "Git status unavailable";
      desktopGitStatus.dataset.state = "error";
    }
  }

  async function saveDesktopNote() {
    if (!isDesktop || !editorInput || !sourcePath) return false;
    try {
      await desktopApi.invoke("save_markdown", {
        path: sourcePath,
        content: editorInput.value,
      });
      setDraftStatus("local", "Saved locally · Uncommitted");
      setEditorStatus("Saved to the local repository. Commit the note when ready.", "local");
      await updateDesktopGitStatus();
      return true;
    } catch (error) {
      console.error("Could not save the local Markdown note:", error);
      setDraftStatus("error", "Local save failed");
      setEditorStatus(`Could not save this note. ${String(error)}`, "error");
      return false;
    }
  }

  async function commitDesktopNote(closeAfterCommit = false) {
    if (!isDesktop || !editorInput || !sourcePath) return;
    const saved = await persistDraftNow();
    if (!saved) return;
    const title = noteTitle?.textContent || "Markdown note";
    const message = desktopCommitMessage?.value.trim() || `Update ${title}`;
    if (desktopCommitButton) desktopCommitButton.disabled = true;
    try {
      const commit = await desktopApi.invoke("commit_markdown", {
        path: sourcePath,
        message,
      });
      publishedMarkdown = editorInput.value;
      applyDraftToPage(editorInput.value);
      setDraftStatus("committed", "Committed locally · Not pushed");
      setEditorStatus(`Commit ${commit} created locally. Push separately when ready.`, "committed");
      await updateDesktopGitStatus();
      if (closeAfterCommit) closeEditor(true);
    } catch (error) {
      console.error("Could not commit the local Markdown note:", error);
      setDraftStatus("error", "Commit failed");
      setEditorStatus(`Could not commit this note. ${String(error)}`, "error");
    } finally {
      if (desktopCommitButton) desktopCommitButton.disabled = false;
    }
  }

  async function pushDesktopChanges() {
    if (!isDesktop) return;
    if (desktopPushButton) desktopPushButton.disabled = true;
    try {
      const message = await desktopApi.invoke("push_changes");
      setDraftStatus("pushed", "Pushed to remote");
      setEditorStatus(message, "synced");
    } catch (error) {
      console.error("Could not push local commits:", error);
      setDraftStatus("error", "Push failed");
      setEditorStatus(`Could not push local commits. ${String(error)}`, "error");
    } finally {
      if (desktopPushButton) desktopPushButton.disabled = false;
    }
  }

  function setEditorValue(value) {
    editorInput.value = value;
    suppressEditorChanges = true;
    editorInstance?.setValue(value);
    suppressEditorChanges = false;
    renderEditorPreview(value);
  }

  async function getSearchIndex() {
    if (!searchIndex) {
      const response = await fetch(new URL(root.dataset.searchIndex, document.baseURI));
      if (!response.ok) throw new Error(`Search index request failed (${response.status})`);
      searchIndex = await response.json();
    }
    return searchIndex;
  }

  function rankSearchResults(index, query) {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const terms = normalizedQuery.split(/\s+/u).filter(Boolean);

    return index.map((item, indexPosition) => {
      const title = item.title.toLocaleLowerCase();
      const searchable = `${item.title} ${item.searchable} ${item.section}`.toLocaleLowerCase();
      const matchingTitleTerms = terms.filter((term) => title.includes(term)).length;
      const matchingTerms = terms.filter((term) => searchable.includes(term)).length;
      let score = 0;

      if (title === normalizedQuery) score = 1000;
      else if (title.startsWith(normalizedQuery)) score = 800;
      else if (title.includes(normalizedQuery)) score = 600;
      else if (matchingTitleTerms === terms.length) score = 500 + matchingTitleTerms;
      else if (searchable.includes(normalizedQuery)) score = 300;
      else if (matchingTerms) score = 100 + matchingTerms;

      return { item, score, indexPosition };
    }).filter((result) => result.score > 0)
      .sort((left, right) =>
        right.score - left.score ||
        left.item.title.localeCompare(right.item.title) ||
        left.indexPosition - right.indexPosition,
      )
      .map((result) => result.item);
  }

  function setEditorStatus(message, state = "") {
    if (!editorStatus) return;
    editorStatus.textContent = message;
    editorStatus.dataset.state = state;
  }

  function setAuthState(state, label) {
    if (!authControl || !authLabel) return;
    authControl.dataset.authState = state;
    authLabel.textContent = label;
    authControl.disabled = state === "unavailable";
    authControl.setAttribute("aria-label", label);
    authControl.title = state === "signed-in"
      ? "Sign out of Pascowl"
      : state === "unavailable"
        ? "The editor service has not been configured"
        : "Sign in with GitHub";
  }

  async function apiRequest(path, { method = "GET", token = "", body } = {}) {
    if (!apiBase) throw new Error("The cloud editor has not been configured yet.");
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (body !== undefined) headers.set("Content-Type", "application/json");
    const response = await fetch(new URL(path, `${apiBase}/`), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
    });
    let result;
    try {
      result = await response.json();
    } catch {
      result = {};
    }
    if (!response.ok) {
      const error = new Error(result.error || `Editor service request failed (${response.status}).`);
      error.status = response.status;
      error.payload = result;
      throw error;
    }
    return result;
  }

  function localDraftKey(token = draftToken) {
    return `pascowl:markdown-draft:${token || sourcePath}`;
  }

  function saveLocalDraft() {
    if (!editorInput || !sourcePath) return;
    const draft = JSON.stringify({
      path: sourcePath,
      content: editorInput.value,
      baseSha: draftBaseSha,
      syncState: draftState,
      updatedAt: Date.now(),
    });
    localStorage.setItem(localDraftKey(), draft);
    if (draftToken) localStorage.setItem(localDraftKey(""), draft);
  }

  function readLocalDraft(token = draftToken) {
    const value = localStorage.getItem(localDraftKey(token));
    if (!value) return null;
    try {
      const draft = JSON.parse(value);
      return draft.path === sourcePath && typeof draft.content === "string" ? draft : null;
    } catch (error) {
      console.error("Could not read the local draft:", error);
      return null;
    }
  }

  function recoveryUrl(token = draftToken) {
    if (!token) return "";
    return `${location.origin}${location.pathname}${location.search}#draft=${encodeURIComponent(token)}`;
  }

  function setDraftToken(token) {
    draftToken = token;
    if (!token) return;
    const params = new URLSearchParams(location.hash.slice(1));
    params.delete("session");
    params.set("draft", token);
    history.replaceState(null, "", `${location.pathname}${location.search}#${params.toString()}`);
    if (draftLinkActions && draftLinkValue) {
      draftLinkValue.value = recoveryUrl(token);
      draftLinkActions.hidden = false;
    }
  }

  async function syncDraftOnce() {
    if (!editorInput || !sourcePath) return false;
    setDraftStatus("local", "Local draft · This browser");
    saveLocalDraft();
    if (!apiBase) {
      setEditorStatus("Saved on this device only. Cloud draft sync is not configured.", "local");
      return false;
    }
    try {
      const result = draftToken
        ? await apiRequest("/api/draft", {
          method: "PUT",
          token: draftToken,
          body: { path: sourcePath, content: editorInput.value },
        })
        : await apiRequest("/api/draft", {
          method: "POST",
          body: { path: sourcePath, content: editorInput.value },
        });
      draftBaseSha = result.baseSha || draftBaseSha;
      if (!draftToken && result.token) setDraftToken(result.token);
      setDraftStatus("cloud", "Cloud draft synced");
      saveLocalDraft();
      setEditorStatus("Draft synced. Copy its private recovery link to open it on another device.", "synced");
      return true;
    } catch (error) {
      console.error("Draft sync failed:", error);
      setDraftStatus("error", "Sync error · Local copy safe");
      saveLocalDraft();
      const detail = error.status === 409
        ? "The published note changed. Your text is safe on this device; reload before syncing."
        : `Cloud sync failed. Your draft is still saved on this device. ${error.message}`;
      setEditorStatus(detail, "local");
      return false;
    }
  }

  function queueDraftSync() {
    draftSyncQueue = draftSyncQueue.then(syncDraftOnce, syncDraftOnce);
    return draftSyncQueue;
  }

  async function persistDraftNow() {
    clearTimeout(draftSyncTimer);
    if (isDesktop) return saveDesktopNote();
    return queueDraftSync();
  }

  function scheduleDraftSync() {
    if (isDesktop) {
      setDraftStatus("local", "Unsaved · Local repository");
      setEditorStatus("Saving to the local repository…", "local");
      clearTimeout(draftSyncTimer);
      draftSyncTimer = setTimeout(() => {
        void saveDesktopNote();
      }, 700);
      return;
    }
    setDraftStatus("local", "Local draft · This browser");
    saveLocalDraft();
    setEditorStatus("Saving draft…", "local");
    clearTimeout(draftSyncTimer);
    draftSyncTimer = setTimeout(() => {
      queueDraftSync();
    }, 700);
  }

  function finishAuthRedirect() {
    const query = new URLSearchParams(location.search);
    const result = query.get("github");
    const fragment = new URLSearchParams(location.hash.slice(1));
    const returnedSession = fragment.get("session");
    if (returnedSession) {
      sessionId = returnedSession;
      sessionStorage.setItem(sessionStorageKey, sessionId);
    }
    if (!result) return;

    const returnTo = sessionStorage.getItem(authReturnKey);
    sessionStorage.removeItem(authReturnKey);
    if (returnTo && new URL(returnTo, location.origin).origin === location.origin) {
      history.replaceState(null, "", returnTo);
    } else {
      query.delete("github");
      const cleanHash = new URLSearchParams(location.hash.slice(1));
      cleanHash.delete("session");
      history.replaceState(null, "", `${location.pathname}${query.size ? `?${query}` : ""}${cleanHash.size ? `#${cleanHash}` : ""}`);
    }
    if (result === "denied") {
      setEditorStatus("GitHub did not authorize this save. Your draft is still available.");
    } else if (result === "failed") {
      setEditorStatus("GitHub sign-in did not finish. Your draft is still available.");
    } else {
      setEditorStatus("Signed in. Your draft is still available.");
    }
  }

  async function updateAuthStatus() {
    if (!authControl) return;
    if (!apiBase) {
      setAuthState("unavailable", "Editor not configured");
      return;
    }
    if (!sessionId) {
      setAuthState("signed-out", "Sign in with GitHub");
      return;
    }
    try {
      const result = await apiRequest("/api/auth/status", { token: sessionId });
      setAuthState("signed-in", `${result.username} · Sign out`);
    } catch (error) {
      sessionStorage.removeItem(sessionStorageKey);
      sessionId = "";
      setAuthState("signed-out", "Sign in with GitHub");
      if (error.status !== 401) console.error("GitHub session check failed:", error);
    }
  }

  async function beginGitHubLogin() {
    if (!apiBase) {
      setEditorStatus("The cloud editor is not configured yet. Your local draft is unchanged.");
      return;
    }
    if (editorOverlay && !editorOverlay.hidden) await persistDraftNow();
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    sessionStorage.setItem(authReturnKey, returnTo);
    const authReturn = `${location.pathname}${location.search}`;
    location.assign(`${apiBase}/auth/login?return=${encodeURIComponent(authReturn)}`);
  }

  function setEditorView(view) {
    if (!editorWorkspace) return;
    editorWorkspace.dataset.view = view;
    const readingPane = editorWorkspace.querySelector(".editor-reading-pane");
    if (readingPane) readingPane.hidden = view !== "reading";
    if (editorViewToggle) {
      editorViewToggle.textContent = view === "source" ? "Reading view" : "Source view";
      editorViewToggle.setAttribute("aria-label", `Switch to ${view === "source" ? "reading" : "source"} view`);
      editorViewToggle.setAttribute("aria-pressed", String(view === "reading"));
    }
  }

  function toggleEditorView() {
    if (!editorWorkspace) return;
    const view = editorWorkspace.dataset.view === "source" ? "reading" : "source";
    setEditorView(view);
    if (view === "source") editorInstance?.focus();
    else editorWorkspace.querySelector(".editor-preview-scroll")?.focus();
  }

  async function signOut() {
    try {
      if (sessionId) await apiRequest("/api/auth/logout", { method: "POST", token: sessionId, body: {} });
    } catch (error) {
      console.error("GitHub sign-out failed:", error);
    } finally {
      sessionStorage.removeItem(sessionStorageKey);
      sessionId = "";
      setAuthState("signed-out", "Sign in with GitHub");
      setEditorStatus("Signed out. Your recovery link and draft are unchanged.");
    }
  }

  async function openEditor(recover = false) {
    if (!editorOverlay || !editorInput || !sourcePath) {
      showCommandMessage("This page has no editable Markdown source.");
      return;
    }
    if (!editorInstance) {
      showCommandMessage("The Markdown editor could not start. Reload the page and check the browser console.");
      return;
    }
    editorOverlay.hidden = false;
    document.body.dataset.editMode = "true";
    setEditorView("source");

    if (isDesktop) {
      try {
        editorInput.value = await desktopApi.invoke("read_markdown", { path: sourcePath });
        publishedMarkdown = editorInput.value;
        draftBaseSha = "";
        applyDraftToPage(editorInput.value);
        setDraftStatus("published", "Local repository");
        setEditorStatus("Loaded from the local repository. Changes save automatically; commit or push when ready.");
        if (desktopCommitMessage) {
          desktopCommitMessage.value = `Update ${noteTitle?.textContent || "Markdown note"}`;
        }
        await updateDesktopGitStatus();
      } catch (error) {
        console.error("Could not load the local Markdown note:", error);
        editorOverlay.hidden = true;
        delete document.body.dataset.editMode;
        showCommandMessage(`Could not load this note from the local repository. ${String(error)}`);
        return;
      }
    } else if (recover && draftToken) {
      try {
        const draft = await apiRequest("/api/draft", { token: draftToken });
        if (draft.path !== sourcePath) throw new Error("This recovery link belongs to a different note.");
        editorInput.value = draft.content;
        draftBaseSha = draft.baseSha;
        setDraftStatus("cloud", "Cloud draft recovered");
        if (draftLinkActions && draftLinkValue) {
          draftLinkValue.value = recoveryUrl();
          draftLinkActions.hidden = false;
        }
        setEditorStatus("Recovered cloud draft. Changes continue syncing automatically.", "synced");
      } catch (error) {
        console.error("Draft recovery failed:", error);
        const local = readLocalDraft();
        if (local) {
          editorInput.value = local.content;
          draftBaseSha = local.baseSha || "";
          setDraftStatus(local.syncState || "local", "Local draft recovered");
        }
        setEditorStatus(`${error.message} Any local copy is still available.`, "local");
      }
    } else {
      if (apiBase) {
        try {
          const latest = await apiRequest(`/api/source?path=${encodeURIComponent(sourcePath)}`);
          editorInput.value = latest.content;
          draftBaseSha = latest.baseSha;
          publishedMarkdown = latest.content;
          applyDraftToPage(latest.content);
          setDraftStatus("published", "Published · GitHub");
        } catch (error) {
          console.error("Could not fetch the latest Markdown source:", error);
          const local = readLocalDraft("");
          if (!local) {
            editorOverlay.hidden = true;
            delete document.body.dataset.editMode;
            showCommandMessage(`Could not load this note's Markdown source. ${error.message}`);
            return;
          }
          editorInput.value = local.content;
          draftBaseSha = local.baseSha || "";
          setDraftStatus("local", "Local draft · This browser");
          setEditorStatus(`Using this device's saved draft. ${error.message}`, "local");
        }
      } else {
        const local = readLocalDraft("");
        if (local) {
          editorInput.value = local.content;
          draftBaseSha = local.baseSha || "";
          setDraftStatus(local.syncState || "local", "Local draft · This browser");
        } else {
          draftBaseSha = "";
          setDraftStatus("published", "Published · GitHub");
        }
      }
      const local = readLocalDraft("");
      if (local && local.content !== editorInput.value) {
        editorInput.value = local.content;
        draftBaseSha = local.baseSha || draftBaseSha;
        setDraftStatus(local.syncState || "local", "Local draft recovered");
        setEditorStatus("Recovered this device’s local draft. Cloud sync will resume when available.", "local");
      } else if (!local) {
        setEditorStatus("Edit the Markdown. Changes are saved as a draft while you type.");
      }
    }
    setEditorValue(editorInput.value);
    editorInstance.focus();
    editorInstance.measure();
  }

  function closeEditor(skipDesktopSave = false) {
    if (!editorOverlay) return;
    if (isDesktop && !skipDesktopSave && editorInput && editorInput.value !== publishedMarkdown) {
      void persistDraftNow().then((saved) => {
        if (saved) closeEditor(true);
      });
      return;
    }
    if (editorInput && editorInput.value !== publishedMarkdown) {
      applyDraftToPage(editorInput.value);
      if (draftState === "published" && !isDesktop) setDraftStatus("local", "Local draft · This browser");
    }
    editorOverlay.hidden = true;
    delete document.body.dataset.editMode;
    setViMode(false);
  }

  function showUsage() {
    const usage = editorRuntime?.readUsage() || {};
    const summary = Object.entries(usage)
      .filter(([, count]) => Number.isSafeInteger(count) && count > 0)
      .sort((left, right) => right[1] - left[1])
      .map(([key, count]) => `${key}: ${count}`)
      .join(" · ");
    const message = summary
      ? `Vim key counts on this device (not synced): ${summary}`
      : "No Vim key usage recorded on this device yet.";
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  }

  function clearUsage() {
    if (editorRuntime) localStorage.removeItem(editorRuntime.usageStorageKey);
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus("Local Vim key usage counts cleared.");
    else showCommandMessage("Local Vim key usage counts cleared.");
  }

  function downloadMarkdown() {
    if (!editorInput) return;
    const blob = new Blob([editorInput.value], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = sourcePath.split("/").pop() || "note.md";
    link.click();
    URL.revokeObjectURL(url);
    setEditorStatus("Markdown downloaded to this device.");
  }

  paletteCommands = [
    { id: "toggle-view", title: "Toggle reading / source view", detail: "Switch between the rendered note and Markdown source." },
    { id: "line-length", title: "Toggle readable line length", detail: "Change the note reading column width." },
    { id: "theme-amber", title: "Colour scheme: Default Amber", detail: "Warm amber phosphor." },
    { id: "theme-ibm", title: "Colour scheme: C:\\ IBM DOS", detail: "Cool blue monochrome phosphor." },
    { id: "theme-green", title: "Colour scheme: Default Green", detail: "Classic green phosphor." },
    { id: "mode-dark", title: "Appearance: Dark", detail: "Use the dark version of the current colour scheme." },
    { id: "mode-light", title: "Appearance: Light", detail: "Use the light version of the current colour scheme." },
    { id: "save-draft", title: "Save draft", detail: "Sync a cloud draft when configured; otherwise keep it in this browser." },
    { id: "save-close", title: "Save and close (:wq)", detail: "Request a GitHub commit if signed in as pascowl." },
    { id: "download", title: "Download Markdown", detail: "Export this note to a .md file." },
  ];

  function renderPaletteCommands(filter = "") {
    if (!commandPaletteList) return;
    const query = filter.toLocaleLowerCase();
    const matches = paletteCommands.filter((command) =>
      `${command.title} ${command.detail}`.toLocaleLowerCase().includes(query),
    );
    paletteVisibleCommands = matches;
    paletteSelection = Math.max(0, Math.min(paletteSelection, matches.length - 1));
    commandPaletteList.replaceChildren();
    for (const [index, command] of matches.entries()) {
      const option = document.createElement("button");
      option.className = "command-palette-item";
      option.type = "button";
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(index === paletteSelection));
      const title = document.createElement("span");
      title.textContent = command.title;
      const detail = document.createElement("small");
      detail.textContent = command.id === "line-length"
        ? `Currently ${root.dataset.readableLineLength === "false" ? "off" : "on"} · Toggle the note column width.`
        : command.detail;
      option.append(title, detail);
      option.addEventListener("click", () => runPaletteCommand(command.id));
      commandPaletteList.append(option);
    }
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.className = "command-palette-hint";
      empty.textContent = "No matching commands.";
      commandPaletteList.append(empty);
    }
  }

  function openCommandPalette() {
    if (!commandPalette || !commandPaletteInput) return;
    commandPalette.hidden = false;
    paletteSelection = 0;
    commandPaletteInput.value = "";
    renderPaletteCommands();
    commandPaletteInput.focus();
  }

  function closeCommandPalette() {
    if (!commandPalette) return;
    commandPalette.hidden = true;
    if (editorOverlay && !editorOverlay.hidden) {
      if (editorWorkspace?.dataset.view === "source") editorInstance?.focus();
      else editorViewToggle?.focus();
    }
  }

  function runPaletteCommand(id) {
    closeCommandPalette();
    if (id === "toggle-view") toggleEditorView();
    else if (id === "line-length") {
      const readable = toggleReadableLineLength();
      const message = `Readable line length ${readable ? "enabled" : "disabled"}.`;
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
    } else if (id.startsWith("theme-")) {
      const themeName = id.slice("theme-".length);
      setTheme(themeName);
      const message = `Colour scheme: ${themes[themeName].label}.`;
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
    } else if (id.startsWith("mode-")) {
      applyModeCommand(id.slice("mode-".length));
    } else if (id === "save-draft") persistDraftNow();
    else if (id === "save-close") saveAndQuit();
    else if (id === "download") downloadMarkdown();
  }

  commandPaletteInput?.addEventListener("input", () => {
    paletteSelection = 0;
    renderPaletteCommands(commandPaletteInput.value);
  });

  async function saveAndQuit() {
    if (!editorOverlay || editorOverlay.hidden) {
      showCommandMessage("Type :vi first to edit this page.");
      return;
    }
    if (isDesktop) {
      await commitDesktopNote(true);
      return;
    }
    if (!apiBase) {
      setDraftStatus("local", "Local draft · This browser");
      saveLocalDraft();
      applyDraftToPage(editorInput.value);
      closeEditor();
      showCommandMessage("Saved as a local draft in this browser. It is not on GitHub; use :download to export it.");
      return;
    }
    const synced = await persistDraftNow();
    if (!synced) {
      setEditorStatus("Could not sync the draft. It remains saved on this device; no GitHub save was attempted.", "local");
      return;
    }
    if (!sessionId) {
      setEditorStatus("Draft synced. Sign in as pascowl to commit it.");
      await beginGitHubLogin();
      return;
    }
    try {
      const result = await apiRequest("/api/commit", {
        method: "POST",
        token: sessionId,
        body: { draftToken },
      });
      const commitText = result.unchanged
        ? "No changes to commit."
        : `Saved to GitHub (${result.sha.slice(0, 7)}). The site will update after Pages deploys.`;
      draftBaseSha = result.fileSha || draftBaseSha;
      if (result.unchanged) {
        setDraftStatus("published", "Published · GitHub");
      } else {
        publishedMarkdown = editorInput.value;
        applyDraftToPage(editorInput.value);
        setDraftStatus("pushed", "Saved to GitHub · Pages rebuilding");
      }
      saveLocalDraft();
      showCommandMessage(`${commitText} Your recovery draft is kept.`);
      closeEditor();
    } catch (error) {
      if (error.status === 401) {
        sessionStorage.removeItem(sessionStorageKey);
        sessionId = "";
        setAuthState("signed-out", "Sign in with GitHub");
        setDraftStatus("cloud", "Cloud draft · Sign-in needed");
        setEditorStatus("Draft synced but GitHub sign-in expired. Sign in again; the draft is safe.");
      } else {
        setDraftStatus("error", "Commit failed · Draft safe");
        saveLocalDraft();
        setEditorStatus(`GitHub did not save the note. Your synced draft is safe. ${error.message}`, "local");
      }
    }
  }

  if (editorPrivacy && !apiBase && !isDesktop) {
    editorPrivacy.textContent = "Drafts stay in this browser only until cloud sync is configured. Use :download to export a Markdown copy.";
  }

  if (editorRuntime && editorHost && editorInput) {
    try {
      editorInstance = editorRuntime.createEditor(editorHost, editorInput.value, {
        onChange(content) {
          editorInput.value = content;
          renderEditorPreview(content);
          if (!suppressEditorChanges) scheduleDraftSync();
        },
        onModeChange(label, mode) {
          if (editorMode) {
            editorMode.textContent = label;
            editorMode.dataset.mode = mode;
            editorMode.setAttribute("aria-label", `${label.replace(/-/gu, "").toLocaleLowerCase()} mode. Tap to toggle.`);
          }
        },
        write: () => persistDraftNow(),
        writeQuit: saveAndQuit,
        quit: closeEditor,
        usage: showUsage,
        clearUsage,
        download: downloadMarkdown,
        colorscheme: applyThemeCommand,
        mode: applyModeCommand,
        readable() {
          const readable = toggleReadableLineLength();
          setEditorStatus(`Readable line length ${readable ? "enabled" : "disabled"}.`);
        },
        commands: openCommandPalette,
      });
      renderEditorPreview(editorInput.value);
    } catch (error) {
      console.error("Could not start the Markdown editor:", error);
      setEditorStatus("The Markdown editor could not start. Reload the page and check the browser console.");
    }
  }

  finishAuthRedirect();
  draftToken = isDesktop ? "" : new URLSearchParams(location.hash.slice(1)).get("draft") || "";
  const savedDraft = isDesktop ? null : readLocalDraft("");
  if (savedDraft && editorInput) {
    editorInput.value = savedDraft.content;
    draftBaseSha = savedDraft.baseSha || "";
    applyDraftToPage(savedDraft.content);
    const savedState = ["cloud", "pushed", "error", "local"].includes(savedDraft.syncState)
      ? savedDraft.syncState
      : "local";
    if (savedState === "pushed" && savedDraft.content === publishedMarkdown) {
      setDraftStatus("published", "Published · GitHub");
      saveLocalDraft();
    } else {
      const savedLabels = {
        cloud: "Cloud draft",
        pushed: "Saved to GitHub · Pages rebuilding",
        error: "Sync error · Local copy safe",
        local: "Local draft · This browser",
      };
      setDraftStatus(savedState, savedLabels[savedState]);
    }
  }
  updateAuthStatus();

  authControl?.addEventListener("click", () => {
    if (authControl.dataset.authState === "signed-in") signOut();
    else beginGitHubLogin();
  });

  noteEditButton?.addEventListener("click", () => openEditor());
  editorViewToggle?.addEventListener("click", toggleEditorView);
  readableToggle?.addEventListener("click", () => {
    const enabled = toggleReadableLineLength();
    const message = `Readable line length ${enabled ? "enabled" : "disabled"}.`;
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  });
  editorCommandForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const command = editorCommandInput.value.trim().toLocaleLowerCase();
    editorCommandInput.value = "";
    if (command === ":wq" || command === ":x") saveAndQuit();
    else if (command === ":w") persistDraftNow();
    else if (command === ":q") closeEditor();
    else if (command === ":commit") {
      if (isDesktop) commitDesktopNote();
      else setEditorStatus("Local Git commits are available in the desktop app.");
    } else if (command === ":push") {
      if (isDesktop) pushDesktopChanges();
      else setEditorStatus("Git push is available in the desktop app.");
    }
    else if (command === ":usage") showUsage();
    else if (command === ":usage-clear") clearUsage();
    else if (command === ":download") downloadMarkdown();
    else if (command === ":commands" || command === ":palette") openCommandPalette();
    else if (command === ":readable") {
      const readable = toggleReadableLineLength();
      setEditorStatus(`Readable line length ${readable ? "enabled" : "disabled"}.`);
    } else if (command.startsWith(":colorscheme ") || command.startsWith(":theme ")) {
      applyThemeCommand(command.replace(/^:(?:colorscheme|theme)\s+/u, ""));
    } else {
      setEditorStatus("Use :w, :wq, :q, :commit, :push, :colorscheme amber|ibm|green, :readable, :commands, :usage, or :download.");
    }
  });

  document.querySelector("#editor-close")?.addEventListener("click", closeEditor);
  editorMode?.addEventListener("click", () => editorInstance?.toggleMode());
  desktopCommitButton?.addEventListener("click", () => commitDesktopNote());
  desktopPushButton?.addEventListener("click", pushDesktopChanges);
  draftLinkButton?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(recoveryUrl());
      setEditorStatus("Private recovery link copied. Anyone with it can read and edit this draft.", "synced");
    } catch (error) {
      console.error("Could not copy the recovery link:", error);
      draftLinkValue?.focus();
      draftLinkValue?.select();
      setEditorStatus("Copy failed. Select and copy the recovery link; keep it private.", "local");
    }
  });

  const openLinkedNoteForEditing = new URL(location.href).searchParams.get("edit") === "1";
  if (openLinkedNoteForEditing) {
    const target = new URL(location.href);
    target.searchParams.delete("edit");
    history.replaceState(null, "", `${target.pathname}${target.search}${target.hash}`);
    openEditor(Boolean(draftToken));
  } else if (draftToken) {
    openEditor(true);
  }

  function showCommandMessage(message) {
    if (!commandOutput) {
      status.textContent = message;
      status.classList.add("is-visible");
      return;
    }
    const paragraph = document.createElement("p");
    paragraph.className = "terminal-message";
    paragraph.textContent = message;
    commandOutput.replaceChildren(paragraph);
    commandOutput.hidden = false;
    commandInput?.setAttribute("aria-expanded", "true");
  }

  function applyModeCommand(value = "") {
    const requestedMode = value.trim().toLocaleLowerCase();
    const mode = requestedMode || (root.dataset.mode === "light" ? "dark" : "light");
    if (!setMode(mode)) {
      const message = "Use :mode system, :mode light, or :mode dark.";
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
      return;
    }
    const message = mode === "system"
      ? `Following system colour preference (${root.dataset.mode} mode).`
      : `${mode[0].toLocaleUpperCase()}${mode.slice(1)} mode enabled.`;
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  }

  function applyThemeCommand(value) {
    const normalized = value.trim().toLocaleLowerCase();
    if (normalized === "light" || normalized === "dark") {
      applyModeCommand(normalized);
      return;
    }
    const schemes = {
      amber: "amber",
      "default amber": "amber",
      "default-amber": "amber",
      "c:\\ ibm dos": "ibm",
      "ibm dos": "ibm",
      ibm: "ibm",
      green: "green",
      "default green": "green",
      "default-green": "green",
    };
    const themeName = schemes[normalized];
    if (!themeName) {
      const message = "Use :colorscheme amber|ibm|green, or :mode system|light|dark.";
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
      return;
    }
    setTheme(themeName);
    const message = `Colour scheme: ${themes[themeName].label}.`;
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  }

  async function runCommand(value) {
    const query = value.trim();
    if (commandOutput) {
      commandOutput.replaceChildren();
      commandOutput.hidden = true;
      commandInput?.setAttribute("aria-expanded", "false");
    }
    if (!query) return;

    const command = query.toLocaleLowerCase();
    if (command === ":help" || command === "help") {
      showCommandMessage("Search notes or use :courses, :dictionary, or :vi. Use :mode system|light|dark and :colorscheme amber|ibm|green. In the editor, Ctrl+E toggles reading/source and Ctrl+P opens commands.");
      return;
    }
    const modeCommand = command.match(/^:mode(?:\s+(.+))?$/u);
    if (modeCommand) {
      applyModeCommand(modeCommand[1] || "");
      return;
    }
    if (command === ":light" || command === ":dark") {
      applyModeCommand(command.slice(1));
      return;
    }
    const themeCommand = command.match(/^:(?:colorscheme|theme)\s+(.+)$/u);
    if (themeCommand) {
      applyThemeCommand(themeCommand[1]);
      return;
    }
    if (command === ":colorscheme" || command === ":theme") {
      showCommandMessage("Use :colorscheme amber|ibm|green, or :mode system|light|dark.");
      return;
    }
    if (command === ":commands" || command === ":palette") {
      openCommandPalette();
      return;
    }
    if (command === ":readable") {
      const readable = toggleReadableLineLength();
      showCommandMessage(`Readable line length ${readable ? "enabled" : "disabled"}.`);
      return;
    }
    if (command === ":courses") {
      window.location.assign(new URL(root.dataset.coursesPath, document.baseURI));
      return;
    }
    if (command === ":dictionary") {
      window.location.assign(new URL(root.dataset.dictionaryPath, document.baseURI));
      return;
    }
    if (command === ":vi") {
      openEditor();
      return;
    }
    if (command === ":wq" || command === ":x") {
      saveAndQuit();
      return;
    }
    if (command === ":w") {
      persistDraftNow();
      return;
    }
    if (command === ":q") {
      closeEditor();
      return;
    }
    if (command === ":login") {
      beginGitHubLogin();
      return;
    }
    if (command === ":logout") {
      signOut();
      return;
    }
    if (command === ":normal") {
      setViMode(false);
      showCommandMessage("Vim-style navigation disabled.");
      return;
    }
    if (command === ":write") {
      persistDraftNow();
      return;
    }
    if (command === ":usage") {
      showUsage();
      return;
    }
    if (command === ":usage-clear") {
      clearUsage();
      return;
    }
    if (command.startsWith(":")) {
      showCommandMessage("Unknown command. Type :help to see available commands, or search for a word or phrase.");
      return;
    }

    try {
      const index = await getSearchIndex();
      const matches = rankSearchResults(index, command).slice(0, 8);

      if (!matches.length) {
        showCommandMessage(`No published notes found for “${query}”.`);
        return;
      }

      const list = document.createElement("ul");
      list.className = "terminal-results";
      for (const item of matches) {
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.className = "terminal-result";
        link.href = item.url;
        const title = document.createElement("span");
        title.textContent = item.title;
        const section = document.createElement("small");
        section.textContent = item.section;
        link.append(title, section);
        row.append(link);
        list.append(row);
      }
      commandOutput.replaceChildren(list);
      commandOutput.hidden = false;
      commandInput?.setAttribute("aria-expanded", "true");
    } catch (error) {
      console.error("Command search failed:", error);
      showCommandMessage("Search is temporarily unavailable. Please try again.");
    }
  }

  let commandSuggestionRequest = 0;
  commandForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = commandInput.value;
    commandInput.value = "";
    commandSuggestionRequest += 1;
    runCommand(value);
  });

  function hideCommandSuggestions() {
    if (!commandOutput) return;
    commandOutput.replaceChildren();
    commandOutput.hidden = true;
    commandInput?.setAttribute("aria-expanded", "false");
  }

  function showCommandSuggestions(matches) {
    if (!commandOutput) return;
    if (!matches.length) {
      const message = document.createElement("p");
      message.className = "terminal-message";
      message.textContent = "No matching notes.";
      commandOutput.replaceChildren(message);
      commandOutput.hidden = false;
      commandInput?.setAttribute("aria-expanded", "true");
      return;
    }

    const list = document.createElement("ul");
    list.className = "terminal-results";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Note suggestions");
    matches.slice(0, 8).forEach((item, index) => {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.className = "terminal-result";
      link.href = item.url;
      link.setAttribute("role", "option");
      if (index === 0) link.dataset.bestMatch = "true";
      const title = document.createElement("span");
      title.textContent = item.title;
      const section = document.createElement("small");
      section.textContent = index === 0 ? `Best match · ${item.section}` : item.section;
      link.append(title, section);
      row.append(link);
      list.append(row);
    });
    commandOutput.replaceChildren(list);
    commandOutput.hidden = false;
    commandInput?.setAttribute("aria-expanded", "true");
  }

  commandInput?.addEventListener("input", async () => {
    const query = commandInput.value.trim();
    const request = ++commandSuggestionRequest;
    if (!query || query.startsWith(":")) {
      hideCommandSuggestions();
      return;
    }
    try {
      const index = await getSearchIndex();
      if (request !== commandSuggestionRequest) return;
      showCommandSuggestions(rankSearchResults(index, query));
    } catch (error) {
      if (request !== commandSuggestionRequest) return;
      console.error("Home search suggestions failed:", error);
      showCommandMessage("Search suggestions are temporarily unavailable.");
    }
  });

  commandInput?.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && commandOutput && !commandOutput.hidden) {
      event.preventDefault();
      hideCommandSuggestions();
    } else if (event.key === "Tab" && commandOutput && !commandOutput.hidden) {
      const options = [...commandOutput.querySelectorAll(".terminal-result")];
      if (!options.length) return;
      event.preventDefault();
      options[event.shiftKey ? options.length - 1 : 0].focus();
    } else if (event.key === "ArrowDown" && commandOutput && !commandOutput.hidden) {
      event.preventDefault();
      commandOutput.querySelector(".terminal-result")?.focus();
    }
  });

  commandOutput?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      hideCommandSuggestions();
      commandInput?.focus();
      return;
    }
    if (event.key === "Tab") {
      const options = [...commandOutput.querySelectorAll(".terminal-result")];
      const current = options.indexOf(document.activeElement);
      if (current < 0) return;
      const next = current + (event.shiftKey ? -1 : 1);
      if (next >= 0 && next < options.length) {
        event.preventDefault();
        options[next].focus();
      } else if (event.shiftKey && current === 0) {
        event.preventDefault();
        commandInput?.focus();
      }
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const options = [...commandOutput.querySelectorAll(".terminal-result")];
    if (!options.length) return;
    event.preventDefault();
    const current = options.indexOf(document.activeElement);
    const next = event.key === "ArrowDown"
      ? Math.min(options.length - 1, current + 1)
      : current <= 0 ? -1 : current - 1;
    if (next < 0) commandInput?.focus();
    else options[next].focus();
  });

  search?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !search.value.trim().startsWith(":")) return;
    event.preventDefault();
    const command = search.value;
    search.value = "";
    results.hidden = true;
    runCommand(command);
  });

  function showResults(matches) {
    results.replaceChildren();
    for (const item of matches.slice(0, 8)) {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = item.url;
      link.setAttribute("role", "option");
      const title = document.createElement("span");
      title.textContent = item.title;
      const section = document.createElement("small");
      section.textContent = item.section;
      link.append(title, section);
      results.append(link);
    }
    results.hidden = matches.length === 0;
  }

  search?.addEventListener("input", async () => {
    const query = search.value.trim().toLocaleLowerCase();
    if (!query) {
      results.hidden = true;
      return;
    }
    try {
      const index = await getSearchIndex();
      showResults(rankSearchResults(index, query));
    } catch (error) {
      console.error("Search failed:", error);
      results.hidden = true;
    }
  });

  search?.addEventListener("focus", () => results.hidden = true);
  document.addEventListener("click", (event) => {
    if (results && !event.target.closest(".header-tools")) results.hidden = true;
  });

  function setViMode(enabled) {
    viMode = enabled;
    root.dataset.viMode = String(enabled);
    status.textContent = enabled ? "vi mode" : "";
    status.classList.toggle("is-visible", enabled);
  }

  function focusLinks(direction) {
    const links = [...document.querySelectorAll("main a[href]")];
    if (!links.length) return;
    const current = links.indexOf(document.activeElement);
    const next = current < 0
      ? (direction > 0 ? 0 : links.length - 1)
      : Math.max(0, Math.min(links.length - 1, current + direction));
    links[next].focus();
  }

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const editing = target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    if (commandPalette && !commandPalette.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeCommandPalette();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const count = paletteVisibleCommands.length;
        if (count) {
          paletteSelection = (paletteSelection + direction + count) % count;
          renderPaletteCommands(commandPaletteInput?.value || "");
        }
      } else if (event.key === "Enter" && paletteVisibleCommands.length) {
        event.preventDefault();
        runPaletteCommand(paletteVisibleCommands[paletteSelection].id);
      }
      return;
    }

    const editorIsOpen = editorOverlay && !editorOverlay.hidden;
    const editorInNormalMode = editorMode?.dataset.mode === "normal";
    if (event.altKey && (event.key === "Enter" || event.key === "ArrowRight")) {
      const focusedLink = target instanceof Element ? target.closest("a.wiki-link") : null;
      if (focusedLink) {
        event.preventDefault();
        event.stopPropagation();
        openWikiLinkEditor(focusedLink);
        return;
      }
      if (editorIsOpen && editorHost?.contains(target)) {
        const term = editorInstance?.getWikiLinkAtCursor();
        if (term) {
          event.preventDefault();
          event.stopPropagation();
          void openDictionaryEntryEditor(term);
          return;
        }
      }
    }
    if (editorIsOpen && editorHost?.contains(target) &&
        (event.ctrlKey || event.metaKey) &&
        (event.key === "]" || event.code === "BracketRight")) {
      event.preventDefault();
      event.stopPropagation();
      const word = editorInstance?.wrapSelectionAsWikiLink();
      setEditorStatus(word ? `Internal link created: [[${word}]].` : "Select a word or place the cursor in one to create a link.");
      return;
    }
    if (editorIsOpen && editorInNormalMode && (event.ctrlKey || event.metaKey) &&
        event.key.toLocaleLowerCase() === "e") {
      event.preventDefault();
      event.stopPropagation();
      toggleEditorView();
      return;
    }
    if (editorIsOpen && editorInNormalMode && (event.ctrlKey || event.metaKey) &&
        event.key.toLocaleLowerCase() === "p") {
      event.preventDefault();
      event.stopPropagation();
      openCommandPalette();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "s" &&
        editorIsOpen && editorOverlay.contains(target)) {
      event.preventDefault();
      event.stopPropagation();
      persistDraftNow();
      return;
    }
    if (editing || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "Escape" && viMode) {
      setViMode(false);
      lastKeys = "";
      return;
    }

    if (event.key.length === 1) {
      lastKeys = (lastKeys + event.key).slice(-8);
      if (lastKeys.endsWith(":vi")) {
        event.preventDefault();
        openEditor();
        lastKeys = "";
        return;
      }
      if (lastKeys.endsWith(":normal")) {
        event.preventDefault();
        setViMode(false);
        lastKeys = "";
        return;
      }
      if (lastKeys.endsWith(":wq")) {
        event.preventDefault();
        saveAndQuit();
        lastKeys = "";
        return;
      }
      if (lastKeys.endsWith(":login")) {
        event.preventDefault();
        beginGitHubLogin();
        lastKeys = "";
        return;
      }
    }

    if (!viMode) return;
    if (event.key === "/") {
      event.preventDefault();
      search?.focus();
    } else if (event.key === "j") {
      event.preventDefault();
      focusLinks(1);
    } else if (event.key === "k") {
      event.preventDefault();
      focusLinks(-1);
    } else if (event.key === "h") {
      event.preventDefault();
      focusLinks(-1);
    } else if (event.key === "l") {
      event.preventDefault();
      focusLinks(1);
    } else if (event.key === "G") {
      event.preventDefault();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    } else if (lastKeys.endsWith("gg")) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      lastKeys = "";
    }
  }, true);
})();
