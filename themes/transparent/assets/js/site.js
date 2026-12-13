(() => {
  const root = document.documentElement;
  let crtEffectsStarted = false;
  function startRandomCrtEffects() {
    if (root.dataset.theme === "terminator" || crtEffectsStarted) {
      return;
    }
    crtEffectsStarted = true;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    const randomBetween = (minimum, maximum) =>
      Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;

    function schedulePulse(attribute, intervalRange, durationRange, prepare) {
      window.setTimeout(() => {
        if (root.dataset.theme === "terminator") {
          delete root.dataset[attribute];
          schedulePulse(attribute, intervalRange, durationRange, prepare);
          return;
        }
        if (document.visibilityState === "visible" && !reducedMotion.matches) {
          prepare?.();
          root.dataset[attribute] = "true";
          window.setTimeout(() => {
            delete root.dataset[attribute];
            schedulePulse(attribute, intervalRange, durationRange, prepare);
          }, randomBetween(...durationRange));
        } else {
          schedulePulse(attribute, intervalRange, durationRange, prepare);
        }
      }, randomBetween(...intervalRange));
    }

    const prepareGlitch = () => {
      const shift = randomBetween(-3, 3);
      const top = randomBetween(18, 58);
      const bottom = randomBetween(0, 82 - top);
      root.style.setProperty("--crt-glitch-x", `${shift}px`);
      root.style.setProperty("--crt-glitch-shift", `${randomBetween(-2, 2)}px`);
      root.style.setProperty("--crt-glitch-line-a-position", `${randomBetween(12, 86)}%`);
      root.style.setProperty("--crt-glitch-line-b-position", `${randomBetween(12, 86)}%`);
      root.style.setProperty("--crt-glitch-top", `${top}%`);
      root.style.setProperty("--crt-glitch-bottom", `${bottom}%`);
    };

    schedulePulse("crtFlicker", [5000, 18000], [35, 85], () => {
      root.style.setProperty("--crt-flicker-opacity", `${randomBetween(8, 18) / 100}`);
    });
    schedulePulse("crtGlitch", [12000, 38000], [40, 100], prepareGlitch);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        delete root.dataset.crtFlicker;
        delete root.dataset.crtGlitch;
      }
    });
    reducedMotion.addEventListener("change", (event) => {
      if (event.matches) {
        delete root.dataset.crtFlicker;
        delete root.dataset.crtGlitch;
      }
    });
  }

  startRandomCrtEffects();
  const dictionaryPages = new Set(JSON.parse(root.dataset.dictionaryPages || "[]")
    .map((path) => new URL(path, document.baseURI).pathname));
  const homeIndexStatus = document.querySelector("#home-index-status");
  const homeQueryStatus = document.querySelector("#home-query-status");
  const homeStudyStatus = document.querySelector("#home-study-status");
  const homeSessionTopic = document.querySelector("#home-session-topic");
  const homeRecentCount = document.querySelector("#home-recent-count");
  const homeRecentList = document.querySelector("#home-recent-list");
  const homeRecentStatus = document.querySelector("#home-recent-status");
  const homeRecentClear = document.querySelector("#home-recent-clear");
  const recentPagesStorageKey = "pascowl:recent-pages";
  const themeToggle = document.querySelector("#theme-toggle");
  const modeToggle = document.querySelector("#mode-toggle");
  const homeVideoPlayer = document.querySelector("#home-video-player");
  const homeMusicToggle = document.querySelector("#home-music-toggle");
  let homeVideoApiPlayer = null;
  const search = document.querySelector("#site-search");
  const results = document.querySelector("#search-results");
  const commandForm = document.querySelector("#command-form");
  const commandInput = document.querySelector("#command-input");
  const commandOutput = document.querySelector("#command-output");
  const authControl = document.querySelector("#auth-control");
  const authLabel = authControl?.querySelector(".auth-label");
  const editorOverlay = document.querySelector("#editor-overlay");
  const editorInput = document.querySelector("#editor-input");
  const newNoteCourseSelect = document.querySelector("#new-note-course");
  const virtualEntry = (() => {
    const url = new URL(window.location.href);
    const dictionaryTitle = url.searchParams.get("newEntry")?.trim();
    const courseTitle = url.searchParams.get("newNote")?.trim();
    const rootTitle = url.searchParams.get("newFile")?.trim();
    const dictionaryPath = new URL(root.dataset.dictionaryPath, document.baseURI).pathname.replace(/\/+$/u, "");
    const currentPath = window.location.pathname.replace(/\/+$/u, "");
    const homePath = new URL(root.dataset.homePath, document.baseURI).pathname.replace(/\/+$/u, "");
    if (!editorInput) return null;
    let title = "";
    let slug = "";
    let filePath = "";
    let courseName = "";

    if (dictionaryTitle && currentPath === dictionaryPath) {
      title = dictionaryTitle;
      slug = slugify(title);
      filePath = `Content/dictionary/${slug}.md`;
    } else if (rootTitle && currentPath === homePath) {
      title = rootTitle;
      slug = slugify(title);
      filePath = `Content/${slug}.md`;
    } else if (courseTitle && newNoteCourseSelect) {
      const option = [...newNoteCourseSelect.options].find((item) =>
        item.dataset.url && new URL(item.dataset.url, document.baseURI).pathname.replace(/\/+$/u, "") === currentPath,
      );
      if (!option) return null;
      title = courseTitle;
      slug = slugify(title);
      courseName = option.textContent.trim();
      filePath = option.value === "Content"
        ? `Content/${slug}.md`
        : `Content/${option.value.replace(/\/+$/u, "")}/${slug}.md`;
    } else {
      return null;
    }

    const main = document.querySelector("#main-content");
    if (!slug || title.length > 120 || !filePath.startsWith("Content/") || !main) return null;

    const article = document.createElement("article");
    article.className = "note-page";
    const header = document.createElement("header");
    header.className = "note-header";
    const actions = document.createElement("div");
    actions.className = "note-actions";
    const editButton = document.createElement("button");
    editButton.className = "note-edit-button";
    editButton.id = "note-edit-button";
    editButton.type = "button";
    editButton.textContent = "Edit note";
    actions.append(editButton);
    const actionRow = document.createElement("div");
    actionRow.className = "note-header-top";
    actionRow.append(actions);
    const heading = document.createElement("h1");
    heading.textContent = title;
    const pathLabel = document.createElement("p");
    pathLabel.className = "note-file-path";
    pathLabel.id = "note-file-path";
    pathLabel.textContent = filePath;
    header.append(actionRow, heading, pathLabel);
    const content = document.createElement("div");
    content.className = "note-content";
    article.append(header, content);
    main.replaceChildren(article);

    editorInput.value = courseName
      ? `---\ntitle: ${JSON.stringify(title)}\ncourse: ${JSON.stringify(courseName)}\n---\n`
      : dictionaryTitle
        ? `---\ntitle: ${JSON.stringify(title)}\nkind: entry\n---\n`
        : `---\ntitle: ${JSON.stringify(title)}\n---\n`;
    document.body.dataset.sourcePath = filePath;
    document.title = `${title} · pascowl`;
    return { title, slug, sourcePath: filePath, courseName };
  })();
  const notePage = document.querySelector(".note-page");
  const noteContent = notePage?.querySelector(":scope > .note-content");
  const dictionaryShelf = document.querySelector("#dictionary-shelf");
  const dictionaryTableBody = document.querySelector("#dictionary-table-body");
  const dictionaryEmptyState = document.querySelector("#dictionary-empty-state");
  if (editorOverlay) {
    const noteHeader = notePage?.querySelector(":scope > .note-header");
    if (noteHeader) noteHeader.after(editorOverlay);
    else document.querySelector("#main-content")?.append(editorOverlay);
  }
  const editorHost = document.querySelector("#editor-codemirror");
  const editorTitle = document.querySelector("#editor-title");
  const editorMode = document.querySelector("#editor-mode");
  const readableToggle = document.querySelector("#readable-line-length-toggle");
  const editorFullscreen = document.querySelector("#editor-fullscreen");
  const editorFilePath = document.querySelector("#editor-file-path");
  const newNoteDialog = document.querySelector("#new-note-dialog");
  const newNoteForm = document.querySelector("#new-note-form");
  const newNoteName = document.querySelector("#new-note-name");
  const newNoteStatus = document.querySelector("#new-note-status");
  const newNoteCancel = document.querySelector("#new-note-cancel");
  const contentSidebar = document.querySelector("#content-sidebar");
  const graphSidebar = document.querySelector("#graph-sidebar");
  const contentTreeDisclosure = document.querySelector("#content-tree-disclosure");
  const contentTreeList = document.querySelector("#content-tree-list");
  const graphPanel = document.querySelector("#file-graph");
  const graphTocList = document.querySelector("#graph-toc-list");
  const graphCanvas = document.querySelector("#graph-canvas");
  const graphStatus = document.querySelector("#graph-status");
  let graphLabelResizeObserver = null;
  if (graphCanvas && "ResizeObserver" in window) {
    graphLabelResizeObserver = new ResizeObserver(() => {
      const bounds = graphCanvas.getBoundingClientRect();
      const viewBox = graphCanvas.viewBox.baseVal;
      const scale = Math.min(bounds.width / viewBox.width, bounds.height / viewBox.height);
      if (!Number.isFinite(scale) || scale <= 0) return;
      graphCanvas.style.setProperty(
        "--graph-node-font-size",
        `${Math.max(14, Math.min(22, 11 / scale))}px`,
      );
      graphCanvas.style.setProperty(
        "--graph-signal-font-size",
        `${Math.max(9, Math.min(16, 7.5 / scale))}px`,
      );
    });
    graphLabelResizeObserver.observe(graphCanvas);
  }
  const commandPalette = document.querySelector("#command-palette");
  const commandPaletteInput = document.querySelector("#command-palette-input");
  const commandPaletteList = document.querySelector("#command-palette-list");
  const moveFileDialog = document.querySelector("#move-file-dialog");
  const moveFileForm = document.querySelector("#move-file-form");
  const moveFileDestination = document.querySelector("#move-file-destination");
  const moveFileCurrent = document.querySelector("#move-file-current");
  const moveFileKind = document.querySelector("#move-file-kind");
  const moveFileTree = document.querySelector("#move-file-tree");
  const moveFileStatus = document.querySelector("#move-file-status");
  const moveFileCancel = document.querySelector("#move-file-cancel");
  const studyDashboard = document.querySelector("#study-dashboard");
  const studyStartForm = document.querySelector("#study-start-form");
  const studyTopicInput = document.querySelector("#study-topic");
  const studyCourseSelect = document.querySelector("#study-course");
  const studyActiveSession = document.querySelector("#study-active-session");
  const studyActiveTopic = document.querySelector("#study-active-topic");
  const studyActiveMeta = document.querySelector("#study-active-meta");
  const studyActiveDuration = document.querySelector("#study-active-duration");
  const studyStopButton = document.querySelector("#study-stop-button");
  const studySessionCount = document.querySelector("#study-session-count");
  const studySessionMinutes = document.querySelector("#study-session-minutes");
  const studyTopicCount = document.querySelector("#study-topic-count");
  const studySessionList = document.querySelector("#study-session-list");
  const studyStatus = document.querySelector("#study-status");
  const studyExportButton = document.querySelector("#study-export");
  const studyImportButton = document.querySelector("#study-import");
  const studyImportDialog = document.querySelector("#study-import-dialog");
  const studyImportFile = document.querySelector("#study-import-file");
  const studyImportStatus = document.querySelector("#study-import-status");
  const studyImportCancel = document.querySelector("#study-import-cancel");
  const editorStatus = document.querySelector("#editor-status");
  const webGitHubActions = document.querySelector("#web-github-actions");
  const githubSaveButton = document.querySelector("#github-save-button");
  const githubSaveLabel = document.querySelector("#github-save-label");
  const draftLinkActions = document.querySelector("#draft-link-actions");
  const draftLinkValue = document.querySelector("#draft-link-value");
  const draftLinkButton = document.querySelector("#draft-link-button");
  const status = document.querySelector("#mode-status");
  const noteEditButton = document.querySelector("#note-edit-button");
  const editorSyncStatus = document.querySelector("#editor-sync-status");
  const editorCloseButton = document.querySelector("#editor-close");
  const noteTitle = document.querySelector(".note-header h1");
  const noteFilePath = document.querySelector("#note-file-path");
  const noteCommitStatus = document.querySelector("#note-commit-status");
  const defaultNoteTitle = noteTitle?.textContent || virtualEntry?.title || "";
  const articles = document.querySelectorAll(".note-content");
  const editorRuntime = window.PascowlEditor;
  const apiBase = (root.dataset.editorApi || "").replace(/\/+$/u, "");
  let sourcePath = document.body.dataset.sourcePath || "";
  if (editorFilePath) editorFilePath.textContent = sourcePath;
  const showInlineNavigation = notePage && contentSidebar && graphSidebar &&
    !/^Content\/(?:about|settings)\.md$/iu.test(sourcePath.replace(/\\/gu, "/"));
  if (contentTreeDisclosure && window.matchMedia("(max-width: 760px)").matches) {
    contentTreeDisclosure.open = false;
  }
  if (showInlineNavigation) {
    const noteHeader = notePage.querySelector(":scope > .note-header");
    if (noteHeader) noteHeader.after(contentSidebar, graphSidebar);
    contentSidebar.hidden = false;
    graphSidebar.hidden = false;
    notePage.classList.add("has-inline-navigation");
  }
  const sessionStorageKey = "pascowl-editor-session";
  const authReturnKey = "pascowl-editor-return";
  const commitAfterAuthKey = "pascowl-editor-commit-after-auth";
  let sessionId = sessionStorage.getItem(sessionStorageKey) || "";
  let draftToken = "";
  let draftBaseSha = "";
  let draftSyncTimer;
  let draftSyncQueue = Promise.resolve();
  let editorInstance = null;
  let editorChangeRevision = 0;
  let editorOpenGeneration = 0;
  let publishedMarkdown = editorInput?.value || "";
  let draftState = "published";
  let githubSaveBusy = false;
  let suppressEditorChanges = false;
  let searchIndex;
  let siteSearchRequest = 0;
  let graphAnimationFrame = 0;
  let graphPositionCache = new Map();
  let graphPinnedNodeIds = new Set();
  let viMode = true;
  let vimInputMode = "normal";
  let vimSelectionAnchor = null;
  let linkHintState = null;
  let lastKeys = "";
  let paletteSelection = 0;
  let paletteCommands = [];
  let paletteVisibleCommands = [];
  let moveKind = "file";
  let moveTreePaths = [];
  let cambridgeSelection = "";
  let cambridgeEditorSelection = false;
  root.dataset.viMode = "true";
  root.dataset.vimMode = vimInputMode;

  if (webGitHubActions) webGitHubActions.hidden = false;

  const themes = {
    amber: { label: "Default Amber" },
    ibm: { label: "C:\\ IBM DOS" },
    green: { label: "Default Green" },
    terminator: { label: "The Terminator" },
  };
  const savedTheme = localStorage.getItem("transparent-theme");
  const savedMode = localStorage.getItem("transparent-mode");
  root.dataset.mode = ["dark", "light"].includes(savedMode) ? savedMode : "dark";
  root.dataset.theme = Object.hasOwn(themes, savedTheme) ? savedTheme : "terminator";
  root.dataset.glitchEffect = root.dataset.theme === "terminator" ? "none" : "crt";

  const terminatorRail = document.querySelector("#terminator-system-rail");
  const terminatorTime = document.querySelector("#terminator-system-time");
  const terminatorLinkStatus = document.querySelector("#terminator-link-status");

  function updateTerminatorTelemetry() {
    const active = root.dataset.theme === "terminator";
    if (terminatorRail) terminatorRail.hidden = !active;
    if (terminatorTime) {
      const now = new Date();
      const label = now.toLocaleTimeString([], { hour12: false });
      terminatorTime.textContent = label;
      terminatorTime.dateTime = now.toISOString();
    }
    if (terminatorLinkStatus) {
      const graphNodeCount = document.querySelectorAll(".graph-node").length;
      terminatorLinkStatus.textContent = graphNodeCount
        ? `${String(graphNodeCount).padStart(2, "0")} OBJ`
        : graphSidebar && !graphSidebar.hidden ? "1984" : "GRAPH OFF";
    }
  }

  updateTerminatorTelemetry();
  window.setInterval(updateTerminatorTelemetry, 1000);



  function updateThemeButton() {
    const theme = themes[root.dataset.theme] || themes.amber;
    if (themeToggle) {
      themeToggle.setAttribute("aria-label", `Current colour scheme: ${theme.label}. Click to change.`);
      themeToggle.title = `${theme.label} · click to cycle colour schemes`;
      themeToggle.setAttribute("aria-pressed", "true");
    }
    if (modeToggle) {
      const mode = root.dataset.mode;
      const nextMode = mode === "light" ? "dark" : "light";
      modeToggle.setAttribute("aria-label", `Current mode: ${mode}. Switch to ${nextMode} mode.`);
      modeToggle.title = `Current mode: ${mode}; click to switch to ${nextMode}`;
      modeToggle.setAttribute("aria-pressed", String(mode === "light"));
      modeToggle.dataset.modeIcon = mode;
    }
    for (const option of document.querySelectorAll("[data-theme-option]")) {
      const active = option.dataset.themeOption === root.dataset.theme;
      option.setAttribute("aria-checked", String(active));
      option.classList.toggle("is-active", active);
    }
    for (const option of document.querySelectorAll("[data-mode-option]")) {
      const active = option.dataset.modeOption === root.dataset.mode;
      option.setAttribute("aria-checked", String(active));
      option.classList.toggle("is-active", active);
    }
    updateTerminatorTelemetry();
  }

  function setTheme(themeName) {
    if (!Object.hasOwn(themes, themeName)) return false;
    root.dataset.theme = themeName;
    if (themeName === "terminator") {
      delete root.dataset.crtFlicker;
      delete root.dataset.crtGlitch;
      root.dataset.glitchEffect = "none";
    } else {
      root.dataset.glitchEffect = "crt";
      startRandomCrtEffects();
    }
    localStorage.setItem("transparent-theme", themeName);
    updateThemeButton();
    return true;
  }

  function setMode(modeName) {
    if (modeName !== "dark" && modeName !== "light") return false;
    root.dataset.mode = modeName;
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
    setMode(root.dataset.mode === "light" ? "dark" : "light");
  }

  themeToggle?.addEventListener("click", cycleTheme);
  modeToggle?.addEventListener("click", cycleMode);
  for (const option of document.querySelectorAll("[data-theme-option]")) {
    option.addEventListener("click", () => setTheme(option.dataset.themeOption));
  }
  for (const option of document.querySelectorAll("[data-mode-option]")) {
    option.addEventListener("click", () => setMode(option.dataset.modeOption));
  }
  updateThemeButton();

  function setHomeMusicControl(muted, { loading = false, error = false } = {}) {
    if (!homeMusicToggle) return;
    if (error) {
      homeMusicToggle.disabled = true;
      homeMusicToggle.setAttribute("aria-label", "Background music unavailable");
      homeMusicToggle.title = "YouTube could not load the background music.";
      return;
    }
    homeMusicToggle.disabled = loading;
    homeMusicToggle.dataset.muted = String(muted);
    homeMusicToggle.setAttribute("aria-pressed", String(!muted));
    homeMusicToggle.setAttribute(
      "aria-label",
      loading ? "Background music is loading" : `${muted ? "Unmute" : "Mute"} background music`,
    );
    homeMusicToggle.title = loading
      ? "Background music is loading"
      : `${muted ? "Unmute" : "Mute"} background music`;
  }

  function initializeHomeMusicPlayer() {
    if (!homeVideoPlayer || !homeMusicToggle || !window.YT?.Player ||
        homeVideoPlayer.dataset.initialized === "true") return;
    homeVideoPlayer.dataset.initialized = "true";
    const videoIds = [...new Set((homeVideoPlayer.dataset.videoIds || "")
      .split(",")
      .map((videoId) => videoId.trim())
      .filter((videoId) => /^[\w-]{11}$/u.test(videoId)))];
    if (!videoIds.length) {
      console.error("No valid YouTube background music video IDs are configured.");
      setHomeMusicControl(true, { error: true });
      return;
    }
    function shuffleVideoIds(ids) {
      const shuffled = [...ids];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
      }
      return shuffled;
    }
    function selectNextVideoId(ids) {
      const rotationKey = `pascowl-home-music-rotation:${[...ids].sort().join(",")}`;
      try {
        const remaining = [...new Set(
          (sessionStorage.getItem(rotationKey) || "")
            .split(",")
            .filter((id) => ids.includes(id)),
        )];
        const queue = remaining.length ? remaining : shuffleVideoIds(ids);
        const [selectedId, ...nextRemaining] = queue;
        sessionStorage.setItem(rotationKey, nextRemaining.join(","));
        return selectedId;
      } catch (error) {
        console.error("Could not persist background music rotation; choosing a random clip.", error);
        return ids[Math.floor(Math.random() * ids.length)];
      }
    }
    const videoId = selectNextVideoId(videoIds);
    let player;
    let muted = true;
    homeMusicToggle.addEventListener("click", () => {
      if (!player) return;
      muted = !muted;
      if (muted) {
        player.mute();
      } else {
        player.unMute();
        player.setVolume(40);
        player.playVideo();
      }
      setHomeMusicControl(muted);
    });
    player = new window.YT.Player(homeVideoPlayer, {
      videoId,
      width: "1280",
      height: "720",
      playerVars: {
        autoplay: 1,
        cc_load_policy: 0,
        controls: 1,
        disablekb: 0,
        fs: 0,
        loop: 1,
        modestbranding: 1,
        mute: 1,
        origin: window.location.origin,
        playsinline: 1,
        playlist: videoId,
        rel: 0,
      },
      events: {
        onReady(event) {
          player = event.target;
          homeVideoApiPlayer = player;
          const frame = player.getIframe();
          frame.title = "YouTube background music";
          frame.tabIndex = 0;
          player.mute();
          player.setVolume(40);
          player.unloadModule("captions");
          player.playVideo();
          setHomeMusicControl(muted);
        },
        onError(event) {
          console.error("Could not load the YouTube background music. Player error:", event.data);
          setHomeMusicControl(muted, { error: true });
        },
      },
    });
  }

  if (homeVideoPlayer && homeMusicToggle) {
    setHomeMusicControl(true, { loading: true });
    const previousYouTubeReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousYouTubeReady === "function") previousYouTubeReady();
      initializeHomeMusicPlayer();
    };
    if (window.YT?.Player) {
      initializeHomeMusicPlayer();
    } else {
      const youtubeApi = document.createElement("script");
      youtubeApi.src = "https://www.youtube.com/iframe_api";
      youtubeApi.async = true;
      youtubeApi.onerror = () => {
        console.error("Could not load the YouTube IFrame Player API.");
        setHomeMusicControl(true, { error: true });
      };
      document.head.append(youtubeApi);
    }
  }

  document.addEventListener("keydown", (event) => {
    if (!homeVideoPlayer || !homeMusicToggle || event.key.toLocaleLowerCase() !== "m" ||
        event.repeat || event.ctrlKey || event.metaKey || event.altKey || homeMusicToggle.disabled ||
        (editorOverlay && !editorOverlay.hidden)) return;
    const target = event.target;
    if (target instanceof Element &&
        target.closest("input, textarea, select, button, a, iframe, [contenteditable='true'], [role='link']")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    homeMusicToggle.click();
  }, true);

  const savedReadableLineLength = localStorage.getItem("transparent-readable-line-length");
  if (savedReadableLineLength === "false") root.dataset.readableLineLength = "false";

  function updateReadableToggle() {
    const enabled = root.dataset.readableLineLength !== "false";
    readableToggle?.setAttribute("aria-pressed", String(enabled));
    readableToggle?.setAttribute("aria-label", `Readable line length: ${enabled ? "on" : "off"}`);
    readableToggle?.setAttribute("title", `Readable line length: ${enabled ? "on" : "off"}`);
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

  function renderLocalDictionaryLinks() {
    if (!dictionaryShelf || !dictionaryTableBody || !dictionaryEmptyState) return;
    dictionaryTableBody.querySelectorAll("[data-local-dictionary-entry]").forEach((row) => row.remove());
    const existingPaths = new Set([...dictionaryTableBody.querySelectorAll("a[href]")].map((link) =>
      new URL(link.href, document.baseURI).pathname,
    ));
    const terms = new Map();
    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (!key?.startsWith("pascowl:markdown-draft:")) continue;
        try {
          const rawDraft = localStorage.getItem(key);
          if (!rawDraft) continue;
          const draft = JSON.parse(rawDraft);
          if (typeof draft.path !== "string" || !draft.path.startsWith("Content/") ||
              draft.path.startsWith("Content/dictionary/") || typeof draft.content !== "string") continue;
          for (const match of draft.content.matchAll(/\[\[([^[\]]+)\]\]/gu)) {
            if (match.index > 0 && draft.content[match.index - 1] === "!") continue;
            const term = match[1].split("|", 1)[0].split("#", 1)[0].trim();
            const slug = slugify(term);
            if (term && slug) terms.set(slug, term);
          }
        } catch (error) {
          console.error(`Could not read local dictionary draft ${key}:`, error);
        }
      }
    } catch (error) {
      console.error("Could not read local dictionary links:", error);
    }

    for (const [slug, term] of [...terms.entries()].sort((left, right) =>
      left[1].localeCompare(right[1], undefined, { sensitivity: "base" }),
    )) {
      const entryPath = new URL(`${root.dataset.dictionaryPath}${slug}/`, document.baseURI).pathname;
      if (dictionaryPages.has(entryPath) || existingPaths.has(entryPath)) continue;
      const draftUrl = new URL(root.dataset.dictionaryPath, document.baseURI);
      draftUrl.searchParams.set("newEntry", term);
      const link = document.createElement("a");
      link.className = "course-shelf-link";
      link.href = draftUrl.href;
      link.textContent = term;
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.append(link);
      const kind = document.createElement("td");
      kind.textContent = /\s/u.test(term) ? "phrase" : "word";
      const source = document.createElement("td");
      source.textContent = "Local draft";
      const row = document.createElement("tr");
      row.dataset.localDictionaryEntry = "true";
      row.append(heading, kind, source);
      dictionaryTableBody.append(row);
      existingPaths.add(entryPath);
    }

    const rows = [...dictionaryTableBody.querySelectorAll("tr")].sort((left, right) =>
      left.querySelector("th")?.textContent.localeCompare(right.querySelector("th")?.textContent, undefined, { sensitivity: "base" }) || 0,
    );
    dictionaryTableBody.append(...rows);
    const hasEntries = dictionaryTableBody.children.length > 0;
    dictionaryShelf.hidden = !hasEntries;
    dictionaryEmptyState.hidden = hasEntries;
  }

  renderLocalDictionaryLinks();
  window.addEventListener("storage", renderLocalDictionaryLinks);

  function openWikiLink(link) {
    const target = new URL(link.href);
    if (!dictionaryPages.has(target.pathname)) {
      const title = link.dataset.wikiTerm || link.textContent.trim();
      const fallback = new URL(root.dataset.dictionaryPath, document.baseURI);
      fallback.searchParams.set("newEntry", title);
      location.assign(fallback.href);
      return;
    }

    location.assign(target.href);
  }

  function openDictionaryEntry(term) {
    const slug = slugify(term);
    if (!slug) return;
    const target = new URL(`${root.dataset.dictionaryPath}${slug}/`, document.baseURI);
    const link = document.createElement("a");
    link.href = target.href;
    link.textContent = term;
    link.dataset.wikiTerm = term;
    openWikiLink(link);
  }

  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a.wiki-link") : null;
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    openWikiLink(link);
  });

  const cambridgeLookup = document.createElement("button");
  cambridgeLookup.className = "cambridge-selection-button";
  cambridgeLookup.type = "button";
  cambridgeLookup.setAttribute("aria-label", "Look up selected text on Cambridge Dictionary");
  cambridgeLookup.title = "Look up on Cambridge Dictionary";
  cambridgeLookup.hidden = true;
  const cambridgeLogo = document.createElement("img");
  cambridgeLogo.src = "https://dictionary.cambridge.org/external/images/rv2-design/CDO-logo-horizontal-negative.svg";
  cambridgeLogo.alt = "";
  cambridgeLogo.referrerPolicy = "no-referrer";
  cambridgeLogo.addEventListener("error", () => {
    cambridgeLogo.remove();
    cambridgeLookup.textContent = "Cambridge";
  }, { once: true });
  cambridgeLookup.append(cambridgeLogo);
  cambridgeLookup.addEventListener("mousedown", (event) => event.preventDefault());
  cambridgeLookup.addEventListener("click", () => {
    if (!cambridgeSelection) return;
    const word = cambridgeSelection.toLocaleLowerCase().replace(/\s+/gu, " ").trim().replace(/ /gu, "-");
    const url = new URL(`https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(word)}`);
    window.open(url.href, "_blank", "noopener,noreferrer");
  });
  document.body.append(cambridgeLookup);

  function hideCambridgeLookup() {
    cambridgeSelection = "";
    cambridgeEditorSelection = false;
    cambridgeLookup.hidden = true;
  }

  function showCambridgeLookup(text, rect, fromEditor = false) {
    const selection = text.trim().replace(/\s+/gu, " ");
    if (!rect || !selection || selection.length > 64 ||
        !/^[\p{Letter}\p{Mark}\p{Number}][\p{Letter}\p{Mark}\p{Number}'’ -]*$/u.test(selection)) {
      hideCambridgeLookup();
      return;
    }
    cambridgeSelection = selection;
    cambridgeEditorSelection = fromEditor;
    cambridgeLookup.hidden = false;
    const lookupWidth = cambridgeLookup.getBoundingClientRect().width;
    const lookupCenter = Math.max(
      lookupWidth / 2 + 8,
      Math.min(window.innerWidth - lookupWidth / 2 - 8, rect.left + rect.width / 2),
    );
    cambridgeLookup.style.left = `${lookupCenter}px`;
    cambridgeLookup.style.top = `${Math.max(8, rect.top > 56 ? rect.top - 56 : rect.bottom + 8)}px`;
  }

  document.addEventListener("dblclick", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("main") ||
        event.target.closest("a, button, input, textarea, select, summary, #editor-overlay")) return;
    window.setTimeout(() => {
      const selection = window.getSelection();
      const text = selection?.toString().trim().replace(/\s+/gu, " ") || "";
      if (!selection || !text) {
        hideCambridgeLookup();
        return;
      }
      const range = selection.getRangeAt(0);
      showCambridgeLookup(text, range.getBoundingClientRect());
    }, 0);
  });
  document.addEventListener("selectionchange", () => {
    if (!cambridgeLookup.hidden && !cambridgeEditorSelection &&
        window.getSelection()?.toString().trim().replace(/\s+/gu, " ") !== cambridgeSelection) {
      hideCambridgeLookup();
    }
  });
  window.addEventListener("scroll", hideCambridgeLookup, { passive: true, capture: true });
  window.addEventListener("resize", hideCambridgeLookup, { passive: true });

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
        link.dataset.wikiTerm = term;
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

  function updateTableOfContents() {
    if (!graphTocList || !noteContent) return;
    const headings = [...noteContent.querySelectorAll("h2, h3, h4, h5, h6")];
    graphTocList.replaceChildren();
    const usedIds = new Set();
    for (const [index, heading] of headings.entries()) {
      const generatedId = (heading.textContent || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/gu, "")
        .toLocaleLowerCase()
        .replace(/[^a-z0-9]+/gu, "-")
        .replace(/^-|-$/gu, "");
      const base = heading.id || generatedId || `section-${index + 1}`;
      let id = base;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${base}-${suffix}`;
        suffix += 1;
      }
      heading.id = id;
      usedIds.add(id);

      const item = document.createElement("li");
      item.style.setProperty("--toc-depth", String(Number(heading.tagName.slice(1)) - 2));
      const link = document.createElement("a");
      link.href = `#${encodeURIComponent(id)}`;
      link.textContent = heading.textContent.trim();
      item.append(link);
      graphTocList.append(item);
    }
    if (!headings.length) {
      const empty = document.createElement("li");
      empty.textContent = "No headings on this page.";
      graphTocList.append(empty);
    }
  }

  updateTableOfContents();

  function markdownTitle(source) {
    const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u)?.[1] || "";
    const title = frontmatter.match(/^title:\s*(?:"([^"]*)"|'([^']*)'|(.+))\s*$/mu);
    return title ? (title[1] || title[2] || title[3]).trim() : "";
  }

  function updateEditorTitle(source) {
    if (!editorTitle) return;
    editorTitle.textContent = markdownTitle(source) || defaultNoteTitle || "Untitled note";
  }

  function updateEditorFilePath() {
    if (editorFilePath) editorFilePath.textContent = sourcePath;
  }

  function applyDraftToPage(source) {
    if (!noteContent || !editorRuntime) return;
    noteContent.innerHTML = editorRuntime.renderMarkdown(source);
    linkifyNotes(noteContent);
    updateTableOfContents();
    const title = markdownTitle(source);
    if (noteTitle) noteTitle.textContent = title || defaultNoteTitle;
    if (noteTitle) document.title = `${title || defaultNoteTitle} · pascowl`;
  }

  function setDraftStatus(state, label) {
    draftState = state;
    if (editorCloseButton) {
      editorCloseButton.dataset.state = state;
      editorCloseButton.setAttribute("aria-label", `Done editing. Draft status: ${label}.`);
      editorCloseButton.title = `Done editing · ${label}`;
    }
    if (editorSyncStatus) editorSyncStatus.textContent = label;

    const pendingCommit = ["local", "cloud", "error"].includes(state);
    const commitLabel = "Not committed";
    if (noteCommitStatus) {
      noteCommitStatus.hidden = noteCommitStatus.dataset.hasCommit === "false"
        ? false
        : !pendingCommit;
      if (!noteCommitStatus.hidden) {
        noteCommitStatus.textContent = commitLabel;
        noteCommitStatus.dataset.state = "uncommitted";
      }
    }
  }

  function setEditorValue(value) {
    editorInput.value = value;
    suppressEditorChanges = true;
    editorInstance?.setValue(value);
    suppressEditorChanges = false;
    updateEditorTitle(value);
  }

  async function getSearchIndex() {
    if (!searchIndex) {
      try {
        const response = await fetch(new URL(root.dataset.searchIndex, document.baseURI));
        if (!response.ok) throw new Error(`Search index request failed (${response.status})`);
        const index = await response.json();
        if (!Array.isArray(index)) throw new TypeError("Search index must be an array.");
        searchIndex = index.map((item) => {
          if (typeof item.sourcePath !== "string" || !item.sourcePath) return item;
          const value = localStorage.getItem(`pascowl:markdown-draft:${item.sourcePath}`);
          if (!value) return item;
          try {
            const draft = JSON.parse(value);
            if (draft.path !== item.sourcePath || typeof draft.content !== "string") return item;
            return { ...item, searchable: `${item.searchable || ""} ${draft.content}` };
          } catch (error) {
            console.error(`Could not read local draft for ${item.sourcePath}:`, error);
            return item;
          }
        });
        if (homeIndexStatus) homeIndexStatus.textContent = `${searchIndex.length} RECORDS`;
      } catch (error) {
        if (homeIndexStatus) homeIndexStatus.textContent = "OFFLINE";
        throw error;
      }
    }
    return searchIndex;
  }

  function contentTreeNode(name, path) {
    return { name, path, folders: new Map(), files: [] };
  }

  function appendContentTreeNode(node, list, currentPath) {
    const folders = [...node.folders.values()]
      .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
    for (const folder of folders) {
      const item = document.createElement("li");
      item.className = "content-tree-folder";
      const disclosure = document.createElement("details");
      disclosure.open = currentPath.startsWith(`${folder.path}/`) || folder.path === "Content/Courses";
      const summary = document.createElement("summary");
      summary.textContent = folder.name;
      const children = document.createElement("ul");
      children.className = "content-tree-children";
      disclosure.append(summary, children);
      item.append(disclosure);
      list.append(item);
      appendContentTreeNode(folder, children, currentPath);
    }

    const files = [...node.files]
      .sort((left, right) => left.title.localeCompare(right.title, undefined, { numeric: true }));
    for (const file of files) {
      const item = document.createElement("li");
      item.className = "content-tree-file";
      const link = document.createElement("a");
      link.href = new URL(file.url, document.baseURI).href;
      link.textContent = file.title;
      if (file.sourcePath === currentPath) {
        item.classList.add("is-current");
        link.setAttribute("aria-current", "page");
      }
      item.append(link);
      list.append(item);
    }
  }

  async function renderContentTree() {
    if (!contentTreeList) return;
    try {
      const index = await getSearchIndex();
      const rootNode = contentTreeNode("Content", "Content");
      for (const page of index) {
        if (typeof page.sourcePath !== "string" ||
            !page.sourcePath.startsWith("Content/") ||
            page.sourcePath.endsWith("/_index.md") ||
            !page.url || !page.title) continue;

        const segments = page.sourcePath.replace(/\\/gu, "/").split("/");
        let parent = rootNode;
        for (const segment of segments.slice(1, -1)) {
          const path = `${parent.path}/${segment}`;
          if (!parent.folders.has(segment)) {
            parent.folders.set(segment, contentTreeNode(segment, path));
          }
          parent = parent.folders.get(segment);
        }
        parent.files.push(page);
      }

      contentTreeList.replaceChildren();
      appendContentTreeNode(rootNode, contentTreeList, sourcePath.replace(/\\/gu, "/"));
      if (!contentTreeList.childElementCount) {
        const empty = document.createElement("li");
        empty.className = "content-tree-loading";
        empty.textContent = "No published notes found.";
        contentTreeList.append(empty);
      }
    } catch (error) {
      console.error("Could not load the Content navigation tree:", error);
      const message = document.createElement("li");
      message.className = "content-tree-error";
      message.setAttribute("role", "status");
      message.textContent = "Could not load the Content tree. Check the site index and reload.";
      contentTreeList.replaceChildren(message);
    }
  }

  function readRecentPages() {
    const raw = localStorage.getItem(recentPagesStorageKey);
    if (raw === null) return [];
    let data;
    try {
      data = JSON.parse(raw);
    } catch (error) {
      throw new Error(`Local recent-page history is unreadable and was left untouched. ${error.message}`);
    }
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        data.version !== 1 || !Array.isArray(data.items) || data.items.length > 5) {
      throw new Error("Local recent-page history has an unsupported format and was left untouched.");
    }
    for (const item of data.items) {
      if (!item || typeof item !== "object" || Array.isArray(item) ||
          typeof item.title !== "string" || !item.title.trim() || item.title.length > 180 ||
          typeof item.url !== "string" || !item.url.startsWith("/") || item.url.startsWith("//") ||
          typeof item.visitedAt !== "string" || !Number.isFinite(Date.parse(item.visitedAt))) {
        throw new Error("Local recent-page history contains an invalid entry and was left untouched.");
      }
      const url = new URL(item.url, document.baseURI);
      if (url.origin !== window.location.origin) {
        throw new Error("Local recent-page history contains an external URL and was left untouched.");
      }
    }
    return data.items;
  }

  function showRecentPagesError(error) {
    console.error("Could not access local recent-page history:", error);
    if (homeRecentList) {
      const item = document.createElement("li");
      item.textContent = "Local history is unavailable.";
      homeRecentList.replaceChildren(item);
    }
    if (homeRecentCount) homeRecentCount.textContent = "ERROR";
    if (homeRecentStatus) {
      homeRecentStatus.textContent = "History was not changed. Use Clear to remove it.";
    }
  }

  function renderHomeRecentPages() {
    if (!homeRecentList) return;
    try {
      const pages = readRecentPages();
      if (homeRecentCount) homeRecentCount.textContent = `${pages.length} PAGES`;
      homeRecentList.replaceChildren();
      if (!pages.length) {
        const empty = document.createElement("li");
        empty.textContent = "Open a note to start local history.";
        homeRecentList.append(empty);
        return;
      }
      for (const page of pages.slice(0, 5)) {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = new URL(page.url, document.baseURI).href;
        link.textContent = page.title;
        const time = document.createElement("time");
        time.dateTime = page.visitedAt;
        time.textContent = new Intl.DateTimeFormat(undefined, {
          month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
        }).format(new Date(page.visitedAt));
        item.append(link, time);
        homeRecentList.append(item);
      }
    } catch (error) {
      showRecentPagesError(error);
    }
  }

  function recordCurrentPage() {
    if (!sourcePath.startsWith("Content/") || virtualEntry) return;
    const title = document.querySelector("#main-content h1")?.textContent.trim();
    if (!title) return;
    const page = {
      title,
      url: window.location.pathname,
      visitedAt: new Date().toISOString(),
    };
    try {
      const pages = readRecentPages().filter((item) => item.url !== page.url);
      pages.unshift(page);
      localStorage.setItem(recentPagesStorageKey, JSON.stringify({ version: 1, items: pages.slice(0, 5) }));
      renderHomeRecentPages();
    } catch (error) {
      showRecentPagesError(error);
    }
  }

  homeRecentClear?.addEventListener("click", () => {
    try {
      localStorage.removeItem(recentPagesStorageKey);
      if (homeRecentStatus) homeRecentStatus.textContent = "Local recent-page history cleared.";
      renderHomeRecentPages();
    } catch (error) {
      showRecentPagesError(error);
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === recentPagesStorageKey) renderHomeRecentPages();
  });

  function compactSearchText(value) {
    return value.normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .toLocaleLowerCase()
      .replace(/[^\p{Letter}\p{Number}]/gu, "");
  }

  function getTitleInitialism(title) {
    const normalized = title.normalize("NFKD").replace(/\p{Diacritic}/gu, "").trim();
    if (!/^(?:[\p{Letter}\p{Number}]\.?\s*){2,}$/u.test(normalized)) return "";
    return compactSearchText(normalized);
  }

  function setHomeQueryStatus(value) {
    if (homeQueryStatus) homeQueryStatus.textContent = value;
  }

  function rankSearchResults(index, query) {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const compactQuery = compactSearchText(query);
    const terms = normalizedQuery.split(/\s+/u).filter(Boolean);

    return index.map((item, indexPosition) => {
      const title = item.title.toLocaleLowerCase();
      const initialism = getTitleInitialism(item.title);
      const searchable = [
        item.title,
        item.searchable,
        item.section,
        item.url,
        item.sourcePath,
      ].filter((value) => typeof value === "string").join(" ").toLocaleLowerCase();
      const matchingTitleTerms = terms.filter((term) => title.includes(term)).length;
      const matchingTerms = terms.filter((term) => searchable.includes(term)).length;
      let score = 0;

      if (title === normalizedQuery) score = 1000;
      else if (title.startsWith(normalizedQuery)) score = 800;
      else if (title.includes(normalizedQuery)) score = 600;
      else if (compactQuery.length >= 2 && initialism.startsWith(compactQuery)) score = 750;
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

  const searchTypeLabels = {
    pages: "Pages",
    notes: "Notes",
    dictionary: "Dictionary",
  };

  function getSearchResultType(item) {
    if (Object.hasOwn(searchTypeLabels, item.type)) return item.type;
    if (item.section === "dictionary") return "dictionary";
    if (item.section === "courses") return "notes";
    return "pages";
  }

  function createSearchResultMeta(item, sectionLabel = item.section) {
    const meta = document.createElement("span");
    meta.className = "search-result-meta";
    if (sectionLabel) {
      const section = document.createElement("small");
      section.className = "search-result-section";
      section.textContent = sectionLabel;
      meta.append(section);
    }

    const type = getSearchResultType(item);
    const tag = document.createElement("span");
    tag.className = "search-type-tag";
    tag.dataset.type = type;
    tag.textContent = searchTypeLabels[type];
    meta.append(tag);
    return meta;
  }

  function createSearchSnippet(item, query) {
    const decoder = document.createElement("textarea");
    decoder.innerHTML = item.searchable || "";
    const text = decoder.value
      .replace(/```[\s\S]*?```/gu, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/gu, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")
      .replace(/\{\{[<%][\s\S]*?[>%]\}\}/gu, " ")
      .replace(/<[^>]*>/gu, " ")
      .replace(/^\s{0,3}#{1,6}\s+/gmu, "")
      .replace(/^\s{0,3}>\s?/gmu, "")
      .replace(/^\s*(?:[-+*]|\d+\.)\s+/gmu, "")
      .replace(/[*_~`]/gu, "")
      .replace(/\s+/gu, " ")
      .trim();
    const terms = [...new Set(query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean))];
    const lowerText = text.toLocaleLowerCase();
    const hits = terms.map((term) => ({ term, index: lowerText.indexOf(term) }))
      .filter((hit) => hit.index >= 0)
      .sort((left, right) => left.index - right.index);
    if (!hits.length) return null;

    const firstHit = hits[0];
    let start = Math.max(0, firstHit.index - 54);
    if (start > 0) {
      const boundary = text.indexOf(" ", start);
      if (boundary >= 0 && boundary < firstHit.index) start = boundary + 1;
    }
    let end = Math.min(text.length, start + 148);
    if (end < text.length) {
      const boundary = text.lastIndexOf(" ", end);
      if (boundary > firstHit.index + firstHit.term.length) end = boundary;
    }

    const excerpt = text.slice(start, end);
    const snippet = document.createElement("span");
    snippet.className = "search-match-snippet";
    snippet.setAttribute("aria-label", `Content match: ${excerpt}`);
    if (start > 0) snippet.append(document.createTextNode("…"));

    const matcher = new RegExp(
      terms.sort((left, right) => right.length - left.length)
        .map((term) => term.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"))
        .join("|"),
      "giu",
    );
    let cursor = 0;
    for (const match of excerpt.matchAll(matcher)) {
      if (match.index > cursor) snippet.append(document.createTextNode(excerpt.slice(cursor, match.index)));
      const mark = document.createElement("mark");
      mark.textContent = match[0];
      snippet.append(mark);
      cursor = match.index + match[0].length;
    }
    if (cursor < excerpt.length) snippet.append(document.createTextNode(excerpt.slice(cursor)));
    if (end < text.length) snippet.append(document.createTextNode("…"));
    return snippet;
  }

  function appendSearchSnippet(link, item, query) {
    const snippet = createSearchSnippet(item, query);
    if (snippet) link.append(snippet);
  }

  function setEditorStatus(message, state = "") {
    if (!editorStatus) return;
    editorStatus.textContent = message;
    editorStatus.dataset.state = state;
  }

  function setAuthState(state, label) {
    if (authControl && authLabel) {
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
    updateGitHubSaveButton();
  }

  function setGitHubSaveLabel(label) {
    if (githubSaveLabel) githubSaveLabel.textContent = label;
    else if (githubSaveButton) githubSaveButton.textContent = label;
    githubSaveButton?.setAttribute("aria-label", label);
  }

  function updateGitHubSaveButton() {
    if (!githubSaveButton) return;
    if (virtualEntry) {
      setGitHubSaveLabel("Create on GitHub");
      githubSaveButton.title = "Copy this new note and open GitHub to create and commit its Markdown file.";
      githubSaveButton.disabled = !sourcePath.startsWith("Content/") || !sourcePath.endsWith(".md");
      return;
    }
    if (!apiBase) {
      setGitHubSaveLabel("Edit on GitHub");
      githubSaveButton.title = "Open this Markdown file in GitHub; local edits are copied for you to paste.";
      githubSaveButton.disabled = !sourcePath.startsWith("Content/") || !sourcePath.endsWith(".md");
      return;
    }
    setGitHubSaveLabel(sessionId ? "Save to GitHub" : "Connect & save");
    githubSaveButton.title = sessionId
      ? "Commit this note to pascowl/pascowl.com."
      : "Sign in as pascowl; this draft will be committed after sign-in.";
    githubSaveButton.disabled = githubSaveBusy;
  }

  async function openGitHubWebEditor() {
    const pathParts = sourcePath.split("/");
    if (!sourcePath.startsWith("Content/") || !sourcePath.endsWith(".md") ||
        pathParts.some((part) => !part || part === "." || part === "..")) {
      setEditorStatus("This page does not have a Markdown file in Content/ to edit on GitHub.", "error");
      return;
    }

    const encodedPath = pathParts.map(encodeURIComponent).join("/");
    const githubUrl = virtualEntry
      ? new URL(`https://github.com/pascowl/pascowl.com/new/gh-pages?filename=${encodeURIComponent(sourcePath)}`)
      : new URL(`https://github.com/pascowl/pascowl.com/edit/gh-pages/${encodedPath}`);
    const hasLocalEdits = Boolean(virtualEntry || (editorInput && editorInput.value !== publishedMarkdown));
    if (hasLocalEdits) {
      setDraftStatus("local", "Local draft");
      saveLocalDraft();
    }
    const clipboardWrite = hasLocalEdits && navigator.clipboard
      ? navigator.clipboard.writeText(editorInput.value).then(
        () => true,
        (error) => {
          console.error("Could not copy the current Markdown draft:", error);
          return false;
        },
      )
      : Promise.resolve(false);

    const githubTab = window.open(githubUrl.href, "_blank");
    if (!githubTab) {
      const copied = await clipboardWrite;
      setEditorStatus(
        copied
          ? "GitHub was blocked by the browser. Your draft is copied; allow pop-ups and try again."
          : "GitHub was blocked by the browser. Allow pop-ups and try again.",
        "error",
      );
      return;
    }
    githubTab.opener = null;
    if (hasLocalEdits) {
      const copied = await clipboardWrite;
      setEditorStatus(
        copied
          ? "Draft copied. Paste it into GitHub's editor, review it, and commit there."
          : "GitHub opened. Clipboard access failed; download the Markdown and paste it into GitHub's editor.",
        copied ? "local" : "error",
      );
    } else {
      setEditorStatus("GitHub opened in a new tab. Sign in as pascowl, review the file, and commit there.");
    }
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

  function rememberGitHubCommit(closeAfterCommit = false) {
    sessionStorage.setItem(commitAfterAuthKey, JSON.stringify({
      path: sourcePath,
      requestedAt: Date.now(),
      closeAfterCommit,
    }));
  }

  function getPendingGitHubCommit() {
    try {
      const pending = JSON.parse(sessionStorage.getItem(commitAfterAuthKey) || "null");
      return pending?.path === sourcePath &&
        Number.isSafeInteger(pending.requestedAt) &&
        Date.now() - pending.requestedAt < 10 * 60 * 1000
        ? pending
        : null;
    } catch (error) {
      console.error("Could not read the pending GitHub save:", error);
      return null;
    }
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
    const matchesPublished = !virtualEntry && editorInput.value === publishedMarkdown;
    setDraftStatus(matchesPublished ? "pushed" : "local", matchesPublished ? "Pushed" : "Local draft");
    saveLocalDraft();
    if (matchesPublished) {
      setEditorStatus("This browser draft matches the pushed version.", "pushed");
      return true;
    }
    if (!apiBase || virtualEntry) {
      const message = virtualEntry
        ? `This new note is saved in this browser only at ${sourcePath}. Use Create on GitHub or download it to add it to the repository.`
        : "Saved on this device only. Cloud draft sync is not configured.";
      setEditorStatus(message, "local");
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
    return queueDraftSync();
  }

  function scheduleDraftSync() {
    const matchesPublished = !virtualEntry && editorInput.value === publishedMarkdown;
    setDraftStatus(matchesPublished ? "pushed" : "local", matchesPublished ? "Pushed" : "Local draft");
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
      return false;
    }
    if (editorOverlay && !editorOverlay.hidden) {
      const saved = await persistDraftNow();
      if (!saved) {
        setEditorStatus("The draft could not sync. It remains saved on this device; GitHub sign-in was not started.", "error");
        return false;
      }
    }
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    sessionStorage.setItem(authReturnKey, returnTo);
    const authReturn = `${location.pathname}${location.search}`;
    location.assign(`${apiBase}/auth/login?return=${encodeURIComponent(authReturn)}`);
    return true;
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
    setVimInputMode("normal");
    hideCambridgeLookup();
    if (!editorInstance) {
      showCommandMessage("The Markdown editor could not start. Reload the page and check the browser console.");
      return;
    }
    editorOverlay.hidden = false;
    const openGeneration = ++editorOpenGeneration;
    document.body.dataset.editMode = "true";
    if (noteContent) noteContent.hidden = true;
    if (noteEditButton) noteEditButton.hidden = true;
    const openingRevision = editorChangeRevision;

    if (virtualEntry) {
      const local = readLocalDraft("");
      if (local) {
        editorInput.value = local.content;
        setDraftStatus("local", "Local draft");
        setEditorStatus(`Recovered this device’s new note at ${sourcePath}. Use Create on GitHub or :download to add it to the repository.`, "local");
      } else {
        setDraftStatus("local", "New note · Local draft");
        setEditorStatus(`New note draft at ${sourcePath} started in this browser. Use Create on GitHub or :download to add it to the repository.`, "local");
      }
    } else if (recover && draftToken) {
      try {
        const draft = await apiRequest("/api/draft", { token: draftToken });
        if (editorOverlay.hidden || openGeneration !== editorOpenGeneration) return;
        if (draft.path !== sourcePath) throw new Error("This recovery link belongs to a different note.");
        if (editorChangeRevision === openingRevision) editorInput.value = draft.content;
        draftBaseSha = draft.baseSha;
        setDraftStatus("cloud", "Cloud draft recovered");
        if (draftLinkActions && draftLinkValue) {
          draftLinkValue.value = recoveryUrl();
          draftLinkActions.hidden = false;
        }
        setEditorStatus("Recovered cloud draft. Changes continue syncing automatically.", "synced");
      } catch (error) {
        if (editorOverlay.hidden || openGeneration !== editorOpenGeneration) return;
        console.error("Draft recovery failed:", error);
        const local = readLocalDraft();
        if (local && editorChangeRevision === openingRevision) {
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
          if (editorOverlay.hidden || openGeneration !== editorOpenGeneration) return;
          draftBaseSha = latest.baseSha;
          publishedMarkdown = latest.content;
          if (editorChangeRevision === openingRevision) {
            editorInput.value = latest.content;
            applyDraftToPage(latest.content);
          } else {
            setEditorStatus("Your edits were kept while the published version loaded.", "local");
          }
          setDraftStatus("published", "Published · GitHub");
        } catch (error) {
          if (editorOverlay.hidden || openGeneration !== editorOpenGeneration) return;
          console.error("Could not fetch the latest Markdown source:", error);
          const local = readLocalDraft("");
          if (editorChangeRevision !== openingRevision) {
            setDraftStatus("local", "Local draft");
            setEditorStatus(`Your edits were kept; the latest source could not be loaded. ${error.message}`, "local");
          } else if (!local) {
            editorOverlay.hidden = true;
            if (noteContent) noteContent.hidden = false;
            if (noteEditButton) noteEditButton.hidden = false;
            delete document.body.dataset.editMode;
            showCommandMessage(`Could not load this note's Markdown source. ${error.message}`);
            return;
          }
          if (editorChangeRevision === openingRevision && local) {
            editorInput.value = local.content;
            draftBaseSha = local.baseSha || "";
            setDraftStatus("local", "Local draft");
            setEditorStatus(`Using this device's saved draft. ${error.message}`, "local");
          }
        }
      } else {
        const local = readLocalDraft("");
        if (local) {
          editorInput.value = local.content;
          draftBaseSha = local.baseSha || "";
          const matchesPublished = local.content === publishedMarkdown;
          setDraftStatus(matchesPublished ? "pushed" : "local", matchesPublished ? "Pushed" : "Local draft");
        } else {
          draftBaseSha = "";
          setDraftStatus("published", "Published · GitHub");
        }
      }
      const local = readLocalDraft("");
      if (local && editorChangeRevision === openingRevision) {
        if (!virtualEntry && local.content === publishedMarkdown) {
          setDraftStatus("pushed", "Pushed");
          saveLocalDraft();
        } else if (local.content !== editorInput.value) {
          editorInput.value = local.content;
          draftBaseSha = local.baseSha || draftBaseSha;
          setDraftStatus("local", "Local draft");
          setEditorStatus("Recovered this device’s local draft. Cloud sync will resume when available.", "local");
        }
      } else if (!local) {
        setEditorStatus("Edit the Markdown. Changes are saved as a draft while you type.");
      }
    }
    if (editorOverlay.hidden || openGeneration !== editorOpenGeneration) return;
    setEditorValue(editorInput.value);
    editorInstance.focus();
    editorInstance.measure();
  }

  function closeEditor() {
    if (!editorOverlay) return;
    if (editorInput && editorInput.value !== publishedMarkdown) {
      applyDraftToPage(editorInput.value);
      if (draftState === "published") setDraftStatus("local", "Local draft");
    }
    editorInstance?.escapeMode();
    editorOpenGeneration += 1;
    if (noteContent) noteContent.hidden = false;
    if (noteEditButton) noteEditButton.hidden = false;
    editorOverlay.classList.remove("is-fullscreen");
    editorFullscreen?.setAttribute("aria-pressed", "false");
    editorFullscreen?.setAttribute("aria-label", "Enter fullscreen editing");
    if (editorFullscreen) editorFullscreen.title = "Enter fullscreen editing";
    editorOverlay.hidden = true;
    delete document.body.dataset.editMode;
    noteEditButton?.focus({ preventScroll: true });
  }

  function toggleEditorFullscreen() {
    if (!editorOverlay || !editorFullscreen) return;
    const enabled = editorOverlay.classList.toggle("is-fullscreen");
    const label = enabled ? "Exit fullscreen editing" : "Enter fullscreen editing";
    editorFullscreen.setAttribute("aria-pressed", String(enabled));
    editorFullscreen.setAttribute("aria-label", label);
    editorFullscreen.title = label;
    window.requestAnimationFrame(() => editorInstance?.measure());
  }

  function toggleNoteEditing() {
    if (!editorOverlay) return;
    if (editorOverlay.hidden) void openEditor();
    else closeEditor();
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

  const studyStorageKey = "pascowl:study-sessions";

  function isStudyTimestamp(value) {
    return typeof value === "string" && Number.isFinite(Date.parse(value));
  }

  function isValidStudySession(session, active = false) {
    if (!session || typeof session !== "object" || Array.isArray(session)) return false;
    if (typeof session.id !== "string" || !session.id || session.id.length > 100) return false;
    if (typeof session.topic !== "string" || !session.topic.trim() || session.topic.length > 120) return false;
    if (typeof session.course !== "string" || session.course.length > 120) return false;
    if (!isStudyTimestamp(session.startedAt)) return false;
    if (active ? session.endedAt !== null : !isStudyTimestamp(session.endedAt)) return false;
    if (!active && Date.parse(session.endedAt) < Date.parse(session.startedAt)) return false;
    if (typeof session.reflection !== "string" || session.reflection.length > 2000) return false;
    if (typeof session.nextAction !== "string" || session.nextAction.length > 300) return false;
    if (typeof session.noteTitle !== "string" || session.noteTitle.length > 160) return false;
    if (typeof session.notePath !== "string" ||
        session.notePath && (!session.notePath.startsWith("Content/") ||
          !session.notePath.endsWith(".md") || session.notePath.split("/").some((part) => part === "." || part === ".."))) {
      return false;
    }
    if (typeof session.noteUrl !== "string" ||
        session.noteUrl && (!session.noteUrl.startsWith("/") || session.noteUrl.startsWith("//"))) {
      return false;
    }
    return true;
  }

  function readStudyStore() {
    const raw = localStorage.getItem(studyStorageKey);
    if (raw === null) return { version: 1, sessions: [], activeSession: null };
    let store;
    try {
      store = JSON.parse(raw);
    } catch (error) {
      throw new Error(`Local study data is unreadable and was left untouched. ${error.message}`);
    }
    if (!store || typeof store !== "object" || Array.isArray(store) ||
        store.version !== 1 || !Array.isArray(store.sessions) ||
        !(store.activeSession === null || isValidStudySession(store.activeSession, true))) {
      throw new Error("Local study data has an unsupported or invalid format and was left untouched.");
    }
    const ids = new Set();
    for (const session of store.sessions) {
      if (!isValidStudySession(session) || ids.has(session.id)) {
        throw new Error("Local study data contains an invalid or duplicate session and was left untouched.");
      }
      ids.add(session.id);
    }
    if (store.activeSession && ids.has(store.activeSession.id)) {
      throw new Error("Local study data has a duplicate active session and was left untouched.");
    }
    return store;
  }

  function writeStudyStore(store) {
    try {
      localStorage.setItem(studyStorageKey, JSON.stringify(store));
    } catch (error) {
      throw new Error(`Could not save study data on this device. ${error.message}`);
    }
  }

  function newStudySessionId() {
    return globalThis.crypto?.randomUUID?.() ||
      `study-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function currentStudyContext() {
    const isDashboard = Boolean(studyDashboard);
    const hasSource = !isDashboard && sourcePath.startsWith("Content/") && sourcePath.endsWith(".md");
    const course = hasSource && sourcePath.startsWith("Content/Courses/")
      ? sourcePath.split("/")[2]
      : "";
    return {
      course,
      notePath: hasSource ? sourcePath : "",
      noteUrl: hasSource ? window.location.pathname : "",
      noteTitle: hasSource ? document.querySelector(".note-header h1")?.textContent.trim() || "" : "",
    };
  }

  function formatStudyDuration(milliseconds) {
    const minutes = Math.max(0, Math.floor(milliseconds / 60000));
    if (minutes < 1) return "less than 1 min";
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return hours ? `${hours}h ${remainder}m` : `${minutes} min`;
  }

  function setStudyStatus(message, isError = false) {
    if (studyStatus) {
      studyStatus.textContent = message;
      studyStatus.hidden = !message;
      studyStatus.dataset.state = isError ? "error" : "info";
    } else {
      showCommandMessage(message);
    }
  }

  function startStudySession(topic, course = "") {
    const cleanTopic = topic.trim();
    if (!cleanTopic || cleanTopic.length > 120) {
      throw new Error("Enter a study topic up to 120 characters.");
    }
    const store = readStudyStore();
    if (store.activeSession) {
      throw new Error(`A session is already running: ${store.activeSession.topic}. End it before starting another.`);
    }
    const context = currentStudyContext();
    store.activeSession = {
      id: newStudySessionId(),
      topic: cleanTopic,
      course: course.trim() || context.course,
      startedAt: new Date().toISOString(),
      endedAt: null,
      reflection: "",
      nextAction: "",
      noteTitle: context.noteTitle,
      notePath: context.notePath,
      noteUrl: context.noteUrl,
    };
    writeStudyStore(store);
    renderStudyDashboard();
    return store.activeSession;
  }

  function stopStudySession() {
    const store = readStudyStore();
    if (!store.activeSession) throw new Error("There is no active study session to end.");
    const endedAt = Math.max(Date.now(), Date.parse(store.activeSession.startedAt));
    const session = { ...store.activeSession, endedAt: new Date(endedAt).toISOString() };
    store.sessions.push(session);
    store.activeSession = null;
    writeStudyStore(store);
    renderStudyDashboard();
    return session;
  }

  function runStudyCommand(argument = "") {
    const command = argument.trim();
    const studyUrl = new URL(root.dataset.studyPath, document.baseURI);
    if (!command || command.toLocaleLowerCase() === "dashboard") {
      window.location.assign(studyUrl);
      return;
    }
    const startMatch = command.match(/^start(?:\s+([\s\S]+))?$/iu);
    const topic = startMatch ? (startMatch[1] || "").trim() : command;
    if (!topic && startMatch) {
      studyUrl.searchParams.set("start", "1");
      window.location.assign(studyUrl);
      return;
    }
    if (command.toLocaleLowerCase() === "stop") {
      try {
        const session = stopStudySession();
        setStudyStatus(`Session ended: ${session.topic} · ${formatStudyDuration(Date.parse(session.endedAt) - Date.parse(session.startedAt))}. Add a reflection on the Study page.`);
      } catch (error) {
        setStudyStatus(error.message, true);
      }
      return;
    }
    if (command.toLocaleLowerCase() === "status") {
      try {
        const active = readStudyStore().activeSession;
        setStudyStatus(active
          ? `Session running: ${active.topic} · ${formatStudyDuration(Date.now() - Date.parse(active.startedAt))}.`
          : "No study session is running.");
      } catch (error) {
        setStudyStatus(error.message, true);
      }
      return;
    }
    if (/^help$/iu.test(command)) {
      setStudyStatus("Use :study to open the dashboard, :study start topic to begin, :study status to check, or :study stop to finish.");
      return;
    }
    try {
      const session = startStudySession(topic);
      setStudyStatus(`Study session started: ${session.topic}${session.course ? ` · ${session.course}` : ""}. Use :study stop when you finish.`);
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  }

  function renderHomeStudyStatus(store = null) {
    if (!homeStudyStatus) return;
    try {
      const active = (store || readStudyStore()).activeSession;
      homeStudyStatus.textContent = active ? "ACTIVE" : "IDLE";
      if (homeSessionTopic) {
        homeSessionTopic.hidden = !active;
        homeSessionTopic.textContent = active ? active.topic : "";
      }
    } catch (error) {
      console.error("Could not read the local study session for the homepage status:", error);
      homeStudyStatus.textContent = "ERROR";
      if (homeSessionTopic) homeSessionTopic.hidden = true;
    }
  }

  function renderStudyDashboard() {
    if (!studyDashboard) {
      renderHomeStudyStatus();
      return;
    }
    try {
      const store = readStudyStore();
      renderHomeStudyStatus(store);
      const active = store.activeSession;
      studyStartForm.hidden = Boolean(active);
      studyActiveSession.hidden = !active;
      if (active) {
        studyActiveTopic.textContent = active.topic;
        studyActiveMeta.textContent = [
          active.course,
          new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })
            .format(new Date(active.startedAt)),
          active.noteTitle,
        ].filter(Boolean).join(" · ");
        studyActiveDuration.textContent = `Elapsed ${formatStudyDuration(Date.now() - Date.parse(active.startedAt))}`;
      }

      const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const recent = store.sessions.filter((session) => Date.parse(session.startedAt) >= weekStart);
      const recentMinutes = recent.reduce((total, session) =>
        total + Math.max(0, Date.parse(session.endedAt) - Date.parse(session.startedAt)), 0);
      studySessionCount.textContent = String(recent.length);
      studySessionMinutes.textContent = recentMinutes ? formatStudyDuration(recentMinutes) : "0 min";
      studyTopicCount.textContent = String(new Set(recent.map((session) => session.topic.toLocaleLowerCase())).size);

      studySessionList.replaceChildren();
      const sessions = [...store.sessions].sort((left, right) =>
        Date.parse(right.startedAt) - Date.parse(left.startedAt));
      if (!sessions.length) {
        const empty = document.createElement("li");
        empty.className = "study-history-empty";
        empty.textContent = "No completed sessions yet. Start with one course or question you want to understand better.";
        studySessionList.append(empty);
        return;
      }
      for (const session of sessions) {
        const item = document.createElement("li");
        item.className = "study-session-item";
        const title = document.createElement("h3");
        title.textContent = session.topic;
        const meta = document.createElement("p");
        const startedAt = new Date(session.startedAt);
        const endedAt = new Date(session.endedAt);
        const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(startedAt);
        meta.textContent = [
          session.course,
          dateLabel,
          formatStudyDuration(endedAt - startedAt),
        ].filter(Boolean).join(" · ");
        item.append(title, meta);
        if (session.noteUrl && session.noteTitle) {
          const noteLink = document.createElement("a");
          noteLink.href = new URL(session.noteUrl, document.baseURI).href;
          noteLink.textContent = `Related note: ${session.noteTitle}`;
          item.append(noteLink);
        }

        const form = document.createElement("form");
        form.className = "study-reflection-form";
        form.dataset.studyReflection = session.id;
        const reflectionLabel = document.createElement("label");
        reflectionLabel.textContent = "Reflection";
        const reflection = document.createElement("textarea");
        reflection.name = "reflection";
        reflection.maxLength = 2000;
        reflection.placeholder = "What did you understand, question, or connect?";
        reflection.value = session.reflection;
        reflectionLabel.append(reflection);
        const nextLabel = document.createElement("label");
        nextLabel.textContent = "Next action";
        const nextAction = document.createElement("input");
        nextAction.name = "nextAction";
        nextAction.type = "text";
        nextAction.maxLength = 300;
        nextAction.placeholder = "Optional: what to revisit";
        nextAction.value = session.nextAction;
        nextLabel.append(nextAction);
        const actions = document.createElement("div");
        actions.className = "study-session-actions";
        const save = document.createElement("button");
        save.type = "submit";
        save.textContent = "Save reflection";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.dataset.studyDelete = session.id;
        remove.textContent = "Delete session";
        actions.append(save, remove);
        form.append(reflectionLabel, nextLabel, actions);
        item.append(form);
        studySessionList.append(item);
      }
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  }

  function openStudyImportDialog() {
    if (!studyImportDialog) return;
    studyImportDialog.hidden = false;
    studyImportStatus.textContent = "";
    studyImportStatus.hidden = true;
    studyImportFile.value = "";
    studyImportFile.focus();
  }

  function closeStudyImportDialog() {
    if (!studyImportDialog) return;
    studyImportDialog.hidden = true;
    studyImportButton?.focus({ preventScroll: true });
  }

  async function importStudySessions() {
    const file = studyImportFile?.files?.[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!imported || imported.format !== "jpr-study-sessions" ||
          imported.version !== 1 || !Array.isArray(imported.sessions)) {
        throw new Error("This is not a supported JPR study-session export.");
      }
      const importedIds = new Set();
      for (const session of imported.sessions) {
        if (!isValidStudySession(session) || importedIds.has(session.id)) {
          throw new Error("The export contains an invalid or duplicate session.");
        }
        importedIds.add(session.id);
      }
      const store = readStudyStore();
      const existingIds = new Set(store.sessions.map((session) => session.id));
      const newSessions = imported.sessions.filter((session) => !existingIds.has(session.id));
      store.sessions.push(...newSessions);
      writeStudyStore(store);
      closeStudyImportDialog();
      renderStudyDashboard();
      setStudyStatus(`Imported ${newSessions.length} new session${newSessions.length === 1 ? "" : "s"}; existing records were kept.`);
    } catch (error) {
      studyImportStatus.textContent = error.message;
      studyImportStatus.hidden = false;
    }
  }

  function exportStudySessions() {
    try {
      const store = readStudyStore();
      const contents = JSON.stringify({
        format: "jpr-study-sessions",
        version: 1,
        exportedAt: new Date().toISOString(),
        sessions: store.sessions,
      }, null, 2);
      const blob = new Blob([contents], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `jpr-study-sessions-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStudyStatus("Completed study sessions exported. The active session, if any, remains on this device.");
    } catch (error) {
      setStudyStatus(error.message, true);
    }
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
    { id: "open-settings", title: "Open theme settings", detail: "Choose a colour scheme and appearance." },
    { id: "open-study-dashboard", title: "Open Study dashboard", detail: "Review local sessions and reflections." },
    { id: "start-study-session", title: "Start study session", detail: "Choose a topic and begin a local timer." },
    { id: "stop-study-session", title: "End study session", detail: "Finish the active local study timer." },
    { id: "toggle-editing", title: "Toggle note editing", detail: "Switch between the note and its Markdown source." },
    { id: "line-length", title: "Toggle readable line length", detail: "Change the note reading column width." },
    { id: "theme-amber", title: "Colour scheme: Default Amber", detail: "Warm amber phosphor." },
    { id: "theme-ibm", title: "Colour scheme: C:\\ IBM DOS", detail: "Cool blue monochrome phosphor." },
    { id: "theme-green", title: "Colour scheme: Default Green", detail: "Classic green phosphor." },
    { id: "theme-terminator", title: "Colour scheme: The Terminator", detail: "Skynet black, thermal red and infrared amber." },
    { id: "mode-dark", title: "Appearance: Dark", detail: "Use the dark version of the current colour scheme." },
    { id: "mode-light", title: "Appearance: Light", detail: "Use the light version of the current colour scheme." },
    { id: "save-draft", title: "Save draft", detail: "Sync a cloud draft when configured; otherwise keep it in this browser." },
    { id: "save-close", title: "Save and close (:wq)", detail: "Request a GitHub commit if signed in as pascowl." },
    { id: "download", title: "Download Markdown", detail: "Export this note to a .md file." },
    { id: "move-file", title: "Move current file to another folder", detail: "Move this Markdown file within Content/. Shortcut: Alt+M." },
    { id: "delete-file", title: "Delete current file", detail: "Move this Markdown file to Trash; it is permanently removed after 14 days." },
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
    const currentTheme = themes[root.dataset.theme] || themes.amber;
    const currentThemeId = `theme-${root.dataset.theme}`;
    const currentCommand = paletteCommands.find((command) => command.id === currentThemeId);
    if (currentCommand) {
      currentCommand.title = `Current theme: ${currentTheme.label}`;
      currentCommand.detail = "This theme is active.";
    }
    for (const command of paletteCommands) {
      if (command.id.startsWith("theme-") && command.id !== currentThemeId) {
        const themeName = command.id.slice("theme-".length);
        if (themes[themeName]) {
          command.title = `Colour scheme: ${themes[themeName].label}`;
          command.detail = themeName === "terminator"
            ? "Skynet black, thermal red and infrared amber."
            : themeName === "ibm"
              ? "Cool blue monochrome phosphor."
              : themeName === "green"
                ? "Classic green phosphor."
                : "Warm amber phosphor.";
        }
      }
    }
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
      editorInstance?.focus();
    }
  }

  function closeMoveFileDialog() {
    if (!moveFileDialog) return;
    moveFileDialog.hidden = true;
    if (editorOverlay && !editorOverlay.hidden) editorInstance?.focus();
  }

  function setMoveFileStatus(message) {
    if (!moveFileStatus) return;
    moveFileStatus.textContent = message;
    moveFileStatus.hidden = !message;
  }

  async function openMoveFileDialog() {
    if (!moveFileDialog || !editorOverlay || !editorInput || !sourcePath) {
      showCommandMessage("This page has no movable Markdown source.");
      return;
    }
    if (virtualEntry) {
      showCommandMessage("Save this new Markdown file to the repository before moving it.");
      return;
    }
    if (!apiBase) {
      showCommandMessage("File moves require the optional web editor service to be configured. No file was changed.");
      return;
    }
    if (!sessionId) {
      showCommandMessage("Sign in with the repository owner's GitHub account before moving a file.");
      return;
    }
    if (editorOverlay.hidden) await openEditor();
    if (editorOverlay.hidden) return;

    moveFileCurrent.textContent = `Current file: ${sourcePath}`;
    moveKind = "file";
    moveFileForm.querySelector('input[name="move-kind"][value="file"]').checked = true;
    const sourceFolder = sourcePath.slice(0, sourcePath.lastIndexOf("/"));
    const canMoveFolder = sourcePath.endsWith("/_index.md") && sourceFolder !== "Content";
    moveFileKind.hidden = !canMoveFolder;
    moveFileDestination.value = "";
    moveFileDestination.placeholder = "Choose a destination folder below";
    moveFileForm.querySelector('button[type="submit"]').textContent = "Move file";
    setMoveFileStatus("");
    moveFileDialog.hidden = false;
    void loadMoveTree();
    moveFileDestination.focus();
  }

  function normalizeMoveFolder() {
    let folder = moveFileDestination.value.trim().replace(/\\/gu, "/");
    if (!folder) throw new Error("Choose a destination folder.");
    if (folder.startsWith("Content/")) folder = folder.slice("Content/".length);
    else if (folder === "Content") folder = "";
    if (folder.startsWith("/") || folder.endsWith("/") || folder.includes("//")) {
      throw new Error("Enter a folder path under Content/ without a leading or trailing slash.");
    }
    const segments = folder ? folder.split("/") : [];
    if (segments.some((part) =>
      !part || part === "." || part === ".." || !/^[\p{Letter}\p{Number}_. -]+$/u.test(part),
    )) {
      throw new Error("Folder names may contain letters, numbers, spaces, dots, underscores, and hyphens.");
    }
    return `Content/${folder ? `${folder}/` : ""}`.replace(/\/$/u, "");
  }

  function getMoveDestination() {
    const parent = normalizeMoveFolder();
    const kind = moveKind;
    if (kind === "folder") {
      const sourceFolder = sourcePath.slice(0, sourcePath.lastIndexOf("/"));
      const folderName = sourceFolder.split("/").pop();
      const destinationFolder = `${parent}/${folderName}`;
      if (destinationFolder === sourceFolder || destinationFolder.startsWith(`${sourceFolder}/`)) {
        throw new Error("A folder cannot be moved into itself or one of its subfolders.");
      }
      if (moveTreePaths.includes(destinationFolder)) {
        throw new Error("A folder already exists at that destination.");
      }
      return { kind, targetPath: `${destinationFolder}/_index.md`, targetFolder: destinationFolder };
    }

    const filename = sourcePath.split("/").pop();
    const targetPath = `${parent}/${filename}`;
    if (targetPath === sourcePath) throw new Error("Choose a different destination folder.");
    if (moveTreePaths.includes(targetPath)) throw new Error("A file already exists at that destination.");
    return { kind, targetPath };
  }

  function isValidMoveFolder(path) {
    const sourceFolder = sourcePath.slice(0, sourcePath.lastIndexOf("/"));
    if (moveKind === "folder") {
      const folderName = sourceFolder.split("/").pop();
      const targetFolder = `${path}/${folderName}`;
      return targetFolder !== sourceFolder &&
        !targetFolder.startsWith(`${sourceFolder}/`) &&
        !moveTreePaths.includes(targetFolder);
    }
    return `${path}/${sourcePath.split("/").pop()}` !== sourcePath &&
      !moveTreePaths.includes(`${path}/${sourcePath.split("/").pop()}`);
  }

  function createMoveTree(paths) {
    const rootNode = { name: "Content", path: "Content", folders: new Map(), files: [] };
    for (const rawPath of paths) {
      if (typeof rawPath !== "string" || !rawPath.startsWith("Content/")) continue;
      const parts = rawPath.split("/");
      const isFile = rawPath.toLocaleLowerCase().endsWith(".md");
      const directoryParts = isFile ? parts.slice(1, -1) : parts.slice(1);
      let node = rootNode;
      let path = "Content";
      for (const part of directoryParts) {
        if (!/^[\p{Letter}\p{Number}_. -]+$/u.test(part) || part === "." || part === "..") break;
        path += `/${part}`;
        if (!node.folders.has(part)) {
          node.folders.set(part, { name: part, path, folders: new Map(), files: [] });
        }
        node = node.folders.get(part);
      }
      if (isFile) node.files.push({ name: parts[parts.length - 1], path: rawPath });
    }
    return rootNode;
  }

  function renderMoveTree(paths) {
    if (!moveFileTree) return;
    const rootNode = createMoveTree(paths);
    const rootList = document.createElement("ul");
    rootList.setAttribute("role", "group");
    const sourceFolder = sourcePath.slice(0, sourcePath.lastIndexOf("/"));

    function appendFolder(node, parent, depth) {
      const item = document.createElement("li");
      item.setAttribute("role", "none");
      const details = document.createElement("details");
      details.className = "move-tree-folder";
      details.open = node.path === "Content" || sourceFolder === node.path || sourceFolder.startsWith(`${node.path}/`);
      const summary = document.createElement("summary");
      const select = document.createElement("button");
      select.className = "move-tree-select";
      select.type = "button";
      select.textContent = `${node.name}/`;
      select.disabled = !isValidMoveFolder(node.path);
      select.title = select.disabled
        ? "This folder cannot be used as the destination."
        : `Move to ${node.path}`;
      select.setAttribute("aria-current", String(moveFileDestination.value ===
        (node.path === "Content" ? "Content" : node.path.slice("Content/".length))));
      select.style.setProperty("--tree-depth", String(depth));
      select.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (select.disabled) return;
        moveFileDestination.value = node.path === "Content" ? "Content" : node.path.slice("Content/".length);
        renderMoveTree(moveTreePaths);
        moveFileDestination.focus();
      });
      summary.append(select);
      details.append(summary);

      const children = document.createElement("ul");
      children.setAttribute("role", "group");
      for (const folder of [...node.folders.values()].sort((left, right) =>
        left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
      )) appendFolder(folder, children, depth + 1);
      for (const file of node.files.sort((left, right) =>
        left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
      )) {
        const fileItem = document.createElement("li");
        fileItem.setAttribute("role", "none");
        const fileLabel = document.createElement("span");
        fileLabel.className = "move-tree-file";
        fileLabel.setAttribute("role", "treeitem");
        fileLabel.textContent = file.name;
        if (file.path === sourcePath) fileLabel.setAttribute("aria-current", "true");
        fileItem.append(fileLabel);
        children.append(fileItem);
      }
      if (children.childElementCount) details.append(children);
      item.append(details);
      parent.append(item);
    }

    appendFolder(rootNode, rootList, 0);
    moveFileTree.replaceChildren(rootList);
  }

  async function loadMoveTree() {
    if (!moveFileTree) return;
    moveFileTree.textContent = "Loading folders…";
    try {
      let paths;
      if (apiBase && sessionId) {
        const result = await apiRequest("/api/tree", { token: sessionId });
        paths = result.paths;
      } else {
        const index = await getSearchIndex();
        paths = [...index.map((item) => item.sourcePath).filter(Boolean), sourcePath];
      }
      if (!Array.isArray(paths)) throw new TypeError("The content folder list was invalid.");
      moveTreePaths = [...new Set(["Content", ...paths])];
      renderMoveTree(moveTreePaths);
    } catch (error) {
      console.error("Could not load the content folder tree:", error);
      moveTreePaths = [sourcePath];
      renderMoveTree(moveTreePaths);
      setMoveFileStatus(`Could not load the live folder tree. You can enter a folder path manually. ${error.message}`);
    }
  }

  function routeForMarkdownPath(path) {
    let relative = path.slice("Content/".length)
      .replace(/(?:^|\/)(?:_index|index)\.md$/u, "")
      .replace(/\.md$/u, "");
    relative = relative.replace(/^\/+|\/+$/gu, "").toLowerCase();
    return `/${relative ? `${relative}/` : ""}`;
  }

  function updateLocationAfterMove(path) {
    let relative = path.slice("Content/".length)
      .replace(/(?:^|\/)(?:_index|index)\.md$/u, "")
      .replace(/\.md$/u, "");
    relative = relative.replace(/^\/+|\/+$/gu, "").toLowerCase();
    const siteRoot = new URL(root.dataset.dictionaryPath, document.baseURI).pathname
      .replace(/dictionary\/?$/u, "");
    const pathname = `${siteRoot}${relative ? `${relative}/` : ""}`;
    history.replaceState(null, "", `${pathname}${location.search}${location.hash}`);
  }

  function updateSourceAfterMove(destination, fileSha = "") {
    const previousPath = sourcePath;
    sourcePath = destination;
    document.body.dataset.sourcePath = destination;
    updateEditorFilePath();
    if (noteFilePath) noteFilePath.textContent = destination;
    updateLocationAfterMove(destination);
    if (fileSha) draftBaseSha = fileSha;
    publishedMarkdown = editorInput.value;
    draftState = "pushed";
    localStorage.removeItem(`pascowl:markdown-draft:${previousPath}`);
    saveLocalDraft();
    setDraftStatus("pushed", "Moved · GitHub Pages rebuilding");
    setEditorStatus(`Moved to ${destination}. GitHub Pages is rebuilding.`, "pushed");
  }

  async function moveCurrentFile(destination) {
    if (!apiBase) {
      throw new Error("File moves require the optional web editor service to be configured.");
    }
    if (!sessionId) {
      throw new Error("Sign in with the repository owner's GitHub account before moving a file.");
    }

    const saved = await persistDraftNow();
    if (!saved || !draftToken) {
      throw new Error("The current draft could not be synced. It is still saved in this browser; try again after sync succeeds.");
    }
    const result = await apiRequest("/api/move", {
      method: "POST",
      token: sessionId,
      body: {
        draftToken,
        targetPath: destination.targetPath,
        kind: destination.kind,
      },
    });
    updateSourceAfterMove(result.path, result.fileSha);
  }

  async function deleteCurrentFile() {
    if (!sourcePath || !editorInput || virtualEntry) {
      setEditorStatus("This page does not have a saved Markdown file to move to Trash.", "error");
      return;
    }
    if (!window.confirm(`Move ${sourcePath} to Trash? It will be permanently removed from the active branch after 14 days.`)) {
      return;
    }
    if (!apiBase) {
      setEditorStatus("Moving a file to Trash requires the optional web editor service to be configured. No file was changed.", "error");
      return;
    }
    if (!sessionId) {
      setEditorStatus("Sign in with the repository owner's GitHub account before moving a file to Trash. No file was changed.", "error");
      return;
    }

    try {
      const saved = await persistDraftNow();
      if (!saved || !draftToken) {
        setEditorStatus("The note could not be synced before moving to Trash. It remains unchanged.", "error");
        return;
      }
      const result = await apiRequest("/api/trash", {
        method: "POST",
        token: sessionId,
        body: { draftToken },
      });
      localStorage.removeItem(`pascowl:markdown-draft:${sourcePath}`);
      localStorage.removeItem(`pascowl:markdown-draft:${draftToken}`);
      setDraftToken("");
      setEditorStatus(`Moved to Trash. GitHub commit: ${result.commitUrl || "complete"}. The file will be purged after 14 days.`, "pushed");
      const sectionPath = sourcePath.startsWith("Content/Courses/")
        ? root.dataset.coursesPath
        : root.dataset.dictionaryPath;
      window.setTimeout(() => location.assign(sectionPath), 1500);
    } catch (error) {
      console.error("Could not move the current Markdown file to Trash:", error);
      setEditorStatus(`Could not move this note to Trash. ${error.message}`, "error");
    }
  }

  function runPaletteCommand(id) {
    closeCommandPalette();
    if (id === "open-settings") window.location.assign(`${root.dataset.homePath}settings/`);
    else if (id === "open-study-dashboard") window.location.assign(root.dataset.studyPath);
    else if (id === "start-study-session") {
      const studyUrl = new URL(root.dataset.studyPath, document.baseURI);
      studyUrl.searchParams.set("start", "1");
      window.location.assign(studyUrl);
    } else if (id === "stop-study-session") runStudyCommand("stop");
    else if (id === "toggle-editing") toggleNoteEditing();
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
    else if (id === "move-file") void openMoveFileDialog();
    else if (id === "delete-file") void deleteCurrentFile();
  }

  commandPaletteInput?.addEventListener("input", () => {
    paletteSelection = 0;
    renderPaletteCommands(commandPaletteInput.value);
  });

  moveFileForm?.querySelectorAll('input[name="move-kind"]').forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      moveKind = input.value;
      const submitButton = moveFileForm.querySelector('button[type="submit"]');
      if (submitButton) submitButton.textContent = moveKind === "folder" ? "Move folder" : "Move file";
      renderMoveTree(moveTreePaths);
    });
  });

  moveFileForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = moveFileForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    try {
      const destination = getMoveDestination();
      setMoveFileStatus("Saving and moving file…");
      await moveCurrentFile(destination);
      closeMoveFileDialog();
      showCommandMessage(destination.kind === "folder"
        ? `Moved folder to ${destination.targetFolder}.`
        : `Moved file to ${destination.targetPath}.`);
    } catch (error) {
      console.error("Could not move the Markdown file:", error);
      setMoveFileStatus(error instanceof Error ? error.message : String(error));
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
  moveFileCancel?.addEventListener("click", closeMoveFileDialog);

  async function saveAndQuit() {
    if (!editorOverlay || editorOverlay.hidden) {
      showCommandMessage("Type :vi first to edit this page.");
      return;
    }
    if (!apiBase || virtualEntry) {
      setDraftStatus("local", "Local draft");
      saveLocalDraft();
      applyDraftToPage(editorInput.value);
      closeEditor();
      const message = virtualEntry
        ? `Saved this new note in the browser only at ${sourcePath}. Use Create on GitHub or :download to add it to the repository.`
        : "Saved as a local draft in this browser. It is not on GitHub; use :download to export it.";
      showCommandMessage(message);
      return;
    }
    const synced = await persistDraftNow();
    if (!synced) {
      setEditorStatus("Could not sync the draft. It remains saved on this device; no GitHub save was attempted.", "local");
      return;
    }
    if (!sessionId) {
      setEditorStatus("Draft synced. Sign in as pascowl to commit it.");
      rememberGitHubCommit(true);
      const started = await beginGitHubLogin();
      if (!started) sessionStorage.removeItem(commitAfterAuthKey);
      return;
    }
    try {
      const commitText = await commitWebDraft();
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

  async function commitWebDraft() {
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
      setDraftStatus("pushed", "GitHub saved · Deploying");
    }
    saveLocalDraft();
    return commitText;
  }

  async function saveToGitHub(closeAfterCommit = false) {
    if (!apiBase || virtualEntry || !editorInput) return;
    githubSaveBusy = true;
    updateGitHubSaveButton();
    try {
      if (!sessionId) {
        rememberGitHubCommit();
        setEditorStatus("Syncing this draft before GitHub sign-in…", "cloud");
        const started = await beginGitHubLogin();
        if (!started) sessionStorage.removeItem(commitAfterAuthKey);
        return;
      }
      const synced = await persistDraftNow();
      if (!synced || !draftToken) {
        setEditorStatus("Could not sync the draft, so no GitHub commit was attempted. The local copy is safe.", "error");
        return;
      }
      const commitText = await commitWebDraft();
      setEditorStatus(`${commitText} Your recovery draft is kept.`, draftState);
      if (closeAfterCommit) closeEditor();
    } catch (error) {
      console.error("Could not save the note to GitHub:", error);
      if (error.status === 401) {
        sessionStorage.removeItem(sessionStorageKey);
        sessionId = "";
        setAuthState("signed-out", "Sign in with GitHub");
        rememberGitHubCommit();
        setEditorStatus("GitHub sign-in expired. Reconnect to commit this safely synced draft.", "cloud");
        const started = await beginGitHubLogin();
        if (!started) sessionStorage.removeItem(commitAfterAuthKey);
      } else {
        setDraftStatus("error", "Commit failed · Draft safe");
        saveLocalDraft();
        setEditorStatus(`GitHub did not save the note. Your draft is still safe. ${error.message}`, "error");
      }
    } finally {
      githubSaveBusy = false;
      updateGitHubSaveButton();
    }
  }

  if (editorRuntime && editorHost && editorInput) {
    try {
      editorInstance = editorRuntime.createEditor(editorHost, editorInput.value, {
        onChange(content) {
          editorInput.value = content;
          editorChangeRevision += 1;
          if (!suppressEditorChanges) scheduleDraftSync();
        },
        onModeChange(label, mode) {
          setVimInputMode(mode);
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
        study: runStudyCommand,
        download: downloadMarkdown,
        newNote: () => openNewNoteDialog(),
        colorscheme: applyThemeCommand,
        mode: applyModeCommand,
        readable() {
          const readable = toggleReadableLineLength();
          setEditorStatus(`Readable line length ${readable ? "enabled" : "disabled"}.`);
        },
        commands: openCommandPalette,
      });
      updateEditorTitle(editorInput.value);
    } catch (error) {
      console.error("Could not start the Markdown editor:", error);
      setEditorStatus("The Markdown editor could not start. Reload the page and check the browser console.");
    }
  }

  const githubAuthResult = new URLSearchParams(location.search).get("github");
  finishAuthRedirect();
  draftToken = new URLSearchParams(location.hash.slice(1)).get("draft") || "";
  const savedDraft = readLocalDraft("");
  if (savedDraft && editorInput) {
    editorInput.value = savedDraft.content;
    draftBaseSha = savedDraft.baseSha || "";
    const savedState = ["cloud", "pushed", "error", "local"].includes(savedDraft.syncState)
      ? savedDraft.syncState
      : "local";
    if (!virtualEntry && savedDraft.content === publishedMarkdown) {
      setDraftStatus("pushed", "Pushed");
      saveLocalDraft();
    } else {
      const savedLabels = {
        cloud: "Cloud draft",
        pushed: "Saved to GitHub · Pages rebuilding",
        error: "Sync error · Local copy safe",
        local: "Local draft",
      };
      setDraftStatus(savedState, savedLabels[savedState]);
    }
  }
  updateGitHubSaveButton();
  updateAuthStatus();
  if (githubAuthResult) {
    const pendingCommit = getPendingGitHubCommit();
    sessionStorage.removeItem(commitAfterAuthKey);
    if (githubAuthResult === "connected" && pendingCommit) {
      window.setTimeout(async () => {
        await openEditor(true);
        if (editorOverlay && !editorOverlay.hidden) {
          await saveToGitHub(pendingCommit.closeAfterCommit === true);
        }
      }, 0);
    } else if (pendingCommit) {
      showCommandMessage("GitHub sign-in did not finish. Your draft is still safe; reconnect and try saving again.");
    }
  }

  authControl?.addEventListener("click", () => {
    if (authControl.dataset.authState === "signed-in") signOut();
    else beginGitHubLogin();
  });

  noteEditButton?.addEventListener("click", () => openEditor());
  editorFullscreen?.addEventListener("click", toggleEditorFullscreen);
  readableToggle?.addEventListener("click", () => {
    const enabled = toggleReadableLineLength();
    const message = `Readable line length ${enabled ? "enabled" : "disabled"}.`;
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  });
  editorCloseButton?.addEventListener("click", closeEditor);
  editorMode?.addEventListener("click", () => editorInstance?.toggleMode());
  githubSaveButton?.addEventListener("click", () => {
    if (apiBase && !virtualEntry) void saveToGitHub();
    else void openGitHubWebEditor();
  });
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

  const currentUrl = new URL(location.href);
  const openLinkedNoteForEditing = currentUrl.searchParams.get("edit") === "1";
  const openedFromGraph = currentUrl.searchParams.get("graph") === "1";
  if (virtualEntry && !openedFromGraph) {
    openEditor();
  } else if (openLinkedNoteForEditing) {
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

  async function toggleZenMode() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.fullscreenEnabled) {
        await document.documentElement.requestFullscreen();
      } else {
        throw new Error("Fullscreen mode is not supported in this browser.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      showCommandMessage(`Could not toggle zen mode: ${message}`);
    }
  }

  window.addEventListener("keydown", (event) => {
    const hasAlt = event.altKey || event.getModifierState("Alt");
    const isAltGraph = event.getModifierState("AltGraph");
    const isZenShortcut = hasAlt && !isAltGraph && !event.ctrlKey && !event.metaKey &&
      (event.code === "KeyZ" || event.key.toLocaleLowerCase() === "z");
    if (!isZenShortcut) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    void toggleZenMode();
  }, true);

  function applyModeCommand(value = "") {
    const requestedMode = value.trim().toLocaleLowerCase();
    const mode = requestedMode || (root.dataset.mode === "light" ? "dark" : "light");
    if (!setMode(mode)) {
      const message = "Use :mode light or :mode dark.";
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
      return;
    }
    const message = `${mode[0].toLocaleUpperCase()}${mode.slice(1)} mode enabled.`;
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
      terminator: "terminator",
      "the terminator": "terminator",
      skynet: "terminator",
    };
    const themeName = schemes[normalized];
    if (!themeName) {
      const message = "Use :colorscheme amber|ibm|green|terminator, or :mode light|dark.";
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
      return;
    }
    setTheme(themeName);
    const message = `Colour scheme: ${themes[themeName].label}.`;
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  }

  function openNewNoteDialog(initialTitle = "") {
    if (!newNoteDialog || !newNoteCourseSelect || !newNoteName) {
      showCommandMessage("New Markdown files can be created from the homepage or a course page.");
      return;
    }
    const courseMatch = sourcePath.match(/^Content\/Courses\/([^/]+)\//u);
    const preferredCourse = courseMatch ? `Courses/${courseMatch[1]}/` : "";
    newNoteCourseSelect.value = [...newNoteCourseSelect.options]
      .find((option) => preferredCourse
        ? option.value.replace(/\/+$/u, "").toLocaleLowerCase() === preferredCourse.replace(/\/+$/u, "").toLocaleLowerCase()
        : option.value === "Content")?.value || "";
    newNoteName.value = initialTitle;
    newNoteStatus.hidden = true;
    newNoteStatus.textContent = "";
    newNoteDialog.hidden = false;
    (newNoteCourseSelect.value ? newNoteName : newNoteCourseSelect).focus();
  }

  function closeNewNoteDialog() {
    if (!newNoteDialog) return;
    newNoteDialog.hidden = true;
    if (editorOverlay && !editorOverlay.hidden) editorInstance?.focus();
    else if (commandInput) commandInput.focus();
    else noteEditButton?.focus();
  }

  async function createMarkdownFile(event) {
    event.preventDefault();
    const option = newNoteCourseSelect?.selectedOptions[0];
    const title = newNoteName?.value.trim() || "";
    if (!option?.value || !option.dataset.url || !title) {
      newNoteStatus.textContent = "Choose a folder and enter a file title.";
      newNoteStatus.hidden = false;
      return;
    }
    const slug = slugify(title);
    if (!slug) {
      newNoteStatus.textContent = "Enter a title containing at least one letter or number.";
      newNoteStatus.hidden = false;
      return;
    }

    const isRootFile = option.value === "Content";
    const filePath = isRootFile
      ? `Content/${slug}.md`
      : `Content/${option.value.replace(/\/+$/u, "")}/${slug}.md`;
    const submitButton = newNoteForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    newNoteStatus.textContent = "Checking the folder…";
    newNoteStatus.hidden = false;
    try {
      const index = await getSearchIndex();
      if (index.some((item) => item.sourcePath === filePath)) {
        newNoteStatus.textContent = `A note already exists at ${filePath}.`;
        return;
      }
      const target = new URL(option.dataset.url, document.baseURI);
      target.searchParams.set(isRootFile ? "newFile" : "newNote", title);
      window.location.assign(target.href);
    } catch (error) {
      console.error("Could not check the folder before creating a Markdown file:", error);
      newNoteStatus.textContent = `Could not verify the folder. ${error.message}`;
    } finally {
      submitButton.disabled = false;
    }
  }

  function graphKey(value) {
    const clean = value.trim().split("|", 1)[0].split("#", 1)[0].split("?", 1)[0];
    const name = clean.replace(/\\/gu, "/").replace(/\/+$/gu, "").split("/").pop() || clean;
    return slugify(name.replace(/\.md$/iu, ""));
  }

  function normalizeGraphPath(value) {
    const segments = [];
    for (const segment of value.replace(/\\/gu, "/").split("/")) {
      if (!segment || segment === ".") continue;
      if (segment === "..") segments.pop();
      else segments.push(segment);
    }
    return segments.join("/").toLocaleLowerCase();
  }

  function graphRouteKey(value) {
    return value.replace(/\/+$/gu, "") || "/";
  }

  function graphElement(name, attributes = {}) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  }

  function graphLinkUrl(node) {
    const target = new URL(node.url, document.baseURI);
    target.searchParams.delete("edit");
    if (node.type === "missing") target.searchParams.set("graph", "1");
    return target.href;
  }

  async function renderFileGraph() {
    if (!graphPanel || !graphSidebar || graphSidebar.hidden || !graphCanvas || !graphStatus ||
        document.body.dataset.editMode === "true") return;
    if (graphAnimationFrame) window.cancelAnimationFrame(graphAnimationFrame);
    graphAnimationFrame = 0;
    graphCanvas.replaceChildren();
    graphStatus.hidden = true;
    graphStatus.textContent = "";
    try {
      const index = await getSearchIndex();
      if (graphSidebar.hidden || document.body.dataset.editMode === "true") return;
      const nodes = index
        .filter((item) => item.sourcePath?.startsWith("Content/") && item.url && item.title)
        .map((item) => ({ ...item, id: item.sourcePath, links: Array.isArray(item.links) ? item.links : [] }));
      const lookup = new Map();
      const bySourcePath = new Map();
      const byRoute = new Map();
      const addLookup = (node) => {
        bySourcePath.set(normalizeGraphPath(node.sourcePath || node.id), node);
        if (node.url) {
          const route = graphRouteKey(new URL(node.url, document.baseURI).pathname);
          byRoute.set(route, node);
        }
        for (const key of [graphKey(node.title), graphKey(node.sourcePath || node.id), graphKey(node.url || "")]) {
          if (!key) continue;
          const matches = lookup.get(key) || [];
          if (!matches.some((item) => item.id === node.id)) matches.push(node);
          lookup.set(key, matches);
        }
      };
      for (const node of nodes) {
        addLookup(node);
      }
      const resolve = (source, target) => {
        let cleanTarget = target.trim().split("|", 1)[0].split("#", 1)[0].split("?", 1)[0].trim();
        if (!cleanTarget) return null;
        try {
          cleanTarget = decodeURIComponent(cleanTarget);
        } catch (error) {
          if (!(error instanceof URIError)) throw error;
          console.warn(`Could not decode Markdown graph link "${target}".`, error);
        }
        const key = graphKey(cleanTarget);
        const titleMatches = lookup.get(key) || [];
        if (!/[\\/]/u.test(cleanTarget) && !/\.md$/iu.test(cleanTarget)) {
          return titleMatches.find((item) => item.type === "dictionary") || titleMatches[0] || null;
        }

        const sourceDirectory = (source.sourcePath || source.id).replace(/\\/gu, "/").split("/").slice(0, -1).join("/");
        const pathTarget = cleanTarget.startsWith("/") || /^Content\//iu.test(cleanTarget)
          ? cleanTarget.replace(/^\/+/u, "")
          : `${sourceDirectory}/${cleanTarget}`;
        const pathMatch = bySourcePath.get(normalizeGraphPath(
          pathTarget,
        ));
        if (pathMatch) return pathMatch;
        const route = graphRouteKey(new URL(cleanTarget, new URL(source.url, document.baseURI)).pathname);
        const routeMatch = byRoute.get(route);
        if (routeMatch) return routeMatch;
        const matches = titleMatches;
        return matches.find((item) => item.type === "dictionary") || matches[0] || null;
      };
      const ensureTarget = (source, target) => {
        const existing = resolve(source, target);
        if (existing) return existing;
        const title = target.trim().split("|", 1)[0].split("#", 1)[0].trim();
        const slug = slugify(title);
        if (!slug) return null;
        if (/[\\/]/u.test(title) || /\.md$/iu.test(title)) return null;
        const id = `Content/dictionary/${slug}.md`;
        const known = nodes.find((node) => node.id === id);
        if (known) return known;
        const url = new URL(root.dataset.dictionaryPath, document.baseURI);
        url.searchParams.set("newEntry", title);
        const missing = { id, title, url: url.href, links: [], type: "missing" };
        nodes.push(missing);
        addLookup(missing);
        return missing;
      };
      const edgeMap = new Map();
      for (const node of [...nodes]) {
        for (const target of node.links) {
          const other = ensureTarget(node, target);
          if (!other || other.id === node.id) continue;
          const [a, b] = [node.id, other.id].sort();
          edgeMap.set(`${a}\u0000${b}`, { source: a, target: b });
        }
      }

      const focusId = sourcePath || virtualEntry?.sourcePath || "";
      let focus = nodes.find((node) => node.id === focusId);
      if (!focus && virtualEntry) {
        focus = {
          id: virtualEntry.sourcePath,
          title: virtualEntry.title,
          url: `${window.location.pathname}?newFile=${encodeURIComponent(virtualEntry.title)}`,
          links: [],
        };
        nodes.push(focus);
        addLookup(focus);
        const linkPattern = /\[\[([^[\]]+)\]\]/gu;
        for (const match of editorInput?.value.matchAll(linkPattern) || []) {
          const other = ensureTarget(focus, match[1]);
          if (!other || other.id === focus.id) continue;
          const [a, b] = [focus.id, other.id].sort();
          edgeMap.set(`${a}\u0000${b}`, { source: a, target: b });
        }
      }
      if (!focus) {
        graphStatus.textContent = "This page has no Markdown file in Content/.";
        graphStatus.hidden = false;
        return;
      }
      const allEdges = [...edgeMap.values()];
      const neighbors = new Map(nodes.map((node) => [node.id, new Set()]));
      for (const edge of allEdges) {
        neighbors.get(edge.source)?.add(edge.target);
        neighbors.get(edge.target)?.add(edge.source);
      }
      const included = new Set([focus.id]);
      const graphDepthMap = new Map([[focus.id, 0]]);
      let frontier = [focus.id];
      for (let level = 0; level < 2; level += 1) {
        const next = [];
        for (const id of frontier) {
          for (const neighbor of neighbors.get(id) || []) {
            const node = nodes.find((item) => item.id === neighbor);
            if (included.has(neighbor) || !node || node.type === "missing") continue;
            if (included.size >= 100) continue;
            included.add(neighbor);
            graphDepthMap.set(neighbor, level + 1);
            next.push(neighbor);
          }
        }
        frontier = next;
      }

      const visibleNodes = nodes.filter((node) => included.has(node.id));
      const visibleNodeIds = new Set(visibleNodes.map((node) => node.id));
      const visibleEdges = allEdges.filter((edge) =>
        visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target));
      const width = 360;
      const height = 360;
      const center = { x: width / 2, y: height / 2 };
      const positioned = visibleNodes.map((node, index) => {
        const angle = (index / Math.max(visibleNodes.length, 1)) * Math.PI * 2;
        const cached = graphPositionCache.get(node.id);
        const radius = 80 + (index % 3) * 12;
        const degree = neighbors.get(node.id)?.size || 0;
        return {
          ...node,
          x: cached?.x ?? (node.id === focus.id ? center.x : center.x + Math.cos(angle) * radius),
          y: cached?.y ?? (node.id === focus.id ? center.y : center.y + Math.sin(angle) * radius),
          vx: 0,
          vy: 0,
          pinned: graphPinnedNodeIds.has(node.id),
          radius: Math.min(13, (node.id === focus.id ? 8 : 5) + Math.sqrt(degree) * 2),
          graphDepth: graphDepthMap.get(node.id) ?? 2,
          degree,
        };
      });
      const positions = new Map(positioned.map((node) => [node.id, node]));
      const viewport = graphElement("g", { class: "graph-viewport" });
      graphCanvas.append(viewport);
      const edgeElements = [];
      for (const edge of visibleEdges) {
        const path = graphElement("path", { class: "graph-edge", fill: "none" });
        edgeElements.push({ edge, path });
        viewport.append(path);
      }
      const nodeElements = new Map();
      for (const node of positioned) {
        const group = graphElement("g", {
          class: `graph-node${node.id === focus.id ? " is-current is-hot" : node.graphDepth === 1 ? " is-warm" : " is-cold"}${node.type === "missing" ? " is-missing" : ""}`,
          role: "link",
          tabindex: "0",
          "aria-label": `Open ${node.title}`,
        });
        group.style.animationDelay = `${Math.min(nodeElements.size * 18, 500)}ms`;
        group.append(graphElement("circle", { r: node.radius }));
        const labelFontSize = Number.parseFloat(graphCanvas.style.getPropertyValue("--graph-node-font-size")) || 14;
        const estimatedLabelWidth = node.title.length * labelFontSize * 0.62;
        const labelWidth = Math.min(width - 28, estimatedLabelWidth);
        const labelCenterX = Math.max(
          14 + labelWidth / 2,
          Math.min(width - 14 - labelWidth / 2, node.x),
        );
        const label = graphElement("text", {
          x: labelCenterX - node.x,
          y: -(node.radius + 8),
          "text-anchor": "middle",
        });
        label.textContent = node.title;
        if (estimatedLabelWidth > labelWidth) {
          label.setAttribute("textLength", labelWidth);
          label.setAttribute("lengthAdjust", "spacingAndGlyphs");
        }
        group.append(label);
        const signalText = node.id === focus.id
          ? "CURRENT"
          : node.graphDepth === 1
            ? `DIRECT · ${String(node.degree).padStart(2, "0")} LINKS`
            : `DEPTH ${String(node.graphDepth).padStart(2, "0")}`;
        const signalFontSize = Number.parseFloat(graphCanvas.style.getPropertyValue("--graph-signal-font-size")) || 9;
        const estimatedSignalWidth = signalText.length * signalFontSize * 0.62;
        const signalWidth = Math.min(width - 28, estimatedSignalWidth);
        const signalCenterX = Math.max(
          14 + signalWidth / 2,
          Math.min(width - 14 - signalWidth / 2, node.x),
        );
        const signal = graphElement("text", {
          class: "graph-signal",
          x: signalCenterX - node.x,
          y: node.radius + 16,
          "text-anchor": "middle",
        });
        signal.textContent = signalText;
        if (estimatedSignalWidth > signalWidth) {
          signal.setAttribute("textLength", signalWidth);
          signal.setAttribute("lengthAdjust", "spacingAndGlyphs");
        }
        group.append(signal);
        nodeElements.set(node.id, group);
        const navigate = () => {
          if (node.id === focus.id) return;
          window.location.assign(graphLinkUrl(node));
        };
        group.addEventListener("pointerdown", (event) => {
          if (event.button !== 0) return;
          event.stopPropagation();
          draggingNode = node;
          dragPointerStart = { x: event.clientX, y: event.clientY };
          const point = toGraphPoint(event);
          dragOffset = { x: node.x - point.x, y: node.y - point.y };
          pointerDragged = false;
          group.setPointerCapture(event.pointerId);
        });
        group.addEventListener("click", (event) => {
          if (suppressClickNodeId === node.id) {
            suppressClickNodeId = "";
            event.preventDefault();
            return;
          }
          navigate();
        });
        group.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigate();
          }
        });
        group.addEventListener("pointerenter", () => setActiveNode(node.id));
        group.addEventListener("pointerleave", () => {
          if (draggingNode !== node && document.activeElement !== group) setActiveNode(focus.id);
        });
        group.addEventListener("focus", () => setActiveNode(node.id));
        group.addEventListener("blur", () => setActiveNode(focus.id));
        viewport.append(group);
      }
      let zoom = 1;
      let translateX = 0;
      let translateY = 0;
      let panning = null;
      let draggingNode = null;
      let dragPointerStart = null;
      let dragOffset = null;
      let pointerDragged = false;
      let suppressClickNodeId = "";
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        root.dataset.terminatorMotion === "reduced";
      let alpha = prefersReducedMotion ? 0 : 1;

      const toSvgPoint = (event) => {
        const point = graphCanvas.createSVGPoint();
        point.x = event.clientX;
        point.y = event.clientY;
        const matrix = graphCanvas.getScreenCTM();
        if (!matrix) return center;
        const transformed = point.matrixTransform(matrix.inverse());
        return { x: transformed.x, y: transformed.y };
      };
      const toGraphPoint = (event) => {
        const point = toSvgPoint(event);
        return { x: (point.x - translateX) / zoom, y: (point.y - translateY) / zoom };
      };
      const updateViewport = () => {
        viewport.setAttribute("transform", `translate(${translateX} ${translateY}) scale(${zoom})`);
      };
      const updatePositions = () => {
        for (const { edge, path } of edgeElements) {
          const a = positions.get(edge.source);
          const b = positions.get(edge.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.max(1, Math.hypot(dx, dy));
          const bend = Math.min(44, Math.max(14, distance * 0.15));
          const controlX = (a.x + b.x) / 2 - (dy / distance) * bend;
          const controlY = (a.y + b.y) / 2 + (dx / distance) * bend;
          path.setAttribute("d", `M ${a.x} ${a.y} Q ${controlX} ${controlY} ${b.x} ${b.y}`);
        }
        for (const node of positioned) {
          nodeElements.get(node.id)?.setAttribute("transform", `translate(${node.x} ${node.y})`);
          graphPositionCache.set(node.id, { x: node.x, y: node.y });
        }
      };
      const setZoom = (factor, point = center) => {
        const graphPoint = { x: (point.x - translateX) / zoom, y: (point.y - translateY) / zoom };
        zoom = Math.min(3.2, Math.max(0.45, zoom * factor));
        translateX = point.x - graphPoint.x * zoom;
        translateY = point.y - graphPoint.y * zoom;
        updateViewport();
      };
      const setActiveNode = (nodeId) => {
        const selected = positions.get(nodeId) || focus;
        const activeNeighbors = neighbors.get(selected.id) || new Set();
        for (const [id, element] of nodeElements) {
          const isActive = id === selected.id;
          const isNeighbor = activeNeighbors.has(id);
          element.classList.toggle("is-active", isActive);
          element.classList.toggle("is-neighbor", isNeighbor);
          element.classList.toggle("is-muted", !isActive && !isNeighbor && nodeId !== focus.id);
        }
        for (const { edge, path } of edgeElements) {
          const isActive = edge.source === selected.id || edge.target === selected.id;
          path.classList.toggle("is-active", isActive);
          path.classList.toggle("is-muted", !isActive && nodeId !== focus.id);
        }
      };
      const scheduleSimulation = () => {
        if (prefersReducedMotion) {
          alpha = 0;
          updatePositions();
          return;
        }
        if (alpha <= 0 || graphAnimationFrame) return;
        graphAnimationFrame = window.requestAnimationFrame(animate);
      };
      const animate = () => {
        graphAnimationFrame = 0;
        if (graphSidebar.hidden || document.body.dataset.editMode === "true") return;
        if (alpha <= 0) {
          updatePositions();
          return;
        }
        const forces = new Map(positioned.map((node) => [node.id, { x: 0, y: 0 }]));
        for (let i = 0; i < positioned.length; i += 1) {
          for (let j = i + 1; j < positioned.length; j += 1) {
            const a = positioned[i];
            const b = positioned[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let distance = Math.hypot(dx, dy);
            if (distance < 0.01) {
              dx = 0.1 * (i + 1);
              dy = 0.1 * (j + 1);
              distance = Math.hypot(dx, dy);
            }
            const repel = 2400 / Math.max(400, distance * distance);
            const collide = Math.max(0, a.radius + b.radius + 24 - distance) * 0.018;
            const strength = repel + collide;
            const forceA = forces.get(a.id);
            const forceB = forces.get(b.id);
            forceA.x -= dx / distance * strength;
            forceA.y -= dy / distance * strength;
            forceB.x += dx / distance * strength;
            forceB.y += dy / distance * strength;
          }
        }
        for (const edge of visibleEdges) {
          const a = positions.get(edge.source);
          const b = positions.get(edge.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.max(1, Math.hypot(dx, dy));
          const strength = (distance - 105) * 0.0032;
          forces.get(a.id).x += dx / distance * strength;
          forces.get(a.id).y += dy / distance * strength;
          forces.get(b.id).x -= dx / distance * strength;
          forces.get(b.id).y -= dy / distance * strength;
        }

        for (const node of positioned) {
          if (node.id === focus.id || node.pinned || node === draggingNode) continue;
          const force = forces.get(node.id);
          node.vx = (node.vx + (force.x + (center.x - node.x) * 0.00035) * alpha) * 0.84;
          node.vy = (node.vy + (force.y + (center.y - node.y) * 0.00035) * alpha) * 0.84;
          node.x = Math.min(width - 48, Math.max(48, node.x + node.vx));
          node.y = Math.min(height - 35, Math.max(35, node.y + node.vy));
        }
        updatePositions();
        alpha *= 0.965;
        if (alpha > 0.025) scheduleSimulation();
        else {
          for (const node of positioned) {
            node.vx = 0;
            node.vy = 0;
          }
        }
      };

      graphCanvas.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || event.target instanceof Element && event.target.closest(".graph-node")) return;
        const point = toSvgPoint(event);
        panning = { pointerId: event.pointerId, x: point.x, y: point.y, translateX, translateY };
        graphCanvas.setPointerCapture(event.pointerId);
        graphCanvas.classList.add("is-panning");
      });
      graphCanvas.addEventListener("pointermove", (event) => {
        if (draggingNode && dragPointerStart && dragOffset) {
          if (Math.hypot(event.clientX - dragPointerStart.x, event.clientY - dragPointerStart.y) > 3) {
            pointerDragged = true;
          }
          const point = toGraphPoint(event);
          const nextX = Math.min(width - 55, Math.max(55, point.x + dragOffset.x));
          const nextY = Math.min(height - 35, Math.max(35, point.y + dragOffset.y));
          const deltaX = nextX - draggingNode.x;
          const deltaY = nextY - draggingNode.y;
          draggingNode.x = nextX;
          draggingNode.y = nextY;
          draggingNode.vx = 0;
          draggingNode.vy = 0;
          const followOffsets = new Map();
          let frontier = [draggingNode.id];
          for (const weight of [0.85, 0.5]) {
            const nextFrontier = [];
            for (const nodeId of frontier) {
              for (const neighborId of neighbors.get(nodeId) || []) {
                if (neighborId === draggingNode.id || followOffsets.has(neighborId) ||
                    !positions.has(neighborId)) continue;
                followOffsets.set(neighborId, weight);
                nextFrontier.push(neighborId);
              }
            }
            frontier = nextFrontier;
          }
          for (const [nodeId, weight] of followOffsets) {
            const connectedNode = positions.get(nodeId);
            connectedNode.x = Math.min(width - 48, Math.max(48, connectedNode.x + deltaX * weight));
            connectedNode.y = Math.min(height - 35, Math.max(35, connectedNode.y + deltaY * weight));
            connectedNode.vx = 0;
            connectedNode.vy = 0;
          }
          updatePositions();
          return;
        }
        if (panning?.pointerId === event.pointerId) {
          const point = toSvgPoint(event);
          translateX = panning.translateX + point.x - panning.x;
          translateY = panning.translateY + point.y - panning.y;
          updateViewport();
        }
      });
      graphCanvas.addEventListener("pointerup", (event) => {
        if (draggingNode) {
          if (pointerDragged) {
            suppressClickNodeId = draggingNode.id;
            draggingNode.pinned = true;
            graphPinnedNodeIds.add(draggingNode.id);
            alpha = Math.max(alpha, 0.42);
            scheduleSimulation();
          }
          draggingNode = null;
          dragPointerStart = null;
          dragOffset = null;
          pointerDragged = false;
        }
        if (panning?.pointerId === event.pointerId) {
          panning = null;
          graphCanvas.classList.remove("is-panning");
        }
      });
      graphCanvas.addEventListener("pointercancel", () => {
        draggingNode = null;
        dragPointerStart = null;
        dragOffset = null;
        panning = null;
        graphCanvas.classList.remove("is-panning");
      });
      graphCanvas.addEventListener("wheel", (event) => {
        event.preventDefault();
        setZoom(Math.exp(-event.deltaY * 0.0012), toSvgPoint(event));
      }, { passive: false });
      graphCanvas.addEventListener("keydown", (event) => {
        if (event.target !== graphCanvas) return;
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          const amount = event.shiftKey ? 60 : 28;
          if (event.key === "ArrowUp") translateY += amount;
          else if (event.key === "ArrowDown") translateY -= amount;
          else if (event.key === "ArrowLeft") translateX += amount;
          else translateX -= amount;
          updateViewport();
        } else if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          setZoom(1.2);
        } else if (event.key === "-") {
          event.preventDefault();
          setZoom(0.82);
        }
      });

      updateViewport();
      updatePositions();
      setActiveNode(focus.id);
      if (!prefersReducedMotion) scheduleSimulation();
    } catch (error) {
      console.error("Could not build the Markdown file graph:", error);
      graphStatus.textContent = `Could not load file connections. ${error.message}`;
      graphStatus.hidden = false;
    }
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
    const studyCommand = query.match(/^:study(?:\s+([\s\S]*))?$/iu);
    if (studyCommand) {
      runStudyCommand(studyCommand[1] || "");
      return;
    }
    if (command === ":help" || command === "help") {
      showCommandMessage("Vimium: j/k scroll, gg/G jump, f/F show link hints, H/L go back/forward. In the editor, zz/zt/zb center the cursor line, move it to the top, or move it to the bottom. Ctrl+O opens Search across pages and Markdown files. Study: :study opens the dashboard, :study start Macbeth begins a timer (replace Macbeth with your topic), :study status checks it, and :study stop ends it. Use :vimium or :normal to toggle navigation. Other commands: :courses, :dictionary, :new/:n, :vi, :mode, :colorscheme; Alt+M moves the current file.");
      return;
    }
    const newCommand = query.match(/^:(?:new|n)(?:\s+(.+))?$/iu);
    if (newCommand) {
      openNewNoteDialog(newCommand[1] || "");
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
      showCommandMessage("Use :colorscheme amber|ibm|green|terminator, or :mode light|dark.");
      return;
    }
    if (command === ":commands" || command === ":palette") {
      if (commandPalette && commandPaletteInput) openCommandPalette();
      else showCommandMessage("Use :courses, :dictionary, :new/:n, :vi, :mode light|dark, or :colorscheme amber|ibm|green|terminator.");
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
    const viCommand = query.match(/^:vi(?:\s+(.+))?$/iu);
    if (viCommand) {
      const isCourseIndex = /^Content\/Courses\/(?:[^/]+\/)?_index\.md$/u.test(sourcePath);
      if (document.body.classList.contains("home-page") || !sourcePath || isCourseIndex) {
        openNewNoteDialog(viCommand[1] || "");
      } else {
        openEditor();
      }
      return;
    }
    if (command === ":wq" || command === ":x") {
      saveAndQuit();
      return;
    }
    if (command === ":w") {
      if (!editorOverlay || editorOverlay.hidden) {
        showCommandMessage("Type :vi to create or open a note before saving.");
      } else {
        persistDraftNow();
      }
      return;
    }
    if (command === ":q") {
      if (!editorOverlay || editorOverlay.hidden) showCommandMessage("No note editor is open.");
      else closeEditor();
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
      showCommandMessage("Vimium-style navigation disabled.");
      return;
    }
    if (command === ":vimium") {
      setViMode(true);
      showCommandMessage("Vimium-style navigation enabled.");
      return;
    }
    if (command === ":write") {
      if (!editorOverlay || editorOverlay.hidden) {
        showCommandMessage("Type :vi to create or open a note before saving.");
      } else {
        persistDraftNow();
      }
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
      setHomeQueryStatus("SCANNING");
      const index = await getSearchIndex();
      const matches = rankSearchResults(index, command).slice(0, 8);

      if (!matches.length) {
        setHomeQueryStatus("NO MATCH");
        showCommandMessage(`No matching pages found for “${query}”.`);
        return;
      }

      setHomeQueryStatus(`${matches.length} MATCH${matches.length === 1 ? "" : "ES"}`);
      const list = document.createElement("ul");
      list.className = "terminal-results";
      for (const item of matches) {
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.className = "terminal-result";
        link.href = item.url;
        preserveHomePlayback(link);
        const title = document.createElement("span");
        title.textContent = item.title;
        link.append(title);
        appendSearchSnippet(link, item, query);
        link.append(createSearchResultMeta(item));
        row.append(link);
        list.append(row);
      }
      commandOutput.replaceChildren(list);
      commandOutput.hidden = false;
      commandInput?.setAttribute("aria-expanded", "true");
    } catch (error) {
      console.error("Command search failed:", error);
      setHomeQueryStatus("INDEX ERROR");
      showCommandMessage("Search is temporarily unavailable. Please try again.");
    }
  }

  let commandSuggestionRequest = 0;
  commandForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = commandInput.value;
    commandInput.value = "";
    commandForm.classList.remove("is-command");
    commandSuggestionRequest += 1;
    runCommand(value);
  });
  newNoteForm?.addEventListener("submit", (event) => {
    void createMarkdownFile(event);
  });
  newNoteCancel?.addEventListener("click", closeNewNoteDialog);
  studyStartForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const session = startStudySession(studyTopicInput.value, studyCourseSelect.value);
      setStudyStatus(`Session started: ${session.topic}. End it when you take a break.`);
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studyStopButton?.addEventListener("click", () => {
    try {
      const session = stopStudySession();
      setStudyStatus(`Session ended: ${session.topic}. Add a reflection below if useful.`);
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studySessionList?.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.studyReflection) return;
    event.preventDefault();
    try {
      const store = readStudyStore();
      const session = store.sessions.find((item) => item.id === form.dataset.studyReflection);
      if (!session) throw new Error("This study session no longer exists on this device.");
      const formData = new FormData(form);
      session.reflection = String(formData.get("reflection") || "").trim();
      session.nextAction = String(formData.get("nextAction") || "").trim();
      writeStudyStore(store);
      renderStudyDashboard();
      setStudyStatus("Reflection saved on this device.");
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studySessionList?.addEventListener("click", (event) => {
    const target = event.target;
    const deleteButton = target instanceof Element ? target.closest("[data-study-delete]") : null;
    if (!deleteButton) return;
    const sessionId = deleteButton.dataset.studyDelete;
    try {
      const store = readStudyStore();
      const session = store.sessions.find((item) => item.id === sessionId);
      if (!session || !window.confirm(`Delete the study session "${session.topic}" from this device?`)) return;
      store.sessions = store.sessions.filter((item) => item.id !== sessionId);
      writeStudyStore(store);
      renderStudyDashboard();
      setStudyStatus("Study session deleted from this device.");
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studyExportButton?.addEventListener("click", exportStudySessions);
  studyImportButton?.addEventListener("click", openStudyImportDialog);
  studyImportFile?.addEventListener("change", () => void importStudySessions());
  studyImportCancel?.addEventListener("click", closeStudyImportDialog);
  studyImportDialog?.addEventListener("click", (event) => {
    if (event.target === studyImportDialog) closeStudyImportDialog();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === studyStorageKey) renderStudyDashboard();
  });
  renderStudyDashboard();
  recordCurrentPage();
  renderHomeRecentPages();
  if (homeIndexStatus) {
    void getSearchIndex().catch((error) =>
      console.error("Could not initialize the homepage search index status:", error));
  }
  if (studyDashboard && new URLSearchParams(location.search).get("start") === "1") {
    studyTopicInput?.focus();
  }
  if (studyDashboard) {
    window.setInterval(() => {
      try {
        const active = readStudyStore().activeSession;
        if (active && studyActiveDuration) {
          studyActiveDuration.textContent = `Elapsed ${formatStudyDuration(Date.now() - Date.parse(active.startedAt))}`;
        }
      } catch (error) {
        setStudyStatus(error.message, true);
      }
    }, 60_000);
  }
  if (showInlineNavigation) {
    void renderContentTree();
    void renderFileGraph();
  }
  document.addEventListener("keydown", (event) => {
    if (!homeVideoPlayer || event.code !== "Space" || event.repeat ||
        event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof Element &&
        target.closest("input, textarea, select, button, a, [contenteditable='true'], iframe")) return;
    if (!homeVideoApiPlayer) return;
    event.preventDefault();
    if (homeVideoApiPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
      homeVideoApiPlayer.pauseVideo();
    } else {
      homeVideoApiPlayer.playVideo();
    }
  });
  document.addEventListener("keydown", (event) => {
    const hasOpenDialog = (commandPalette && !commandPalette.hidden) ||
      (newNoteDialog && !newNoteDialog.hidden) || (moveFileDialog && !moveFileDialog.hidden) ||
      (studyImportDialog && !studyImportDialog.hidden);
    if (hasOpenDialog || linkHintState) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "n") {
      event.preventDefault();
      event.stopImmediatePropagation();
      openNewNoteDialog();
      return;
    }
    const isN = event.code === "KeyN" || event.key.toLocaleLowerCase() === "n";
    if (!isN || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof Element &&
        target.closest("input, textarea, select, .cm-vim-panel, [contenteditable='true']:not(.cm-content)")) return;
    const isEditorOpen = editorOverlay && !editorOverlay.hidden;
    const mode = isEditorOpen ? editorInstance?.getMode() : vimInputMode;
    if (mode !== "normal") return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openNewNoteDialog();
  }, true);

  function hideCommandSuggestions() {
    if (!commandOutput) return;
    commandOutput.replaceChildren();
    commandOutput.hidden = true;
    commandInput?.setAttribute("aria-expanded", "false");
  }

  function preserveHomePlayback(link) {
    if (!homeVideoPlayer) return;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = "Opens in a new tab so the background video keeps playing";
  }

  function showCommandSuggestions(matches, query) {
    if (!commandOutput) return;
    if (!matches.length) {
      const message = document.createElement("p");
      message.className = "terminal-message";
      message.textContent = "No matching pages.";
      commandOutput.replaceChildren(message);
      commandOutput.hidden = false;
      commandInput?.setAttribute("aria-expanded", "true");
      return;
    }

    const list = document.createElement("ul");
    list.className = "terminal-results";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Search results");
    matches.slice(0, 8).forEach((item, index) => {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.className = "terminal-result";
      link.href = item.url;
      preserveHomePlayback(link);
      link.setAttribute("role", "option");
      if (index === 0) link.dataset.bestMatch = "true";
      const title = document.createElement("span");
      title.textContent = item.title;
      const sectionLabel = item.section
        ? `${index === 0 ? "Best match · " : ""}${item.section}`
        : index === 0 ? "Best match" : "";
      link.append(title);
      appendSearchSnippet(link, item, query);
      link.append(createSearchResultMeta(item, sectionLabel));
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
    const commandMode = query.startsWith(":");
    commandForm?.classList.toggle("is-command", commandMode);
    if (!query || commandMode) {
      setHomeQueryStatus(commandMode ? "COMMAND" : "IDLE");
      hideCommandSuggestions();
      return;
    }
    setHomeQueryStatus("SCANNING");
    try {
      const index = await getSearchIndex();
      if (request !== commandSuggestionRequest) return;
      const matches = rankSearchResults(index, query);
      setHomeQueryStatus(matches.length ? `${matches.length} MATCH${matches.length === 1 ? "" : "ES"}` : "NO MATCH");
      showCommandSuggestions(matches, query);
    } catch (error) {
      if (request !== commandSuggestionRequest) return;
      console.error("Home search suggestions failed:", error);
      setHomeQueryStatus("INDEX ERROR");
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
    if (event.key === "Escape" && results && !results.hidden) {
      event.preventDefault();
      results.hidden = true;
      return;
    }
    if (event.key === "Tab" && results && !results.hidden) {
      const options = [...results.querySelectorAll(".search-result")];
      if (!options.length) return;
      event.preventDefault();
      options[event.shiftKey ? options.length - 1 : 0].focus();
      return;
    }
    if (event.key !== "Enter" || !search.value.trim().startsWith(":")) return;
    event.preventDefault();
    const command = search.value;
    search.value = "";
    results.hidden = true;
    runCommand(command);
  });

  function showResults(matches, query) {
    results.replaceChildren();
    for (const item of matches.slice(0, 8)) {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = item.url;
      link.setAttribute("role", "option");
      const title = document.createElement("span");
      title.textContent = item.title;
      link.append(title);
      appendSearchSnippet(link, item, query);
      link.append(createSearchResultMeta(item));
      results.append(link);
    }
    results.hidden = matches.length === 0;
  }

  search?.addEventListener("input", async () => {
    const request = ++siteSearchRequest;
    const query = search.value.trim().toLocaleLowerCase();
    if (!query) {
      results.hidden = true;
      return;
    }
    try {
      const index = await getSearchIndex();
      if (request !== siteSearchRequest) return;
      showResults(rankSearchResults(index, query), query);
    } catch (error) {
      if (request !== siteSearchRequest) return;
      console.error("Search failed:", error);
      results.hidden = true;
    }
  });

  search?.addEventListener("focus", () => results.hidden = true);
  results?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      results.hidden = true;
      search?.focus();
      return;
    }
    if (event.key !== "Tab") return;
    const options = [...results.querySelectorAll(".search-result")];
    const current = options.indexOf(document.activeElement);
    if (current < 0) return;
    const next = current + (event.shiftKey ? -1 : 1);
    if (next >= 0 && next < options.length) {
      event.preventDefault();
      options[next].focus();
    } else if (event.shiftKey && current === 0) {
      event.preventDefault();
      search?.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (results && !event.target.closest(".header-tools")) results.hidden = true;
  });

  function setViMode(enabled) {
    viMode = enabled;
    root.dataset.viMode = String(enabled);
    if (!enabled) closeLinkHints(false);
    if (!enabled && vimInputMode !== "normal") setVimInputMode("normal");
  }

  function setVimInputMode(mode) {
    const activeField = document.activeElement;
    const isTextField = activeField instanceof HTMLTextAreaElement ||
      activeField instanceof HTMLInputElement && activeField.type === "text";
    if (isTextField && mode === "visual") {
      vimSelectionAnchor = activeField.selectionStart ?? activeField.value.length;
    } else if (isTextField && mode !== "visual" && activeField.selectionStart !== activeField.selectionEnd) {
      const caret = mode === "insert" && vimInputMode === "visual"
        ? activeField.selectionStart
        : activeField.selectionDirection === "backward"
          ? activeField.selectionStart
          : activeField.selectionEnd;
      activeField.setSelectionRange(caret, caret);
      vimSelectionAnchor = null;
    }
    vimInputMode = mode;
    root.dataset.vimMode = mode;
  }
  setVimInputMode(vimInputMode);

  function focusInsertField() {
    setVimInputMode("insert");
    const visibleField = [commandInput, search].find((candidate) =>
      candidate instanceof HTMLElement &&
      candidate.getClientRects().length > 0 &&
      !candidate.closest("[hidden]"),
    );
    if (!visibleField) return;
    visibleField.focus({ preventScroll: true });
    window.requestAnimationFrame(() => {
      if (document.activeElement !== visibleField) visibleField.focus({ preventScroll: true });
      setVimInputMode("insert");
    });
  }

  function moveTextFieldCaret(field, key, visual = false) {
    const value = field.value;
    const start = field.selectionStart ?? value.length;
    const end = field.selectionEnd ?? start;
    const direction = field.selectionDirection;
    let position = direction === "backward" ? start : end;

    if (key === "h" || key === "ArrowLeft") {
      position = Math.max(0, position - 1);
    } else if (key === "l" || key === "ArrowRight") {
      position = Math.min(value.length, position + 1);
    } else if (key === "w") {
      while (position < value.length && !/\s/u.test(value[position])) position += 1;
      while (position < value.length && /\s/u.test(value[position])) position += 1;
    } else if (key === "b") {
      position = Math.max(0, position - 1);
      while (position > 0 && /\s/u.test(value[position])) position -= 1;
      while (position > 0 && !/\s/u.test(value[position - 1])) position -= 1;
    } else if (key === "0" || key === "Home") {
      position = 0;
    } else if (key === "$" || key === "End") {
      position = value.length;
    } else {
      return false;
    }

    if (visual) {
      if (vimSelectionAnchor === null) vimSelectionAnchor = start;
      const selectionStart = Math.min(vimSelectionAnchor, position);
      const selectionEnd = Math.max(vimSelectionAnchor, position);
      field.setSelectionRange(selectionStart, selectionEnd,
        vimSelectionAnchor <= position ? "forward" : "backward");
    } else {
      field.setSelectionRange(position, position);
    }
    return true;
  }

  function isHintTargetVisible(element) {
    if (element.closest("[hidden], [aria-hidden=\"true\"], .command-palette, .vimium-hint-layer")) return false;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 &&
      rect.bottom > 0 && rect.top < window.innerHeight &&
      rect.right > 0 && rect.left < window.innerWidth;
  }

  function positionLinkHints() {
    if (!linkHintState) return;
    for (const hint of linkHintState.hints) {
      const rect = hint.target.getBoundingClientRect();
      const visible = isHintTargetVisible(hint.target) && hint.code.startsWith(linkHintState.prefix);
      hint.badge.hidden = !visible;
      if (!visible) continue;
      hint.badge.style.left = `${Math.max(0, rect.left)}px`;
      hint.badge.style.top = `${Math.max(0, rect.top)}px`;
    }
  }

  function closeLinkHints(restoreFocus = true) {
    if (!linkHintState) return;
    const { layer, previousFocus } = linkHintState;
    linkHintState = null;
    layer.remove();
    if (restoreFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
  }

  function linkHintCode(index, count) {
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    const length = Math.max(1, Math.ceil(Math.log(count) / Math.log(alphabet.length)));
    let remaining = index;
    let code = "";
    for (let position = 0; position < length; position += 1) {
      code = alphabet[remaining % alphabet.length] + code;
      remaining = Math.floor(remaining / alphabet.length);
    }
    return code;
  }

  function openLinkHints(openInNewTab) {
    closeLinkHints(false);
    const targets = [...document.querySelectorAll(
      'a[href], button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [role="button"]:not([aria-disabled="true"])',
    )].filter(isHintTargetVisible);
    if (!targets.length) {
      showCommandMessage("No visible links or buttons to hint.");
      return;
    }

    const layer = document.createElement("div");
    layer.className = "vimium-hint-layer";
    layer.setAttribute("role", "status");
    layer.setAttribute("aria-label", `Link hints active. ${openInNewTab ? "Open a link in a new tab" : "Follow a link"} or press Escape to cancel.`);
    layer.tabIndex = -1;

    const hints = targets.map((target, index) => {
      const badge = document.createElement("span");
      badge.className = "vimium-hint";
      const code = linkHintCode(index, targets.length);
      badge.textContent = code;
      layer.append(badge);
      return { target, badge, code };
    });

    document.body.append(layer);
    linkHintState = { layer, hints, prefix: "", openInNewTab, previousFocus: document.activeElement };
    positionLinkHints();
    layer.focus({ preventScroll: true });
  }

  function activateLinkHint(hint) {
    const openInNewTab = linkHintState.openInNewTab;
    closeLinkHints(false);
    if (openInNewTab && hint.target instanceof HTMLAnchorElement) {
      window.open(hint.target.href, "_blank", "noopener,noreferrer");
    } else {
      hint.target.click();
    }
  }

  window.addEventListener("scroll", positionLinkHints, true);
  window.addEventListener("resize", positionLinkHints);

  function scrollPage(direction) {
    window.scrollBy({
      top: direction * Math.max(120, Math.round(window.innerHeight * 0.6)),
      behavior: "smooth",
    });
  }

  window.addEventListener("keydown", (event) => {
    if (!linkHintState) return;
    if (event.ctrlKey || event.metaKey || event.altKey) {
      closeLinkHints(false);
      return;
    }

    if (event.key === "Escape") {
      closeLinkHints();
    } else if (event.key === "Backspace") {
      linkHintState.prefix = linkHintState.prefix.slice(0, -1);
      linkHintState.layer.setAttribute("aria-label", `Link hint ${linkHintState.prefix || "cleared"}. Press Escape to cancel.`);
      positionLinkHints();
    } else if (/^[a-z]$/iu.test(event.key)) {
      linkHintState.prefix += event.key.toLocaleLowerCase();
      const matches = linkHintState.hints.filter((hint) => hint.code.startsWith(linkHintState.prefix));
      const exact = matches.find((hint) => hint.code === linkHintState.prefix);
      if (exact) {
        activateLinkHint(exact);
      } else {
        linkHintState.layer.setAttribute(
          "aria-label",
          matches.length
            ? `Link hint ${linkHintState.prefix}.`
            : `No link hint matches ${linkHintState.prefix}. Press Backspace to retry or Escape to cancel.`,
        );
        positionLinkHints();
      }
    } else {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  window.addEventListener("keydown", (event) => {
    if (!linkHintState) return;
    if (event.ctrlKey || event.metaKey || event.altKey) {
      closeLinkHints(false);
      return;
    }

    if (event.key === "Escape") {
      closeLinkHints();
    } else if (event.key === "Backspace") {
      linkHintState.prefix = linkHintState.prefix.slice(0, -1);
      linkHintState.layer.setAttribute("aria-label", `Link hint ${linkHintState.prefix || "cleared"}. Press Escape to cancel.`);
      positionLinkHints();
    } else if (/^[a-z]$/iu.test(event.key)) {
      linkHintState.prefix += event.key.toLocaleLowerCase();
      const matches = linkHintState.hints.filter((hint) => hint.code.startsWith(linkHintState.prefix));
      const exact = matches.find((hint) => hint.code === linkHintState.prefix);
      if (exact) {
        activateLinkHint(exact);
      } else {
        linkHintState.layer.setAttribute(
          "aria-label",
          matches.length
            ? `Link hint ${linkHintState.prefix}.`
            : `No link hint matches ${linkHintState.prefix}. Press Backspace to retry or Escape to cancel.`,
        );
        positionLinkHints();
      }
    } else {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  window.addEventListener("keydown", (event) => {
    const hasAlt = event.altKey || event.getModifierState("Alt");
    const isAltGraph = event.getModifierState("AltGraph");
    const isMoveShortcut = hasAlt && !isAltGraph && !event.ctrlKey && !event.metaKey &&
      (event.code === "KeyM" || event.key.toLocaleLowerCase() === "m");
    if (!isMoveShortcut || !editorOverlay || !moveFileDialog ||
        (commandPalette && !commandPalette.hidden) || !moveFileDialog.hidden ||
        (newNoteDialog && !newNoteDialog.hidden)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    void openMoveFileDialog();
  }, true);

  document.addEventListener("keydown", (event) => {
    if (!editorOverlay || !(event.ctrlKey || event.metaKey) || event.altKey ||
        event.key.toLocaleLowerCase() !== "e") return;
    if ((commandPalette && !commandPalette.hidden) || (moveFileDialog && !moveFileDialog.hidden) ||
        (studyImportDialog && !studyImportDialog.hidden) ||
        (newNoteDialog && !newNoteDialog.hidden)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    toggleNoteEditing();
  }, true);

  document.addEventListener("keydown", (event) => {
    if (commandPalette && !commandPalette.hidden) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "p") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if (newNoteDialog && !newNoteDialog.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeNewNoteDialog();
      }
      return;
    }
    if (moveFileDialog && !moveFileDialog.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeMoveFileDialog();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "p") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if (studyImportDialog && !studyImportDialog.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeStudyImportDialog();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "p") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "p" && commandPalette) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openCommandPalette();
      return;
    }
    const editorIsOpen = editorOverlay && !editorOverlay.hidden;
    if (editorIsOpen && event.ctrlKey &&
        (event.key === "[" || event.code === "BracketLeft") &&
        editorHost?.contains(event.target) && editorInstance) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const selectedText = editorInstance.getSelectedText().trim();
      if (selectedText) {
        showCambridgeLookup(selectedText, editorInstance.getSelectionBounds(), true);
      } else if (editorInstance.getMode() !== "normal") {
        editorInstance.escapeMode();
        editorInstance.focus();
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLocaleLowerCase() === "o") {
      event.preventDefault();
      event.stopImmediatePropagation();
      commandSuggestionRequest += 1;
      siteSearchRequest += 1;
      hideCommandSuggestions();
      if (results) results.hidden = true;
      const field = commandInput || search;
      if (field) field.value = "";
      field?.focus();
      return;
    }
    if (event.key !== "Escape" || !editorOverlay || editorOverlay.hidden) return;
    if (commandPalette && !commandPalette.hidden) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (editorInstance && editorInstance.getMode() !== "normal") {
      editorInstance?.escapeMode();
      editorInstance?.focus();
      return;
    }
    closeEditor();
  }, true);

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
    if (event.altKey && (event.key === "Enter" || event.key === "ArrowRight")) {
      const focusedLink = target instanceof Element ? target.closest("a.wiki-link") : null;
      if (focusedLink) {
        event.preventDefault();
        event.stopPropagation();
        openWikiLink(focusedLink);
        return;
      }
      if (editorIsOpen && editorHost?.contains(target)) {
        const term = editorInstance?.getWikiLinkAtCursor();
        if (term) {
          event.preventDefault();
          event.stopPropagation();
          openDictionaryEntry(term);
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
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "s" &&
        editorIsOpen && editorOverlay.contains(target)) {
      event.preventDefault();
      event.stopPropagation();
      persistDraftNow();
      return;
    }
    const editorHasFocus = editorIsOpen && editorHost?.contains(target);
    const homeEscape = document.body.classList.contains("home-page") && !editorHasFocus &&
      (event.key === "Escape" ||
        event.ctrlKey && (event.key === "[" || event.code === "BracketLeft"));
    if (homeEscape) {
      event.preventDefault();
      event.stopImmediatePropagation();
      setVimInputMode("normal");
      lastKeys = "";
      return;
    }
    if (event.key === "Escape" && vimInputMode !== "normal") {
      event.preventDefault();
      event.stopImmediatePropagation();
      setVimInputMode("normal");
      lastKeys = "";
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (viMode && vimInputMode === "normal" && (event.key === "f" || event.key === "F")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openLinkHints(event.key === "F");
      return;
    }

    if (editorHasFocus) return;
    if (vimInputMode === "insert") return;
    if (!viMode) return;

    const isTextField = target instanceof HTMLTextAreaElement ||
      target instanceof HTMLInputElement && target.type === "text";
    if (vimInputMode === "visual") {
      if (isTextField && moveTextFieldCaret(target, event.key, true)) {
        event.preventDefault();
        return;
      }
      if (event.key === "v") {
        event.preventDefault();
        setVimInputMode("normal");
        return;
      }
      if (editing) event.preventDefault();
      return;
    }

    if (event.key === "i" || event.key === "a") {
      event.preventDefault();
      event.stopImmediatePropagation();
      focusInsertField();
      lastKeys = "";
      return;
    }
    if (event.key === "v") {
      event.preventDefault();
      event.stopImmediatePropagation();
      setVimInputMode("visual");
      lastKeys = "";
      return;
    }

    if (event.key === "u" || event.key === "d") {
      event.preventDefault();
      scrollPage(event.key === "d" ? 1 : -1);
      return;
    }
    if (isTextField && moveTextFieldCaret(target, event.key)) {
      event.preventDefault();
      return;
    }

    if (event.key.length === 1) {
      lastKeys = (lastKeys + event.key).slice(-8);
      if (lastKeys.endsWith("gi")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        focusInsertField();
        lastKeys = "";
        return;
      }
      if (lastKeys.endsWith("gg")) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        lastKeys = "";
        return;
      }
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

    if (event.key === "g") {
      event.preventDefault();
      return;
    }

    if (event.key === "/") {
      event.preventDefault();
      focusInsertField();
    } else if (event.key === "j") {
      event.preventDefault();
      scrollPage(1);
    } else if (event.key === "k") {
      event.preventDefault();
      scrollPage(-1);
    } else if (event.key === "H") {
      event.preventDefault();
      window.history.back();
    } else if (event.key === "L") {
      event.preventDefault();
      window.history.forward();
    } else if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      openLinkHints(event.key === "F");
    } else if (event.key === "G") {
      event.preventDefault();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
    if (editing && (event.key.length === 1 || event.key === "Backspace" || event.key === "Enter")) {
      event.preventDefault();
    }
  }, true);

  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type !== "hidden" ||
        target instanceof HTMLTextAreaElement) {
      setVimInputMode("insert");
    }
  });
})();
