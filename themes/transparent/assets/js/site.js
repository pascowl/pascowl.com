(() => {
  const root = document.documentElement;
  const printFonts = {
    matrix: '"Doto", "Courier New", Courier, monospace',
    modern: '"Cascadia Mono", "Cascadia Code", Consolas, monospace',
    serif: 'Georgia, "Times New Roman", serif',
  };
  const printMargins = {
    compact: "8mm",
    standard: "14mm 16mm",
  };
  const savedPrintFont = localStorage.getItem("pascowl:print-font");
  const savedPrintMargin = localStorage.getItem("pascowl:print-margin");
  root.dataset.printFont = Object.prototype.hasOwnProperty.call(printFonts, savedPrintFont) ? savedPrintFont : "matrix";
  root.dataset.printMargin = Object.prototype.hasOwnProperty.call(printMargins, savedPrintMargin) ? savedPrintMargin : "compact";
  const printPageRule = document.querySelector("#print-settings-page-rule");
  if (printPageRule) printPageRule.textContent = `@page { margin: ${printMargins[root.dataset.printMargin]}; }`;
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
  const homeQueryStatusRow = homeQueryStatus?.closest("div");
  const homeActiveSessionCount = document.querySelector("#home-active-session-count");
  const homeDoneSessionCount = document.querySelector("#home-done-session-count");
  const homeReflectionSavedStatus = document.querySelector("#home-reflection-saved-status");
  const homeAsciiLogo = document.querySelector(".home-ascii-logo");
  const homeDashboard = document.querySelector(".home-dashboard");
  const homeAboutLink = document.querySelector(".home-about-link");
  const libraryOracle = document.querySelector("[data-library-oracle]");
  const libraryOracleQuestion = libraryOracle?.querySelector("[data-library-oracle-question]");
  const libraryOracleNote = libraryOracle?.querySelector("[data-library-oracle-note]");
  const libraryOracleNext = libraryOracle?.querySelector("[data-library-oracle-next]");
  const libraryFilters = document.querySelector("[data-library-filters]");
  if (libraryFilters) {
    const libraryRows = [...document.querySelectorAll("[data-library-row]")];
    const libraryResults = document.querySelector("[data-library-results]");
    const libraryFilterPrompt = document.querySelector("[data-library-filter-prompt]");
    const libraryFilterStatus = document.querySelector("[data-library-filter-status]");
    const clearLibraryFilters = document.querySelector("[data-library-clear-filters]");
    const libraryColumns = document.querySelector("[data-library-columns]");
    const metadataByRow = new Map();
    const valuesByField = new Map();
    const systemMetadataFields = new Set(["draft", "iscjklanguage", "lastmod"]);
    const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
    const getMetadataValues = (key, value) => {
      const flatten = (item) => {
        if (Array.isArray(item)) return item.flatMap(flatten);
        if (item && typeof item === "object") return Object.values(item).flatMap(flatten);
        return item === null || item === undefined ? [] : [item];
      };
      const items = flatten(value);
      return items.flatMap((item) => key === "author" ? String(item).split(",") : [String(item)])
        .map((item) => item.trim())
        .filter(Boolean);
    };

    libraryRows.forEach((row) => {
      const metadata = Object.fromEntries(Object.entries(
        JSON.parse(row.dataset.libraryMetadata || "{}"),
      ).filter(([key]) => !systemMetadataFields.has(key.toLocaleLowerCase()))
        .map(([key, value]) => [key.toLocaleLowerCase(), value]));
      metadata.title = row.dataset.libraryTitle;
      metadataByRow.set(row, metadata);
      Object.entries(metadata).forEach(([key, value]) => {
        const values = getMetadataValues(key, value);
        if (!values.length) return;
        if (!valuesByField.has(key)) valuesByField.set(key, new Set());
        values.forEach((item) => valuesByField.get(key).add(item));
      });
    });

    const metadataFields = [...valuesByField.keys()].sort((left, right) =>
      left === "title" ? -1 : right === "title" ? 1 : collator.compare(left, right),
    );
    const titleFieldLabel = libraryFilters.closest("[data-library-title-label]")
      ?.dataset.libraryTitleLabel || "Title";
    const fieldLabel = (field) => field === "title"
      ? titleFieldLabel
      : field.replace(/[_-]+/gu, " ").replace(/\b\p{L}/gu, (letter) =>
        letter.toLocaleUpperCase(),
      );
    const filterControls = metadataFields.map((field) => {
      const id = `library-filter-${field.replace(/[^a-z0-9_-]/giu, "-")}`;
      const listId = `${id}-values`;
      const wrapper = document.createElement("div");
      wrapper.className = "library-filter";
      const label = document.createElement("label");
      label.htmlFor = id;
      label.textContent = fieldLabel(field);
      const input = document.createElement("input");
      input.id = id;
      input.type = "text";
      input.autocomplete = "off";
      input.placeholder = "Type or select";
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-controls", listId);
      input.setAttribute("aria-expanded", "false");
      input.dataset.libraryFilter = field;
      const control = document.createElement("div");
      control.className = "library-filter-control";
      const optionsToggle = document.createElement("button");
      optionsToggle.className = "library-filter-options-toggle";
      optionsToggle.type = "button";
      optionsToggle.setAttribute("aria-label", `Show ${fieldLabel(field)} options`);
      optionsToggle.setAttribute("aria-controls", listId);
      optionsToggle.setAttribute("aria-expanded", "false");
      optionsToggle.title = `Show ${fieldLabel(field)} options`;
      optionsToggle.innerHTML = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const clearButton = document.createElement("button");
      clearButton.className = "library-filter-clear";
      clearButton.type = "button";
      clearButton.setAttribute("aria-label", `Clear ${fieldLabel(field)} field`);
      clearButton.title = `Clear ${fieldLabel(field)} field`;
      clearButton.hidden = true;
      clearButton.innerHTML = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
      clearButton.addEventListener("click", () => {
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus();
      });
      const optionsList = document.createElement("div");
      optionsList.id = listId;
      optionsList.className = "library-filter-options";
      optionsList.setAttribute("role", "listbox");
      optionsList.setAttribute("aria-label", `${fieldLabel(field)} options`);
      optionsList.hidden = true;
      const optionElements = [...valuesByField.get(field)].sort(collator.compare).map((value, index) => {
        const option = document.createElement("div");
        option.id = `${listId}-${index}`;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.textContent = value;
        option.addEventListener("pointerdown", (event) => event.preventDefault());
        option.addEventListener("click", () => {
          input.value = value;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          optionsList.hidden = true;
          input.setAttribute("aria-expanded", "false");
          optionsToggle.setAttribute("aria-expanded", "false");
          input.removeAttribute("aria-activedescendant");
          input.focus();
        });
        optionsList.append(option);
        return option;
      });

      let activeOptionIndex = -1;
      const visibleOptions = () => optionElements.filter((option) => !option.hidden);
      const updateOptions = () => {
        const query = input.value.trim().toLocaleLowerCase();
        optionElements.forEach((option) => {
          option.hidden = query !== "" && !option.textContent.toLocaleLowerCase().includes(query);
          option.setAttribute("aria-selected", String(option.textContent === input.value));
          option.removeAttribute("data-active");
        });
        activeOptionIndex = -1;
        input.removeAttribute("aria-activedescendant");
      };
      const setActiveOption = (index) => {
        const options = visibleOptions();
        activeOptionIndex = options.length ? (index + options.length) % options.length : -1;
        options.forEach((option, optionIndex) => {
          option.toggleAttribute("data-active", optionIndex === activeOptionIndex);
        });
        if (activeOptionIndex >= 0) {
          const activeOption = options[activeOptionIndex];
          input.setAttribute("aria-activedescendant", activeOption.id);
          activeOption.scrollIntoView({ block: "nearest" });
        } else {
          input.removeAttribute("aria-activedescendant");
        }
      };
      const openOptions = () => {
        updateOptions();
        optionsList.hidden = false;
        input.setAttribute("aria-expanded", "true");
        optionsToggle.setAttribute("aria-expanded", "true");
      };
      const closeOptions = () => {
        optionsList.hidden = true;
        input.setAttribute("aria-expanded", "false");
        optionsToggle.setAttribute("aria-expanded", "false");
        input.removeAttribute("aria-activedescendant");
        optionElements.forEach((option) => option.removeAttribute("data-active"));
        activeOptionIndex = -1;
      };
      input.addEventListener("focus", openOptions);
      control.addEventListener("focusout", () => {
        window.setTimeout(() => {
          if (!control.contains(document.activeElement)) closeOptions();
        }, 0);
      });
      document.addEventListener("pointerdown", (event) => {
        if (!control.contains(event.target)) closeOptions();
      });
      input.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          closeOptions();
          return;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (optionsList.hidden) openOptions();
          const direction = event.key === "ArrowDown" ? 1 : -1;
          const startIndex = activeOptionIndex < 0
            ? (direction > 0 ? 0 : visibleOptions().length - 1)
            : activeOptionIndex + direction;
          setActiveOption(startIndex);
        } else if (event.key === "Enter" && !optionsList.hidden && activeOptionIndex >= 0) {
          event.preventDefault();
          visibleOptions()[activeOptionIndex]?.click();
        }
      });
      optionsToggle.addEventListener("click", () => {
        if (optionsList.hidden) {
          input.focus();
          openOptions();
        } else {
          closeOptions();
          input.focus();
        }
      });
      control.append(input, optionsToggle, clearButton, optionsList);
      wrapper.append(label, control);
      libraryFilters.append(wrapper);
      input.addEventListener("input", () => {
        clearButton.hidden = !input.value;
        if (document.activeElement === input) {
          openOptions();
        } else {
          updateOptions();
        }
      });
      return input;
    });

    if (libraryColumns) {
      metadataFields.filter((field) => field !== "title").forEach((field) => {
        const id = `library-column-${field.replace(/[^a-z0-9_-]/giu, "-")}`;
        const label = document.createElement("label");
        label.className = "library-column-option";
        const checkbox = document.createElement("input");
        checkbox.id = id;
        checkbox.type = "checkbox";
        checkbox.dataset.libraryColumnToggle = field;
        checkbox.addEventListener("change", () => {
          document.querySelectorAll("[data-library-column]").forEach((cell) => {
            if (cell.dataset.libraryColumn === field) cell.hidden = !checkbox.checked;
          });
        });
        const text = document.createElement("span");
        text.textContent = fieldLabel(field);
        label.append(checkbox, text);
        libraryColumns.append(label);
      });
    }

    const updateLibraryResults = () => {
      const selectedFilters = filterControls
        .filter((control) => control.value)
        .map((control) => ({
          field: control.dataset.libraryFilter,
          value: control.value.toLocaleLowerCase(),
        }));
      let matchingItems = 0;
      libraryRows.forEach((row) => {
        const metadata = metadataByRow.get(row);
        const matches = selectedFilters.length > 0 && selectedFilters.every(({ field, value }) =>
          getMetadataValues(field, metadata[field]).some((item) =>
            item.toLocaleLowerCase().includes(value),
          ),
        );
        row.hidden = !matches;
        if (matches) matchingItems += 1;
      });
      const hasFilters = selectedFilters.length > 0;
      if (libraryResults) libraryResults.hidden = !hasFilters;
      if (libraryFilterPrompt) libraryFilterPrompt.hidden = hasFilters;
      if (clearLibraryFilters) clearLibraryFilters.hidden = !hasFilters;
      if (libraryFilterStatus) {
        libraryFilterStatus.hidden = !hasFilters;
        libraryFilterStatus.textContent = matchingItems
          ? `${matchingItems} matching ${matchingItems === 1 ? "item" : "items"}.`
          : "No items match these filters.";
      }
    };

    filterControls.forEach((control) => {
      control.addEventListener("input", updateLibraryResults);
    });
    clearLibraryFilters?.addEventListener("click", () => {
      filterControls.forEach((control) => {
        control.value = "";
        control.dispatchEvent(new Event("input", { bubbles: true }));
      });
      updateLibraryResults();
    });
  }
  const homeStudyGraphDayCount = 364;
  const terminalMode = document.querySelector("#terminal-mode");
  const terminalLineNumbers = document.querySelector("#terminal-line-numbers");
  let homeStudyGraphDots = [];
  let homeStudyGraphInitialized = false;
  const homeSessionList = document.querySelector("#home-session-list");
  const printPageButton = document.querySelector("[data-print-page]");
  const sharePageButton = document.querySelector("[data-share-page]");
  const homeVideoPlayer = document.querySelector("#home-video-player");
  const homeMusicToggle = document.querySelector("#home-music-toggle");
  const githubAccount = document.querySelector("#github-account");
  const githubAccountName = document.querySelector("#github-account-name");
  let homeVideoApiPlayer = null;
  const search = document.querySelector("#site-search");
  const results = document.querySelector("#search-results");
  const commandForm = document.querySelector("#command-form");
  const commandInput = document.querySelector("#command-input");
  const commandOutput = document.querySelector("#command-output");
  if (commandInput) root.dataset.homeMode = "search";
  const authControl = document.querySelector("#auth-control");
  const authLabel = authControl?.querySelector(".auth-label");
  const editorOverlay = document.querySelector("#editor-overlay");
  const editorInput = document.querySelector("#editor-input");
  const newNoteFolderInput = document.querySelector("#new-note-folder");
  const virtualEntry = (() => {
    const url = new URL(window.location.href);
    const dictionaryTitle = url.searchParams.get("newEntry")?.trim();
    const noteTitle = url.searchParams.get("newNote")?.trim();
    const requestedFolder = url.searchParams.get("folder") || "";
    const rootTitle = url.searchParams.get("newFile")?.trim();
    const currentPath = window.location.pathname.replace(/\/+$/u, "");
    const homePath = new URL(root.dataset.homePath, document.baseURI).pathname.replace(/\/+$/u, "");
    if (!editorInput) return null;
    let title = "";
    let slug = "";
    let filePath = "";

    if (dictionaryTitle && currentPath === homePath) {
      title = dictionaryTitle;
      slug = slugify(title);
      filePath = `Content/Dictionary/${slug}.md`;
    } else if (rootTitle && currentPath === homePath) {
      title = rootTitle;
      slug = slugify(title);
      filePath = `Content/${slug}.md`;
    } else if (noteTitle && currentPath === homePath) {
      const folder = normalizeContentFolder(requestedFolder);
      if (folder === null) return null;
      title = noteTitle;
      slug = slugify(title);
      filePath = `Content/${folder ? `${folder}/` : ""}${slug}.md`;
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

    editorInput.value = dictionaryTitle
      ? `---\ntitle: ${JSON.stringify(title)}\nkind: entry\n---\n`
      : `---\ntitle: ${JSON.stringify(title)}\n---\n`;
    document.body.dataset.sourcePath = filePath;
    document.title = `${title} · pascowl`;
    return { title, slug, sourcePath: filePath };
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
  const editorPrintButton = document.querySelector("#editor-print");
  const editorFullscreen = document.querySelector("#editor-fullscreen");
  const editorFilePath = document.querySelector("#editor-file-path");
  const newNoteDialog = document.querySelector("#new-note-dialog");
  const newNoteForm = document.querySelector("#new-note-form");
  const newNoteName = document.querySelector("#new-note-name");
  const newNoteStatus = document.querySelector("#new-note-status");
  const newNoteCancel = document.querySelector("#new-note-cancel");
  let newNoteReturnFocus = null;
  const contentSidebar = document.querySelector("#content-sidebar");
  const graphSidebar = document.querySelector("#graph-sidebar");
  const sidebarToggleButtons = document.querySelectorAll("[data-sidebar-toggle]");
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
  let commandPaletteReturnFocus = null;
  const printSettingsDialog = document.querySelector("#print-settings-dialog");
  const printFontSelect = document.querySelector("#print-font-select");
  const printMarginSelect = document.querySelector("#print-margin-select");
  const printSettingsStatus = document.querySelector("#print-settings-status");
  const savePrintSettingsButton = document.querySelector("#save-print-settings");
  const closePrintSettingsButton = document.querySelector("#close-print-settings");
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
  const studyActiveSession = document.querySelector("#study-active-sessions");
  const studyActiveCount = document.querySelector("#study-active-count");
  const studyActiveSessionList = document.querySelector("#study-active-session-list");
  const studySessionCount = document.querySelector("#study-session-count");
  const studySessionMinutes = document.querySelector("#study-session-minutes");
  const studyTopicCount = document.querySelector("#study-topic-count");
  const studySessionList = document.querySelector("#study-session-list");
  const studyBulkDeleteButton = document.querySelector("#study-bulk-delete");
  const studyTrashSection = document.querySelector("#study-trash");
  const studyTrashCount = document.querySelector("#study-trash-count");
  const studyTrashList = document.querySelector("#study-trash-list");
  const studyStatus = document.querySelector("#study-status");
  const studyTodayStatus = document.querySelector("#study-today-status");
  const studyTodayLabel = document.querySelector("#study-today-label");
  const studyContributionChart = document.querySelector("#study-contribution-chart");
  const studyCurrentMonthLabel = document.querySelector("#study-current-month-label");
  const studyCurrentMonthNumber = document.querySelector("#study-current-month-number");
  const studyCurrentMonthDays = document.querySelector("#study-current-month-days");
  const studyCurrentMonthLine = document.querySelector("#study-current-month-line");
  const studyYearToggle = document.querySelector("#study-year-toggle");
  const studyYearView = document.querySelector("#study-year-view");
  const studyCalendarMonths = document.querySelector("#study-calendar-months");
  const studyCalendarScroll = document.querySelector(".study-calendar-scroll");
  const studyCalendarWeekdays = document.querySelector("#study-calendar-weekdays");
  const studyCalendarTodayPulse = document.querySelector("#study-calendar-today-pulse");
  const studyContributionCaption = document.querySelector("#study-contribution-caption");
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
  const noteActionsToggle = document.querySelector("[data-note-actions-toggle]");
  const noteActionList = document.querySelector("#note-reading-action-list");
  const noteCommitStatus = document.querySelector("#note-commit-status");
  const defaultNoteTitle = noteTitle?.textContent || virtualEntry?.title || "";
  const articles = document.querySelectorAll(".note-content");
  const editorRuntime = window.PascowlEditor;
  const apiBase = (root.dataset.editorApi || "").replace(/\/+$/u, "");
  let sourcePath = document.body.dataset.sourcePath || "";
  if (editorFilePath) editorFilePath.textContent = sourcePath;
  const showInlineNavigation = notePage && contentSidebar && graphSidebar &&
    !/^Content\/(?:about|library|settings|study)\.md$/iu.test(sourcePath.replace(/\\/gu, "/"));
  if (contentTreeDisclosure && window.matchMedia("(max-width: 760px)").matches) {
    contentTreeDisclosure.open = false;
  }
  if (showInlineNavigation) {
    const noteHeader = notePage.querySelector(":scope > .note-header");
    if (noteHeader) noteHeader.after(contentSidebar, graphSidebar);
    contentSidebar.hidden = false;
    graphSidebar.hidden = false;
    notePage.classList.add("has-inline-navigation");
    for (const button of sidebarToggleButtons) {
      const sidebarName = button.dataset.sidebarToggle;
      const collapsed = localStorage.getItem(`pascowl:sidebar:${sidebarName}:collapsed`) === "true";
      const sidebar = button.closest("aside");
      const sidebarContent = document.getElementById(button.getAttribute("aria-controls"));
      sidebar?.classList.toggle("is-collapsed", collapsed);
      notePage.classList.toggle(`is-${sidebarName}-sidebar-collapsed`, collapsed);
      if (sidebarContent) sidebarContent.hidden = collapsed;
      button.setAttribute("aria-expanded", String(!collapsed));
      button.setAttribute("aria-label", `${collapsed ? "Expand" : "Collapse"} ${sidebarName === "content" ? "content" : "graph"} sidebar`);
      button.title = button.getAttribute("aria-label");
      button.addEventListener("click", () => {
        const nextCollapsed = button.getAttribute("aria-expanded") === "true";
        sidebar?.classList.toggle("is-collapsed", nextCollapsed);
        notePage.classList.toggle(`is-${sidebarName}-sidebar-collapsed`, nextCollapsed);
        if (sidebarContent) sidebarContent.hidden = nextCollapsed;
        button.setAttribute("aria-expanded", String(!nextCollapsed));
        button.setAttribute("aria-label", `${nextCollapsed ? "Expand" : "Collapse"} ${sidebarName === "content" ? "content" : "graph"} sidebar`);
        button.title = button.getAttribute("aria-label");
        localStorage.setItem(`pascowl:sidebar:${sidebarName}:collapsed`, String(nextCollapsed));
      });
    }
  }
  if (noteActionsToggle && noteActionList) {
    const savedState = localStorage.getItem("pascowl:article-actions-collapsed");
    const collapsed = savedState !== "false";
    const noteActions = noteActionsToggle.closest(".note-reading-actions");
    noteActionList.classList.toggle("is-collapsed", collapsed);
    noteActionList.inert = collapsed;
    noteActionList.setAttribute("aria-hidden", String(collapsed));
    noteActions?.classList.toggle("is-collapsed", collapsed);
    noteActionsToggle.setAttribute("aria-expanded", String(!collapsed));
    noteActionsToggle.setAttribute("aria-label", `${collapsed ? "Expand" : "Collapse"} page actions`);
    noteActionsToggle.title = noteActionsToggle.getAttribute("aria-label");
    noteActionsToggle.addEventListener("click", () => {
      const nextCollapsed = noteActionsToggle.getAttribute("aria-expanded") === "true";
      noteActionList.classList.toggle("is-collapsed", nextCollapsed);
      noteActionList.inert = nextCollapsed;
      noteActionList.setAttribute("aria-hidden", String(nextCollapsed));
      noteActions?.classList.toggle("is-collapsed", nextCollapsed);
      noteActionsToggle.setAttribute("aria-expanded", String(!nextCollapsed));
      noteActionsToggle.setAttribute("aria-label", `${nextCollapsed ? "Expand" : "Collapse"} page actions`);
      noteActionsToggle.title = noteActionsToggle.getAttribute("aria-label");
      localStorage.setItem("pascowl:article-actions-collapsed", String(nextCollapsed));
    });
  }
  const sessionStorageKey = "pascowl-editor-session";
  const authReturnKey = "pascowl-editor-return";
  const commitAfterAuthKey = "pascowl-editor-commit-after-auth";
  const reflectionSavedStatusKey = "pascowl:study-reflection-saved";
  let sessionId = sessionStorage.getItem(sessionStorageKey) || "";
  let draftToken = "";
  let draftBaseSha = "";
  let draftSyncTimer;
  let draftSyncQueue = Promise.resolve();
  let editorInstance = null;
  let studyReflectionEditing = null;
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
  let vimVisualHead = null;
  let vimBlockAnchor = null;
  let vimVisualLinewise = false;
  let vimBlockInsertState = null;
  let vimPendingOperator = "";
  let vimPendingOperatorCount = 1;
  let vimCountBuffer = "";
  let vimPendingGCount = 1;
  const maxVimCount = 1000;
  let vimRegister = "";
  let vimRegisterLinewise = false;
  let homeTerminalUndoStack = [];
  let homeTerminalRedoStack = [];
  let homeTerminalInsertSnapshot = null;
  let homeVimMode = false;
  let homeEntryMode = false;
  let homeEntryBuffer = "";
  let homeCommandMode = false;
  let homeCommandBuffer = "";
  let homeCommandWasEntry = false;
  let homeExplorerVisible = false;
  let homeExplorerRoot = null;
  let homeExplorerItems = [];
  let homeExplorerSelection = 0;
  let homeExplorerExpanded = new Set(["Content", "Content/Entries"]);
  let homeExplorerStatus = "";
  let terminalCursorFrame = 0;
  const pendingHomeEntryKey = "pascowl:pending-home-entry";
  let linkHintState = null;
  let lastKeys = "";
  let paletteSelection = 0;
  let paletteCommands = [];
  let paletteVisibleCommands = [];
  let editorContentHiddenBeforePrint = null;
  let moveKind = "file";
  let moveTreePaths = [];
  let cambridgeSelection = "";
  let cambridgeEditorSelection = false;
  root.dataset.viMode = "true";
  root.dataset.vimMode = vimInputMode;

  if (webGitHubActions) webGitHubActions.hidden = false;

  const systemColorScheme = window.matchMedia("(prefers-color-scheme: light)");
  root.dataset.mode = systemColorScheme.matches ? "light" : "dark";
  root.dataset.theme = "terminator";
  root.dataset.glitchEffect = "none";
  localStorage.removeItem("transparent-theme");
  localStorage.removeItem("transparent-mode");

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

  async function openGitHubNewFile(path, markdown, reportStatus) {
    const pathParts = path.split("/");
    if (!path.startsWith("Content/") || !path.endsWith(".md") ||
        pathParts.some((part) => !part || part === "." || part === "..")) {
      reportStatus("This entry does not have a valid Markdown path in Content/.", "error");
      return;
    }
    const folderPath = pathParts.slice(0, -1).join("/");
    const githubUrl = new URL(
      `https://github.com/pascowl/pascowl.com/new/gh-pages?filename=${encodeURIComponent(path)}`,
    );
    let clipboardWrite = Promise.resolve(false);
    if (navigator.clipboard?.writeText) {
      try {
        clipboardWrite = navigator.clipboard.writeText(markdown).then(
          () => true,
          (error) => {
            console.error("Could not copy the current Markdown draft:", error);
            return false;
          },
        );
      } catch (error) {
        console.error("Could not copy the current Markdown draft:", error);
      }
    }
    const githubTab = window.open("about:blank", "_blank");
    if (!githubTab) {
      await clipboardWrite;
      reportStatus("GitHub was blocked by the browser. Allow pop-ups and try again.", "error");
      return;
    }
    githubTab.opener = null;
    let response;
    try {
      const encodedFolder = folderPath.split("/").map(encodeURIComponent).join("/");
      response = await fetch(
        `https://api.github.com/repos/pascowl/pascowl.com/contents/${encodedFolder}?ref=gh-pages`,
        { headers: { Accept: "application/vnd.github+json" }, cache: "no-store", credentials: "omit" },
      );
    } catch (error) {
      githubTab.close();
      console.error("Could not verify the GitHub destination folder:", error);
      reportStatus(`Could not verify pascowl.com/${folderPath}; GitHub was not opened. ${error.message}`, "error");
      return;
    }
    if (response.status === 404) {
      githubTab.close();
      reportStatus(`Folder pascowl.com/${folderPath} does not exist in the repository; GitHub was not opened.`, "error");
      return;
    }
    if (!response.ok) {
      githubTab.close();
      reportStatus(`Could not verify pascowl.com/${folderPath} (GitHub returned ${response.status}); GitHub was not opened.`, "error");
      return;
    }
    let contents;
    try {
      contents = await response.json();
    } catch (error) {
      githubTab.close();
      console.error("Could not read the GitHub destination folder:", error);
      reportStatus(`Could not verify pascowl.com/${folderPath}; GitHub was not opened.`, "error");
      return;
    }
    if (!Array.isArray(contents)) {
      githubTab.close();
      reportStatus(`pascowl.com/${folderPath} is not a repository folder; GitHub was not opened.`, "error");
      return;
    }
    githubTab.location.replace(githubUrl.href);
    const copied = await clipboardWrite;
    reportStatus(
      copied
        ? "Draft copied. Paste it into GitHub's editor, review it, and commit there."
        : "GitHub opened. Clipboard access failed; your entry remains in the terminal for manual copying.",
      copied ? "local" : "error",
    );
  }

  updateTerminatorTelemetry();
  window.setInterval(updateTerminatorTelemetry, 1000);



  function applySystemColorScheme() {
    root.dataset.mode = systemColorScheme.matches ? "light" : "dark";
  }

  if (typeof systemColorScheme.addEventListener === "function") {
    systemColorScheme.addEventListener("change", applySystemColorScheme);
  } else {
    systemColorScheme.addListener(applySystemColorScheme);
  }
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
    const playlistId = (homeVideoPlayer.dataset.playlistId || "").trim();
    if (!/^[\w-]{10,100}$/u.test(playlistId)) {
      console.error("No valid YouTube background music playlist ID is configured.");
      setHomeMusicControl(true, { error: true });
      return;
    }
    let player;
    let muted = true;
    let randomPlaylistStartSelected = false;
    function startRandomPlaylistVideo() {
      const playlist = player.getPlaylist();
      if (!Array.isArray(playlist) || !playlist.length) return false;
      player.setShuffle(true);
      const startIndex = Math.floor(Math.random() * playlist.length);
      randomPlaylistStartSelected = true;
      player.playVideoAt(startIndex);
      return true;
    }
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
      width: "1280",
      height: "720",
      playerVars: {
        autoplay: 1,
        cc_load_policy: 0,
        controls: 1,
        disablekb: 0,
        fs: 0,
        loop: 1,
        list: playlistId,
        listType: "playlist",
        modestbranding: 1,
        mute: 1,
        origin: window.location.origin,
        playsinline: 1,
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
          if (!startRandomPlaylistVideo()) player.playVideo();
          setHomeMusicControl(muted);
        },
        onStateChange() {
          if (!randomPlaylistStartSelected) startRandomPlaylistVideo();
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

  function normalizeContentFolder(value) {
    const normalized = value.trim().replace(/\\/gu, "/").replace(/^\/+|\/+$/gu, "");
    const folder = normalized.replace(/^content(?:\/|$)/iu, "");
    if (!folder) return "";
    const segments = folder.split("/");
    if (segments.some((segment) =>
      !segment || segment === "." || segment === ".." ||
      /[<>:"|?*\u0000-\u001f]/u.test(segment) || /[. ]$/u.test(segment),
    )) return null;
    return segments.join("/");
  }

  async function initializeGitHubContributions() {
    const section = document.querySelector("[data-github-contributions]");
    const status = section?.querySelector("[data-contributions-status]");
    const chart = section?.querySelector("[data-contributions-chart]");
    const monthLabels = section?.querySelector("[data-contributions-months]");
    const grid = section?.querySelector("[data-contributions-grid]");
    if (!section || !status || !chart || !monthLabels || !grid) return;

    try {
      const response = await fetch("https://github-contributions-api.jogruber.de/v4/pascowl?y=last", {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error(`Contribution request failed (${response.status}).`);
      const data = await response.json();
      if (!data || !Array.isArray(data.contributions) ||
          !Number.isSafeInteger(data.total?.lastYear) || data.total.lastYear < 0) {
        throw new TypeError("The contribution service returned an invalid response.");
      }

      const contributions = data.contributions.map((entry) => {
        if (!entry || typeof entry.date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/u.test(entry.date) ||
            !Number.isSafeInteger(entry.count) || entry.count < 0 ||
            !Number.isInteger(entry.level) || entry.level < 0 || entry.level > 4) {
          throw new TypeError("The contribution service returned an invalid day.");
        }
        const date = new Date(`${entry.date}T00:00:00Z`);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== entry.date) {
          throw new TypeError("The contribution service returned an invalid date.");
        }
        return { date: entry.date, dateValue: date, count: entry.count, level: entry.level };
      });
      if (!contributions.length || contributions.length > 400) {
        throw new TypeError("The contribution service returned an unexpected date range.");
      }
      for (let index = 1; index < contributions.length; index += 1) {
        if (contributions[index - 1].date >= contributions[index].date) {
          throw new TypeError("Contribution days were not in chronological order.");
        }
      }

      const dailyData = new Map(contributions.map((entry) => [entry.date, entry]));
      const firstDate = new Date(contributions[0].dateValue);
      firstDate.setUTCDate(firstDate.getUTCDate() - firstDate.getUTCDay());
      const finalDate = contributions[contributions.length - 1].dateValue;
      const weekCount = Math.ceil((finalDate.getTime() - firstDate.getTime() + 86_400_000) / (7 * 86_400_000));
      if (weekCount < 1 || weekCount > 56) {
        throw new TypeError("The contribution service returned an unexpected number of weeks.");
      }

      grid.replaceChildren();
      monthLabels.replaceChildren();
      grid.style.setProperty("--contribution-weeks", String(weekCount));
      monthLabels.style.setProperty("--contribution-weeks", String(weekCount));
      const monthGroups = [];
      let previousMonth = "";

      for (let week = 0; week < weekCount; week += 1) {
        let firstDayOfMonth = null;
        for (let weekday = 0; weekday < 7; weekday += 1) {
          const date = new Date(firstDate);
          date.setUTCDate(firstDate.getUTCDate() + (week * 7) + weekday);
          const dateString = date.toISOString().slice(0, 10);
          if (dateString < contributions[0].date || dateString > contributions[contributions.length - 1].date) {
            const blank = document.createElement("span");
            blank.className = "github-contribution-day is-outside-range";
            blank.setAttribute("aria-hidden", "true");
            grid.append(blank);
            continue;
          }

          if (!firstDayOfMonth) firstDayOfMonth = date;
          const contribution = dailyData.get(dateString);
          if (!contribution) throw new TypeError(`Contribution data is missing ${dateString}.`);
          const day = document.createElement("span");
          const countLabel = `${contribution.count} contribution${contribution.count === 1 ? "" : "s"}`;
          const dateLabel = new Intl.DateTimeFormat(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "UTC",
          }).format(date);
          day.className = "github-contribution-day";
          day.dataset.level = String(contribution.level);
          day.title = `${countLabel} on ${dateLabel}`;
          day.setAttribute("role", "listitem");
          day.setAttribute("aria-label", `${countLabel} on ${dateLabel}`);
          grid.append(day);
        }
        if (firstDayOfMonth) {
          const monthKey = `${firstDayOfMonth.getUTCFullYear()}-${firstDayOfMonth.getUTCMonth()}`;
          if (monthKey !== previousMonth) {
            monthGroups.push({
              start: week,
              label: new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" }).format(firstDayOfMonth),
            });
            previousMonth = monthKey;
          }
        }
      }

      monthGroups.forEach((group, index) => {
        const label = document.createElement("span");
        const nextStart = monthGroups[index + 1]?.start ?? weekCount;
        label.textContent = group.label;
        label.style.gridColumn = `${group.start + 2} / span ${nextStart - group.start}`;
        monthLabels.append(label);
      });

      status.textContent = `${data.total.lastYear} contributions in the last year.`;
      status.dataset.state = "loaded";
      chart.hidden = false;
    } catch (error) {
      console.error("Could not load GitHub contributions:", error);
      const fallback = document.createElement("a");
      fallback.href = "https://github.com/pascowl";
      fallback.target = "_blank";
      fallback.rel = "noopener noreferrer";
      fallback.textContent = "View the live chart on GitHub.";
      status.replaceChildren(
        document.createTextNode("GitHub contributions could not be loaded. "),
        fallback,
      );
      status.dataset.state = "error";
    }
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
              draft.path.toLocaleLowerCase().startsWith("content/dictionary/") || typeof draft.content !== "string") continue;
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
      const fallback = new URL(root.dataset.homePath, document.baseURI);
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
  const cambridgeLogos = {
    light: "https://dictionary.cambridge.org/external/images/rv2-design/CDO-logo-horizontal-positive.svg",
    dark: "https://dictionary.cambridge.org/external/images/rv2-design/CDO-logo-horizontal-negative.svg",
  };
  const updateCambridgeLogo = () => {
    cambridgeLogo.src = cambridgeLogos[root.dataset.mode === "light" ? "light" : "dark"];
  };
  updateCambridgeLogo();
  if (typeof systemColorScheme.addEventListener === "function") {
    systemColorScheme.addEventListener("change", updateCambridgeLogo);
  } else {
    systemColorScheme.addListener(updateCambridgeLogo);
  }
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
            const title = markdownTitle(draft.content);
            return {
              ...item,
              title,
              searchable: `${item.searchable || ""} ${draft.content}`,
            };
          } catch (error) {
            console.error(`Could not read local draft for ${item.sourcePath}:`, error);
            return item;
          }
        });
        if (homeIndexStatus) homeIndexStatus.textContent = String(searchIndex.length);
      } catch (error) {
        if (homeIndexStatus) homeIndexStatus.textContent = "OFFLINE";
        throw error;
      }
    }
    return searchIndex;
  }

  function libraryShelfName(item) {
    const section = (item.section || item.sourcePath.split("/")[1] || "library")
      .replace(/[-_]+/gu, " ")
      .trim();
    const knownShelves = {
      book: "Books",
      concept: "Concepts",
      person: "People",
      play: "Plays",
      poetry: "Poetry",
    };
    return knownShelves[section.toLocaleLowerCase()] ||
      section.replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
  }

  function libraryNoteTitle(item) {
    const title = typeof item.title === "string" ? item.title.trim() : "";
    if (title) return title;
    return item.sourcePath.split("/").pop()
      .replace(/\.md$/iu, "")
      .replace(/[-_]+/gu, " ")
      .trim();
  }

  function libraryQuestion(item) {
    const title = libraryNoteTitle(item);
    const shelf = libraryShelfName(item);
    const prompts = {
      book: `A book lies open: ${title}. What idea would you carry beyond its final page?`,
      concept: `The idea of ${title} appears in the margins. Where else have you seen it at work?`,
      person: `An old portrait turns toward you. What would you ask ${title}?`,
      play: `A curtain rises on ${title}. Which conflict would you follow?`,
      poetry: `A line from ${title} lingers. What feeling does it leave behind?`,
    };
    const key = (item.section || item.sourcePath.split("/")[1] || "").toLocaleLowerCase();
    return prompts[key] || `You find ${title} on the ${shelf} shelf. What question does it leave behind?`;
  }

  let lastLibraryQuestionPath = "";
  async function showLibraryQuestion(preferredSourcePath = "") {
    if (!libraryOracle || !libraryOracleQuestion || !libraryOracleNote) return;
    libraryOracle.hidden = false;
    libraryOracle.closest(".cursor-stage")?.classList.add("has-library-oracle");
    libraryOracleQuestion.textContent = "The shelves are stirring…";
    libraryOracleNote.hidden = true;
    try {
      const index = await getSearchIndex();
      const notes = index.filter((item) =>
        item.type === "notes" &&
        typeof item.url === "string" && item.url &&
        typeof item.sourcePath === "string" &&
        item.sourcePath.startsWith("Content/") &&
        libraryNoteTitle(item) &&
        !["dictionary", "entries"].includes(item.sourcePath.split("/")[1]?.toLocaleLowerCase()),
      );
      if (!notes.length) {
        libraryOracleQuestion.textContent = "The shelves are waiting for their first note.";
        libraryOracleNext?.setAttribute("disabled", "");
        return;
      }
      libraryOracleNext?.removeAttribute("disabled");
      const preferredItem = notes.find((item) => item.sourcePath === preferredSourcePath);
      const choices = notes.filter((item) => item.sourcePath !== lastLibraryQuestionPath);
      const item = preferredItem || choices[Math.floor(Math.random() * choices.length)] || notes[0];
      lastLibraryQuestionPath = item.sourcePath;
      libraryOracleQuestion.textContent = libraryQuestion(item);
      libraryOracleNote.href = item.url;
      libraryOracleNote.textContent = `Open ${libraryNoteTitle(item)}`;
      libraryOracleNote.hidden = false;
    } catch (error) {
      console.error("Could not create a library question:", error);
      libraryOracleQuestion.textContent = "The library index could not be reached. Try again in a moment.";
    }
  }
  libraryOracleNext?.addEventListener("click", () => void showLibraryQuestion());
  let libraryOracleRefreshTimer;
  window.addEventListener("storage", (event) => {
    const draftPrefix = "pascowl:markdown-draft:";
    if (!libraryOracle || (event.key !== null && !event.key.startsWith(draftPrefix))) return;
    const changedPath = event.key?.slice(draftPrefix.length) || "";
    searchIndex = undefined;
    window.clearTimeout(libraryOracleRefreshTimer);
    libraryOracleRefreshTimer = window.setTimeout(
      () => void showLibraryQuestion(changedPath.startsWith("Content/")
        ? changedPath
        : lastLibraryQuestionPath),
      120,
    );
  });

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
      disclosure.open = currentPath.startsWith(`${folder.path}/`);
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
      if (file.localDraft) item.classList.add("is-local-draft");
      const label = file.url ? document.createElement("a") : document.createElement("span");
      if (file.url) label.href = new URL(file.url, document.baseURI).href;
      label.textContent = file.title;
      label.title = file.sourcePath;
      if (file.sourcePath === currentPath) {
        item.classList.add("is-current");
        label.setAttribute("aria-current", "page");
      }
      item.append(label);
      if (file.localDraft) {
        const draftStatus = document.createElement("small");
        draftStatus.textContent = "LOCAL";
        draftStatus.setAttribute("aria-label", "Local draft");
        item.append(draftStatus);
      }
      list.append(item);
    }
  }

  function getLocalContentDrafts(index) {
    const indexedPaths = new Set(index.map((page) => page.sourcePath).filter(Boolean));
    const drafts = new Map();
    const prefix = "pascowl:markdown-draft:";
    for (let position = 0; position < localStorage.length; position += 1) {
      const key = localStorage.key(position);
      if (!key?.startsWith(prefix)) continue;
      try {
        const value = localStorage.getItem(key);
        if (!value) continue;
        const draft = JSON.parse(value);
        const path = typeof draft.path === "string"
          ? draft.path
          : key.slice(prefix.length);
        if (typeof draft.content !== "string" || path.includes("\\") || path.includes("\0") ||
            !/^Content\/(?:[^/]+\/)*[^/]+\.md$/u.test(path) ||
            path.split("/").some((part) => part === "." || part === "..") ||
            indexedPaths.has(path)) continue;
        const title = markdownTitle(draft.content) || path.split("/").pop().replace(/\.md$/iu, "");
        drafts.set(path, { sourcePath: path, title, url: "", localDraft: true });
      } catch (error) {
        console.error(`Could not read local draft for the Content tree (${key}):`, error);
      }
    }

    if (virtualEntry && !indexedPaths.has(virtualEntry.sourcePath)) {
      drafts.set(virtualEntry.sourcePath, {
        sourcePath: virtualEntry.sourcePath,
        title: virtualEntry.title,
        url: window.location.href,
        localDraft: true,
      });
    }
    return [...drafts.values()];
  }

  async function renderContentTree() {
    if (!contentTreeList) return;
    try {
      const index = await getSearchIndex();
      const rootNode = contentTreeNode("Content", "Content");
      const pages = [...index, ...getLocalContentDrafts(index)];
      for (const page of pages) {
        if (typeof page.sourcePath !== "string" ||
            !page.sourcePath.startsWith("Content/") ||
            /^Content\/settings\.md$/iu.test(page.sourcePath) ||
            page.sourcePath.endsWith("/_index.md") || !page.title) continue;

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
    if (!homeQueryStatus) return;
    homeQueryStatus.textContent = value;
    if (homeQueryStatusRow) homeQueryStatusRow.hidden = value === "IDLE";
  }

  if (commandInput) setHomeQueryStatus("SEARCH");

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
    if (item.section && item.section !== "archive") return "notes";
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

  function setAuthState(state, label, username = "") {
    if (homeGitHubTarget) {
      const ownerAuthenticated = state === "signed-in" &&
        username.toLocaleLowerCase() === "pascowl";
      homeGitHubTarget.dataset.authenticated = String(ownerAuthenticated);
      homeGitHubTarget.title = ownerAuthenticated
        ? `Signed in to GitHub as pascowl. Open repository in ${homeGitHubOpenTarget}.`
        : state === "signed-in"
          ? `Signed in as ${username}; expected GitHub user is pascowl. Open repository in ${homeGitHubOpenTarget}.`
          : `Expected GitHub account: pascowl. Sign-in status is not available. Open repository in ${homeGitHubOpenTarget}.`;
    }
    if (authControl && authLabel) {
      authControl.dataset.authState = state;
      authLabel.textContent = label;
      authControl.disabled = state === "unavailable";
      authControl.setAttribute("aria-label", label);
      authControl.title = state === "signed-in"
        ? "Sign out of Pascowl"
        : state === "unavailable"
          ? "The editor service has not been configured"
          : "Sign in as pascowl";
    }
    if (githubAccount && githubAccountName) {
      const signedIn = state === "signed-in" && Boolean(username);
      githubAccount.hidden = !signedIn;
      if (signedIn) {
        githubAccountName.textContent = username;
        githubAccount.href = `https://github.com/${encodeURIComponent(username)}`;
        githubAccount.setAttribute("aria-label", `GitHub account ${username}`);
        githubAccount.title = username === "pascowl"
          ? "Signed in as the repository owner, pascowl"
          : `Signed in as ${username}; expected GitHub user is pascowl`;
        githubAccount.dataset.expectedOwner = String(username === "pascowl");
      }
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
    if (virtualEntry) {
      setDraftStatus("local", "Local draft");
      saveLocalDraft();
      await openGitHubNewFile(sourcePath, editorInput.value, (message, state) =>
        setEditorStatus(message, state));
      return;
    }

    const githubUrl = new URL(`https://github.com/pascowl/pascowl.com/edit/gh-pages/${encodedPath}`);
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
      setAuthState("signed-out", "Sign in as pascowl");
      return;
    }
    try {
      const result = await apiRequest("/api/auth/status", { token: sessionId });
      setAuthState("signed-in", "Sign out", result.username);
    } catch (error) {
      sessionStorage.removeItem(sessionStorageKey);
      sessionId = "";
      setAuthState("signed-out", "Sign in as pascowl");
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
      setAuthState("signed-out", "Sign in as pascowl");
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

  function openStudyReflectionEditor(sessionId, returnFocus) {
    try {
      if (!editorOverlay || !editorInput || !editorInstance) {
        throw new Error("The advanced editor is unavailable. Reload the page and try again.");
      }
      const session = readStudyStore().sessions.find((item) => item.id === sessionId);
      if (!session) throw new Error("This study session no longer exists on this device.");
      if (!editorOverlay.hidden) throw new Error("Close the current editor before opening a reflection.");

      studyReflectionEditing = {
        id: session.id,
        value: session.reflection,
        originalMarkdown: editorInput.value,
        returnFocus,
      };
      editorInput.value = session.reflection;
      editorInstance.setValue(session.reflection);
      editorInstance.escapeMode();
      editorOverlay.dataset.studyReflectionEditor = "true";
      editorOverlay.classList.add("is-fullscreen");
      editorOverlay.hidden = false;
      document.body.dataset.editMode = "true";
      document.body.dataset.editorFullscreen = "true";
      if (noteContent) noteContent.hidden = true;
      if (noteEditButton) noteEditButton.hidden = true;
      if (editorFilePath) editorFilePath.textContent = `STUDY REFLECTION · ${session.topic}`;
      if (editorTitle) editorTitle.textContent = "Reflection";
      editorFullscreen?.setAttribute("aria-pressed", "true");
      editorFullscreen?.setAttribute("aria-label", "Exit fullscreen editing");
      if (editorFullscreen) editorFullscreen.title = "Exit fullscreen editing";
      editorCloseButton?.setAttribute("aria-label", "Save reflection and close editor");
      if (editorCloseButton) editorCloseButton.title = "Save reflection and close editor";
      editorCloseButton?.querySelector(".sr-only")?.replaceChildren("Save reflection");
      if (editorSyncStatus) editorSyncStatus.textContent = "Local study reflection";
      setVimInputMode("normal");
      editorInstance.focus();
      editorInstance.measure();
    } catch (error) {
      setStudyStatus(error instanceof Error ? error.message : String(error), true);
    }
  }

  function closeStudyReflectionEditor() {
    const editing = studyReflectionEditing;
    if (!editing || !editorOverlay || !editorInput) return;
    studyReflectionEditing = null;
    editorInstance?.escapeMode();
    suppressEditorChanges = true;
    editorInput.value = editing.originalMarkdown;
    editorInstance?.setValue(editing.originalMarkdown);
    suppressEditorChanges = false;
    updateEditorTitle(editing.originalMarkdown);
    if (editorFilePath) editorFilePath.textContent = sourcePath;
    editorOverlay.classList.remove("is-fullscreen");
    delete editorOverlay.dataset.studyReflectionEditor;
    delete document.body.dataset.editorFullscreen;
    delete document.body.dataset.editMode;
    editorFullscreen?.setAttribute("aria-pressed", "false");
    editorFullscreen?.setAttribute("aria-label", "Enter fullscreen editing");
    if (editorFullscreen) editorFullscreen.title = "Enter fullscreen editing";
    editorCloseButton?.setAttribute("aria-label", "Done editing. Draft status: Published · GitHub.");
    if (editorCloseButton) editorCloseButton.title = "Done editing";
    editorCloseButton?.querySelector(".sr-only")?.replaceChildren("Done editing");
    if (editorSyncStatus) editorSyncStatus.textContent = "Published · GitHub";
    if (noteContent) noteContent.hidden = false;
    if (noteEditButton) noteEditButton.hidden = false;
    editorOverlay.hidden = true;
    editing.returnFocus?.focus({ preventScroll: true });
  }

  function saveStudyReflection(closeAfterSave = false) {
    if (!studyReflectionEditing) return;
    try {
      const reflection = studyReflectionEditing.value.trim();
      if (reflection.length > 2000) throw new Error("A reflection can be up to 2,000 characters.");
      const store = readStudyStore();
      const session = store.sessions.find((item) => item.id === studyReflectionEditing.id);
      if (!session) throw new Error("This study session no longer exists on this device.");
      session.reflection = reflection;
      writeStudyStore(store);
      try {
        sessionStorage.setItem(reflectionSavedStatusKey, String(Date.now()));
      } catch (error) {
        console.error("Could not save the homepage reflection status:", error);
      }
      renderStudyDashboard();
      setStudyStatus("Reflection saved on this device.");
      setEditorStatus("Reflection saved on this device.");
      if (closeAfterSave) closeStudyReflectionEditor();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStudyStatus(message, true);
      setEditorStatus(message, "error");
    }
  }

  function closeEditor() {
    if (!editorOverlay) return;
    if (studyReflectionEditing) {
      closeStudyReflectionEditor();
      return;
    }
    if (editorInput && editorInput.value !== publishedMarkdown) {
      applyDraftToPage(editorInput.value);
      if (draftState === "published") setDraftStatus("local", "Local draft");
    }
    editorInstance?.escapeMode();
    editorOpenGeneration += 1;
    if (noteContent) noteContent.hidden = false;
    if (noteEditButton) noteEditButton.hidden = false;
    editorOverlay.classList.remove("is-fullscreen");
    delete document.body.dataset.editorFullscreen;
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
    if (enabled) document.body.dataset.editorFullscreen = "true";
    else delete document.body.dataset.editorFullscreen;
    const label = enabled ? "Exit fullscreen editing" : "Enter fullscreen editing";
    editorFullscreen.setAttribute("aria-pressed", String(enabled));
    editorFullscreen.setAttribute("aria-label", label);
    editorFullscreen.title = label;
    window.requestAnimationFrame(() => editorInstance?.measure());
  }

  function toggleNoteEditing() {
    if (!editorOverlay) return;
    if (studyReflectionEditing) {
      saveStudyReflection(true);
      return;
    }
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
  const studyTrashRetentionMs = 14 * 24 * 60 * 60 * 1000;
  const selectedStudySessionIds = new Set();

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
    if (raw === null) return { version: 2, sessions: [], activeSessions: [], trash: [] };
    let store;
    try {
      store = JSON.parse(raw);
    } catch (error) {
      throw new Error(`Local study data is unreadable and was left untouched. ${error.message}`);
    }
    const isLegacyStore = store && typeof store === "object" && !Array.isArray(store) &&
      store.version === 1 && (store.activeSession === null || isValidStudySession(store.activeSession, true));
    const isCurrentStore = store && typeof store === "object" && !Array.isArray(store) &&
      store.version === 2 && Array.isArray(store.activeSessions) &&
      (store.trash === undefined || Array.isArray(store.trash));
    if (!store || typeof store !== "object" || Array.isArray(store) ||
        !Array.isArray(store.sessions) || (!isLegacyStore && !isCurrentStore)) {
      throw new Error("Local study data has an unsupported or invalid format and was left untouched.");
    }
    const activeSessions = isLegacyStore
      ? store.activeSession ? [store.activeSession] : []
      : store.activeSessions;
    const trashedSessions = isCurrentStore ? store.trash || [] : [];
    const ids = new Set();
    for (const session of store.sessions) {
      if (!isValidStudySession(session) || ids.has(session.id)) {
        throw new Error("Local study data contains an invalid or duplicate session and was left untouched.");
      }
      ids.add(session.id);
    }
    for (const active of activeSessions) {
      if (!isValidStudySession(active, true) || ids.has(active.id)) {
        throw new Error("Local study data contains an invalid or duplicate active session and was left untouched.");
      }
      ids.add(active.id);
    }
    const trash = [];
    for (const entry of trashedSessions) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
          !isValidStudySession(entry.session) || !isStudyTimestamp(entry.deletedAt) ||
          !isStudyTimestamp(entry.expiresAt) ||
          Date.parse(entry.expiresAt) <= Date.parse(entry.deletedAt) ||
          ids.has(entry.session.id)) {
        throw new Error("Local study Trash contains an invalid or duplicate record and was left untouched.");
      }
      ids.add(entry.session.id);
      if (Date.parse(entry.expiresAt) > Date.now()) trash.push(entry);
    }
    const result = { version: 2, sessions: store.sessions, activeSessions, trash };
    if (trash.length !== trashedSessions.length) writeStudyStore(result);
    return result;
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
    return {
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

  function formatStudyTimer(milliseconds) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
  }

  function alignStudyCalendarWeekdays() {
    if (!studyCalendarWeekdays || !studyContributionChart || !studyCalendarMonths) return;
    const chartHeight = studyContributionChart.getBoundingClientRect().height;
    if (!chartHeight) return;
    const monthsHeight = studyCalendarMonths.getBoundingClientRect().height;
    const scrollPadding = studyCalendarScroll
      ? Number.parseFloat(window.getComputedStyle(studyCalendarScroll).paddingTop) || 0
      : 0;
    const labelOffset = monthsHeight + scrollPadding;
    studyCalendarWeekdays.style.height = `${labelOffset + chartHeight}px`;
    studyCalendarWeekdays.style.paddingTop = `${labelOffset}px`;
  }

  function renderStudyContributionChart(store) {
    if (!studyContributionChart || !studyCalendarMonths || !studyCalendarWeekdays ||
        !studyCalendarTodayPulse || !studyTodayStatus || !studyTodayLabel) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const year = today.getFullYear();
    const firstDay = new Date(year, 0, 1);
    const dayCount = new Date(year + 1, 0, 1).getTime() - firstDay.getTime();
    const daysInYear = Math.round(dayCount / 86_400_000);
    const firstDayOffset = (firstDay.getDay() + 6) % 7;
    const weekCount = Math.ceil((firstDayOffset + daysInYear) / 7);
    const dayKey = (value) => {
      const date = new Date(value);
      return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    };
    const counts = new Map();
    for (const session of store.sessions) {
      const key = dayKey(session.endedAt);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const todayKey = dayKey(today);
    if (store.activeSessions.length) {
      counts.set(todayKey, (counts.get(todayKey) || 0) + store.activeSessions.length);
    }

    if (studyCurrentMonthLabel && studyCurrentMonthLine && studyCurrentMonthDays) {
      const month = today.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const monthName = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(today);
      let studiedMonthDays = 0;
      const monthDayLabels = document.createDocumentFragment();
      const monthCells = document.createDocumentFragment();
      for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day);
        const count = counts.get(dayKey(date)) || 0;
        const isToday = day === today.getDate();
        if (count) studiedMonthDays += 1;
        const cell = document.createElement("span");
        cell.className = "study-current-month-cell";
        cell.dataset.level = String(Math.min(count, 4));
        if (isToday) cell.dataset.today = "true";
        cell.title = `${new Intl.DateTimeFormat(undefined, {
          month: "short",
          day: "numeric",
        }).format(date)} · ${count ? `${count} study session${count === 1 ? "" : "s"}` : "No study"}`;
        cell.setAttribute("aria-hidden", "true");
        monthCells.append(cell);

        const dayLabel = document.createElement("span");
        if (day === 1 || day % 5 === 0 || isToday) dayLabel.textContent = String(day);
        dayLabel.style.gridColumn = String(day);
        monthDayLabels.append(dayLabel);
      }
      studyCurrentMonthLabel.textContent = monthName;
      if (studyCurrentMonthNumber) {
        studyCurrentMonthNumber.textContent = String(month + 1).padStart(2, "0");
        studyCurrentMonthNumber.setAttribute("aria-label", `Month ${month + 1}`);
      }
      studyCurrentMonthDays.replaceChildren(monthDayLabels);
      studyCurrentMonthDays.style.setProperty("--study-month-days", String(daysInMonth));
      studyCurrentMonthLine.replaceChildren(monthCells);
      studyCurrentMonthLine.style.setProperty("--study-month-days", String(daysInMonth));
      studyCurrentMonthLine.setAttribute(
        "aria-label",
        `${monthName}: ${studiedMonthDays} ${studiedMonthDays === 1 ? "day" : "days"} with study sessions.`,
      );
    }

    const cells = document.createDocumentFragment();
    const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    if (!studyCalendarWeekdays.childElementCount) {
      weekdayLabels.forEach((label) => {
        const weekday = document.createElement("span");
        weekday.textContent = label;
        studyCalendarWeekdays.append(weekday);
      });
    }

    for (let slot = 0; slot < firstDayOffset; slot += 1) {
      const empty = document.createElement("span");
      empty.className = "study-contribution-empty";
      empty.setAttribute("aria-hidden", "true");
      empty.style.gridColumn = String(Math.floor(slot / 7) + 1);
      empty.style.gridRow = String((slot % 7) + 1);
      cells.append(empty);
    }

    let activeDays = 0;
    for (let index = 0; index < daysInYear; index += 1) {
      const date = new Date(year, 0, index + 1);
      const slot = firstDayOffset + index;
      const count = counts.get(dayKey(date)) || 0;
      const isToday = dayKey(date) === todayKey;
      if (count) activeDays += 1;
      const cell = document.createElement("span");
      cell.className = "study-contribution-cell";
      cell.dataset.level = String(Math.min(count, 4));
      if (date > today) cell.dataset.future = "true";
      if (isToday) cell.dataset.today = "true";
      const weekdayIndex = (date.getDay() + 6) % 7;
      cell.dataset.weekday = weekdayLabels[weekdayIndex];
      cell.textContent = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"][weekdayIndex];
      cell.style.gridColumn = String(Math.floor(slot / 7) + 1);
      cell.style.gridRow = String((slot % 7) + 1);
      const dateLabel = new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(date);
      cell.title = `${dateLabel} · ${count ? `${count} study session${count === 1 ? "" : "s"}` : "No study"}`;
      cell.setAttribute("aria-hidden", "true");
      cells.append(cell);
    }
    const lastSlot = firstDayOffset + daysInYear;
    for (let slot = lastSlot; slot < weekCount * 7; slot += 1) {
      const empty = document.createElement("span");
      empty.className = "study-contribution-empty";
      empty.setAttribute("aria-hidden", "true");
      empty.style.gridColumn = String(Math.floor(slot / 7) + 1);
      empty.style.gridRow = String((slot % 7) + 1);
      cells.append(empty);
    }

    const monthLabels = document.createDocumentFragment();
    for (let month = 0; month < 12; month += 1) {
      const date = new Date(year, month, 1);
      const week = Math.floor((firstDayOffset + Math.floor((date - firstDay) / 86_400_000)) / 7);
      const label = document.createElement("span");
      label.textContent = new Intl.DateTimeFormat(undefined, { month: "short" }).format(date);
      label.style.gridColumn = String(week + 1);
      label.style.gridRow = "1";
      label.title = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(date);
      monthLabels.append(label);
    }
    studyCalendarMonths.replaceChildren(monthLabels, studyCalendarTodayPulse);
    studyCalendarMonths.style.setProperty("--study-week-count", String(weekCount));
    studyContributionChart.style.setProperty("--study-week-count", String(weekCount));
    const todayWeek = Math.floor((firstDayOffset + Math.floor((today - firstDay) / 86_400_000)) / 7);
    studyCalendarTodayPulse.style.gridColumn = String(todayWeek + 1);
    studyCalendarTodayPulse.dataset.state = counts.get(todayKey) ? "studied" : "empty";
    studyContributionChart.replaceChildren(cells);
    studyContributionChart.setAttribute(
      "aria-label",
      `Study activity for ${year}. ${activeDays} ${activeDays === 1 ? "day" : "days"} with sessions.`,
    );
    window.requestAnimationFrame(alignStudyCalendarWeekdays);
    const studiedToday = Boolean(counts.get(todayKey));
    studyTodayStatus.dataset.state = studiedToday ? "studied" : "empty";
    studyTodayLabel.textContent = studiedToday ? `Today · studied · ${year}` : `Today · no study logged · ${year}`;
    if (studyContributionCaption) {
      studyContributionCaption.textContent = `${year} · ${daysInYear} DAYS · MON–SUN · EACH SQUARE IS A DAY`;
    }
  }

  window.addEventListener("resize", alignStudyCalendarWeekdays, { passive: true });
  studyYearToggle?.addEventListener("click", () => {
    const expanded = studyYearToggle.getAttribute("aria-expanded") !== "true";
    studyYearToggle.setAttribute("aria-expanded", String(expanded));
    studyYearToggle.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} year chart`);
    studyYearToggle.title = `${expanded ? "Collapse" : "Expand"} year chart`;
    if (studyYearView) studyYearView.hidden = !expanded;
    if (expanded) window.requestAnimationFrame(alignStudyCalendarWeekdays);
  });
  if (studyContributionChart && "ResizeObserver" in window) {
    const studyCalendarResizeObserver = new ResizeObserver(alignStudyCalendarWeekdays);
    studyCalendarResizeObserver.observe(studyContributionChart);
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

  function updateStudyBulkSelection() {
    if (!studyBulkDeleteButton) return;
    const count = selectedStudySessionIds.size;
    const label = count
      ? `Move ${count} selected reflection${count === 1 ? "" : "s"} to Trash`
      : "Bulk delete selected reflections";
    studyBulkDeleteButton.disabled = count === 0;
    studyBulkDeleteButton.setAttribute("aria-label", label);
    studyBulkDeleteButton.title = label;
  }

  function renderStudyTrash(store) {
    if (!studyTrashSection || !studyTrashList) return;
    const entries = [...store.trash].sort((left, right) =>
      Date.parse(right.deletedAt) - Date.parse(left.deletedAt));
    studyTrashSection.hidden = entries.length === 0;
    if (studyTrashCount) studyTrashCount.textContent = String(entries.length);
    studyTrashList.replaceChildren();
    const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
    for (const entry of entries) {
      const item = document.createElement("li");
      item.className = "study-trash-item";
      const details = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = entry.session.topic;
      const expires = document.createElement("p");
      expires.className = "study-session-meta";
      expires.textContent = `Expires ${dateFormatter.format(new Date(entry.expiresAt))}`;
      const reflection = document.createElement("p");
      reflection.className = "study-trash-reflection";
      reflection.textContent = entry.session.reflection || "No reflection saved.";
      details.append(title, expires, reflection);
      const restore = createStudyIconButton(
        `Restore reflection for ${entry.session.topic}`,
        "study-trash-restore",
        entry.session.id,
        "M3 11a9 9 0 1 1 2.64 6.36M3 4v7h7",
      );
      item.append(details, restore);
      studyTrashList.append(item);
    }
  }

  function createStudyIconButton(label, action, value, pathData, className = "") {
    const button = document.createElement("button");
    button.className = `study-icon-button${className ? ` ${className}` : ""}`;
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    if (action) button.setAttribute(`data-${action}`, value);
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "1.8");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", pathData);
    icon.append(path);
    button.append(icon);
    return button;
  }

  function startStudySession(topic, course = "") {
    const cleanTopic = topic.trim();
    if (!cleanTopic || cleanTopic.length > 120) {
      throw new Error("Enter a study topic up to 120 characters.");
    }
    const store = readStudyStore();
    const context = currentStudyContext();
    const session = {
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
    store.activeSessions.push(session);
    writeStudyStore(store);
    renderStudyDashboard();
    return session;
  }

  function resumeStudySession(sessionId) {
    const store = readStudyStore();
    const previous = store.sessions.find((session) => session.id === sessionId);
    if (!previous) throw new Error("This completed study session no longer exists on this device.");
    const session = {
      ...previous,
      id: newStudySessionId(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      reflection: "",
      nextAction: "",
    };
    store.activeSessions.push(session);
    writeStudyStore(store);
    renderStudyDashboard();
    return session;
  }

  function stopStudySession(sessionId = "") {
    const store = readStudyStore();
    if (!store.activeSessions.length) throw new Error("There are no active study sessions to end.");
    let active;
    const requestedId = sessionId.trim();
    if (requestedId) {
      const matches = store.activeSessions.filter((session) => session.id === requestedId || session.id.startsWith(requestedId));
      if (matches.length > 1) throw new Error("That session ID is ambiguous. Use more characters.");
      if (!matches.length) throw new Error("No active session matches that ID.");
      active = matches[0];
    } else {
      if (store.activeSessions.length > 1) {
        throw new Error("Multiple sessions are active. End one on the Study page or use :study stop <ID>.");
      }
      active = store.activeSessions[0];
    }
    const endedAt = Math.max(Date.now(), Date.parse(active.startedAt));
    const session = { ...active, endedAt: new Date(endedAt).toISOString() };
    store.sessions.push(session);
    store.activeSessions = store.activeSessions.filter((item) => item.id !== active.id);
    writeStudyStore(store);
    renderStudyDashboard();
    return session;
  }

  function moveStudySessionsToTrash(sessionIds) {
    const store = readStudyStore();
    const selectedIds = new Set(sessionIds);
    const removed = store.sessions.filter((session) => selectedIds.has(session.id));
    if (!removed.length) throw new Error("No selected completed reflections were found.");
    const deletedAt = new Date();
    const expiresAt = new Date(deletedAt.getTime() + studyTrashRetentionMs);
    store.trash.push(...removed.map((session) => ({
      session,
      deletedAt: deletedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    })));
    store.sessions = store.sessions.filter((session) => !selectedIds.has(session.id));
    writeStudyStore(store);
    removed.forEach((session) => selectedStudySessionIds.delete(session.id));
    renderStudyDashboard();
    return removed.length;
  }

  function restoreStudySessionFromTrash(sessionId) {
    const store = readStudyStore();
    const entry = store.trash.find((item) => item.session.id === sessionId);
    if (!entry) throw new Error("This study reflection is no longer in Trash.");
    store.trash = store.trash.filter((item) => item.session.id !== sessionId);
    store.sessions.push(entry.session);
    writeStudyStore(store);
    renderStudyDashboard();
    return entry.session;
  }

  function initializeHomeStudyGraph() {
    if (!homeAsciiLogo || homeStudyGraphInitialized) return;
    const lines = homeAsciiLogo.textContent.replace(/\r\n/gu, "\n").split("\n");
    const positions = [];
    const brailleDots = [
      { bit: 0, x: 0, y: 0 },
      { bit: 3, x: 1, y: 0 },
      { bit: 1, x: 0, y: 1 },
      { bit: 4, x: 1, y: 1 },
      { bit: 2, x: 0, y: 2 },
      { bit: 5, x: 1, y: 2 },
      { bit: 6, x: 0, y: 3 },
      { bit: 7, x: 1, y: 3 },
    ];

    lines.forEach((line, row) => {
      [...line].forEach((character, column) => {
        const code = character.codePointAt(0);
        if (code < 0x2800 || code > 0x28ff) return;
        const mask = code - 0x2800;
        brailleDots.forEach(({ bit, x, y }) => {
          if (mask & (1 << bit)) positions.push({ x: column * 2 + x, y: row * 4 + y });
        });
      });
    });

    const graphDayCount = Math.min(homeStudyGraphDayCount, positions.length);
    const dayByPosition = new Map();
    for (let day = 0; day < graphDayCount; day += 1) {
      const positionIndex = Math.floor(((day + 0.5) * positions.length) / graphDayCount);
      dayByPosition.set(positionIndex, day);
    }

    const dotGrid = document.createElement("span");
    dotGrid.className = "home-ascii-dot-grid";
    dotGrid.setAttribute("aria-hidden", "true");
    dotGrid.style.gridTemplateColumns = `repeat(${columnCount * 2}, var(--home-ascii-dot-size))`;
    dotGrid.style.gridTemplateRows = `repeat(${lines.length * 4}, var(--home-ascii-dot-size))`;
    homeStudyGraphDots = Array(graphDayCount);
    positions.forEach((position, index) => {
      const dot = document.createElement("span");
      dot.className = "home-ascii-dot";
      dot.style.gridColumn = String(position.x + 1);
      dot.style.gridRow = String(position.y + 1);
      const dayIndex = dayByPosition.get(index);
      if (dayIndex === undefined) {
        dot.dataset.state = "decoration";
      } else {
        dot.dataset.state = "none";
        homeStudyGraphDots[dayIndex] = dot;
      }
      dotGrid.append(dot);
    });

    const electricGrid = document.createElement("span");
    electricGrid.className = "home-ascii-electric-grid";
    electricGrid.setAttribute("aria-hidden", "true");
    electricGrid.style.gridTemplateColumns = `repeat(${columnCount * 2}, var(--home-ascii-dot-size))`;
    electricGrid.style.gridTemplateRows = `repeat(${lines.length * 4}, var(--home-ascii-dot-size))`;
    const occupiedPositions = new Set(positions.map(({ x, y }) => `${x},${y}`));
    for (let y = 0; y < lines.length * 4; y += 1) {
      for (let x = 0; x < columnCount * 2; x += 1) {
        if (occupiedPositions.has(`${x},${y}`)) continue;
        const dot = document.createElement("span");
        dot.className = "home-ascii-electric-dot";
        dot.style.gridColumn = String(x + 1);
        dot.style.gridRow = String(y + 1);
        electricGrid.append(dot);
      }
    }

    homeAsciiLogo.replaceChildren(dotGrid, electricGrid);
    homeAsciiLogo.classList.add("is-study-graph");
    homeAsciiLogo.setAttribute("role", "img");
    homeAsciiLogo.removeAttribute("aria-hidden");
    homeAsciiLogo.hidden = false;
    homeStudyGraphInitialized = true;
  }

  function positionHomeStudyGraph() {
    if (!homeAsciiLogo || homeAsciiLogo.hidden || !homeDashboard || !homeAboutLink) return;
    const stage = homeAsciiLogo.parentElement;
    if (!stage) return;
    const stageRect = stage.getBoundingClientRect();
    const dashboardBottom = homeDashboard.getBoundingClientRect().bottom;
    const aboutTop = homeAboutLink.getBoundingClientRect().top;
    const graphHeight = homeAsciiLogo.getBoundingClientRect().height;
    const availableHeight = aboutTop - dashboardBottom;
    if (availableHeight <= graphHeight) {
      homeAsciiLogo.style.top = "50%";
      resizeTerminalInput();
      return;
    }
    const centerY = dashboardBottom + availableHeight / 2;
    homeAsciiLogo.style.top = `${centerY - stageRect.top}px`;
    resizeTerminalInput();
  }

  window.addEventListener("resize", positionHomeStudyGraph, { passive: true });
  if ("ResizeObserver" in window) {
    const homeGraphPositionObserver = new ResizeObserver(positionHomeStudyGraph);
    [homeDashboard, homeAsciiLogo, homeAboutLink].forEach((element) => {
      if (element) homeGraphPositionObserver.observe(element);
    });
  }

  function renderHomeStudyGraph(store) {
    if (!homeAsciiLogo) return;
    initializeHomeStudyGraph();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const firstDay = new Date(today);
    firstDay.setDate(firstDay.getDate() - homeStudyGraphDots.length + 1);
    const dayIndexes = new Map();
    const doneCounts = Array(homeStudyGraphDots.length).fill(0);
    const activeCounts = Array(homeStudyGraphDots.length).fill(0);
    const dates = [];

    for (let index = 0; index < homeStudyGraphDots.length; index += 1) {
      const date = new Date(firstDay);
      date.setDate(firstDay.getDate() + index);
      dates.push(date);
      dayIndexes.set(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`, index);
    }

    const dateKey = (timestamp) => {
      const date = new Date(timestamp);
      return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    };
    store.sessions.forEach((session) => {
      const dayIndex = dayIndexes.get(dateKey(session.endedAt));
      if (dayIndex !== undefined) doneCounts[dayIndex] += 1;
    });
    const activeDayIndex = dayIndexes.get(dateKey(Date.now()));
    if (activeDayIndex !== undefined) activeCounts[activeDayIndex] = store.activeSessions.length;

    let doneDays = 0;
    let activeDays = 0;
    homeStudyGraphDots.forEach((dot, index) => {
      const doneCount = doneCounts[index];
      const activeCount = activeCounts[index];
      const state = activeCount ? "active" : doneCount ? "done" : "none";
      dot.dataset.state = state;
      const sessionLabels = [];
      if (doneCount) sessionLabels.push(`${doneCount} completed session${doneCount === 1 ? "" : "s"}`);
      if (activeCount) sessionLabels.push(`${activeCount} active session${activeCount === 1 ? "" : "s"}`);
      dot.title = `${dates[index].toLocaleDateString()} · ${sessionLabels.join(", ") || "No study sessions"}`;
      if (doneCount) doneDays += 1;
      if (activeCount) activeDays += 1;
    });
    const doneDayLabel = `${doneDays} ${doneDays === 1 ? "day" : "days"} with completed sessions`;
    const activeDayLabel = `${activeDays} ${activeDays === 1 ? "day" : "days"} with active sessions`;
    homeAsciiLogo.setAttribute(
      "aria-label",
      `Study contributions for the past ${homeStudyGraphDots.length} days: ${doneDayLabel}, ${activeDayLabel}.`,
    );
    positionHomeStudyGraph();
  }

  function renderHomeStudyGraphUnavailable() {
    if (!homeAsciiLogo) return;
    try {
      initializeHomeStudyGraph();
      homeStudyGraphDots.forEach((dot) => {
        dot.dataset.state = "unavailable";
        dot.removeAttribute("title");
      });
      homeAsciiLogo.setAttribute("aria-label", "Study contributions are unavailable because local session data could not be read.");
    } catch (error) {
      console.error("Could not initialize the homepage study contribution graph:", error);
    }
  }

  function renderHomeStudySessions(store) {
    if (!homeSessionList) return;
    const sessions = [
      ...store.activeSessions
        .map((session) => ({ session, active: true, activityAt: session.startedAt }))
        .sort((left, right) => Date.parse(right.activityAt) - Date.parse(left.activityAt)),
      ...store.sessions
        .map((session) => ({ session, active: false, activityAt: session.endedAt }))
        .sort((left, right) => Date.parse(right.activityAt) - Date.parse(left.activityAt)),
    ];
    homeSessionList.replaceChildren();
    if (!sessions.length) {
      const empty = document.createElement("li");
      empty.textContent = "No study sessions yet.";
      homeSessionList.append(empty);
    } else {
      const dateFormatter = new Intl.DateTimeFormat(undefined, {
        month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
      });
      for (const { session, active, activityAt } of sessions.slice(0, 3)) {
        const item = document.createElement("li");
        item.className = "home-session-item";
        const topic = document.createElement("span");
        topic.className = "home-session-title";
        topic.textContent = session.topic;
        const meta = document.createElement("span");
        meta.className = "home-session-meta";
        const state = document.createElement("span");
        state.className = "home-session-state";
        state.dataset.state = active ? "active" : "done";
        state.textContent = active ? "ACTIVE" : "DONE";
        const time = document.createElement("time");
        time.dateTime = activityAt;
        time.textContent = dateFormatter.format(new Date(activityAt));
        meta.append(state, time);
        item.append(topic, meta);
        homeSessionList.append(item);
      }
    }

    if (sessions.length > 3) {
      const more = document.createElement("li");
      more.className = "home-recent-more";
      const moreLink = document.createElement("a");
      moreLink.href = new URL("/about/#github-contributions", document.baseURI).href;
      moreLink.textContent = "and more...";
      moreLink.setAttribute("aria-label", "View all study sessions");
      more.append(moreLink);
      homeSessionList.append(more);
    }
  }

  function renderHomeStudyStatus(store = null) {
    try {
      const studyStore = store || readStudyStore();
      const activeSessions = studyStore.activeSessions;
      if (homeActiveSessionCount) homeActiveSessionCount.textContent = String(activeSessions.length);
      if (homeDoneSessionCount) homeDoneSessionCount.textContent = String(studyStore.sessions.length);
      renderHomeStudySessions(studyStore);
      renderHomeStudyGraph(studyStore);
    } catch (error) {
      console.error("Could not read the local study session for the homepage status:", error);
      if (homeActiveSessionCount) homeActiveSessionCount.textContent = "ERROR";
      if (homeDoneSessionCount) homeDoneSessionCount.textContent = "ERROR";
      if (homeSessionList) {
        const error = document.createElement("li");
        error.textContent = "Study session history is unavailable.";
        homeSessionList.replaceChildren(error);
      }
      renderHomeStudyGraphUnavailable();
    }
  }

  function showHomeReflectionSavedStatus() {
    if (!homeReflectionSavedStatus) return;
    try {
      const savedAt = Number(sessionStorage.getItem(reflectionSavedStatusKey));
      sessionStorage.removeItem(reflectionSavedStatusKey);
      if (!Number.isFinite(savedAt) || Date.now() - savedAt > 10 * 60 * 1000) return;
      homeReflectionSavedStatus.hidden = false;
      window.setTimeout(() => { homeReflectionSavedStatus.hidden = true; }, 10_000);
    } catch (error) {
      console.error("Could not display the reflection save status on the homepage:", error);
    }
  }

  function renderStudyDashboard() {
    if (!studyDashboard) {
      if (homeAsciiLogo || homeActiveSessionCount || homeDoneSessionCount || homeSessionList) {
        renderHomeStudyStatus();
      }
      return;
    }
    try {
      const store = readStudyStore();
      renderHomeStudyStatus(store);
      renderStudyContributionChart(store);
      const activeSessions = [...store.activeSessions].sort((left, right) =>
        Date.parse(left.startedAt) - Date.parse(right.startedAt));
      studyActiveCount.textContent = String(activeSessions.length);
      studyActiveSession.hidden = !activeSessions.length;
      studyActiveSessionList.replaceChildren();
      const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
      for (const active of activeSessions) {
        const item = document.createElement("li");
        item.className = "study-active-session-item";
        const details = document.createElement("div");
        details.className = "study-active-session-info";
        const title = document.createElement("h4");
        title.textContent = active.topic;
        const meta = document.createElement("p");
        meta.className = "study-session-meta";
        const metaText = [
          active.course,
          dateFormatter.format(new Date(active.startedAt)),
          active.noteTitle,
        ].filter(Boolean).join(" · ");
        const identifier = document.createElement("code");
        identifier.className = "study-session-id";
        identifier.textContent = active.id.slice(0, 8);
        if (metaText) meta.append(document.createTextNode(`${metaText} · `));
        meta.append(document.createTextNode("ID "), identifier);
        const duration = document.createElement("p");
        duration.className = "study-session-duration";
        duration.dataset.studyStarted = active.startedAt;
        duration.setAttribute("role", "timer");
        duration.setAttribute("aria-label", "Active session timer");
        duration.textContent = formatStudyTimer(Date.now() - Date.parse(active.startedAt));
        details.append(title, meta, duration);
        const endButton = createStudyIconButton(
          `End session for ${active.topic}`,
          "study-stop-session",
          active.id,
          "M6 6h12v12H6z",
        );
        item.append(details, endButton);
        studyActiveSessionList.append(item);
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
      const currentIds = new Set(sessions.map((session) => session.id));
      for (const id of selectedStudySessionIds) {
        if (!currentIds.has(id)) selectedStudySessionIds.delete(id);
      }
      if (!sessions.length) {
        const empty = document.createElement("li");
        empty.className = "study-history-empty";
        empty.textContent = "No completed sessions yet. Start with one course or question you want to understand better.";
        studySessionList.append(empty);
      }
      for (const session of sessions) {
        const item = document.createElement("li");
        item.className = "study-session-item";
        if (selectedStudySessionIds.has(session.id)) item.classList.add("is-selected");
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

        const reflectionDisplay = document.createElement("div");
        reflectionDisplay.className = "study-session-reflection";
        const reflectionHeader = document.createElement("div");
        reflectionHeader.className = "study-reflection-heading";
        const reflectionHeading = document.createElement("h4");
        reflectionHeading.textContent = "Reflection";
        const selectLabel = document.createElement("label");
        selectLabel.className = "study-reflection-select";
        const selectInput = document.createElement("input");
        selectInput.type = "checkbox";
        selectInput.dataset.studySelectSession = session.id;
        selectInput.checked = selectedStudySessionIds.has(session.id);
        selectInput.setAttribute("aria-label", `Select reflection for ${session.topic}`);
        selectLabel.append(selectInput);
        const fullscreenEdit = createStudyIconButton(
          "Open reflection in fullscreen editor",
          "study-fullscreen-reflection",
          session.id,
          "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
        );
        reflectionHeader.append(selectLabel, reflectionHeading, fullscreenEdit);
        const reflectionText = document.createElement("p");
        reflectionText.textContent = session.reflection || "No reflection saved.";
        reflectionDisplay.append(reflectionHeader, reflectionText);

        const sessionActions = document.createElement("div");
        sessionActions.className = "study-session-actions";
        const recordActions = document.createElement("div");
        recordActions.className = "study-session-record-actions";
        const resume = createStudyIconButton(
          "Resume session",
          "study-resume",
          session.id,
          "m8 5 11 7-11 7z",
        );
        const remove = createStudyIconButton(
          "Delete session",
          "study-delete",
          session.id,
          "M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 10v6m4-6v6",
        );
        recordActions.append(resume, remove);
        sessionActions.append(recordActions);
        item.append(reflectionDisplay, sessionActions);
        studySessionList.append(item);
      }
      renderStudyTrash(store);
      updateStudyBulkSelection();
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
      const existingIds = new Set([
        ...store.sessions.map((session) => session.id),
        ...store.activeSessions.map((session) => session.id),
        ...store.trash.map((entry) => entry.session.id),
      ]);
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
      setStudyStatus("Completed study sessions exported. Active sessions, if any, remain on this device.");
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
    { id: "open-settings", title: "Open appearance settings", detail: "Appearance follows your system setting." },
    { id: "print-page", title: "Print this page (:print, :p)", detail: "Open the clean, print-friendly version of this page." },
    { id: "print-settings", title: "Printer settings", detail: "Choose a print typeface and compact or standard margins." },
    { id: "toggle-editing", title: "Toggle note editing", detail: "Switch between the note and its Markdown source." },
    { id: "line-length", title: "Toggle readable line length", detail: "Change the note reading column width." },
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
    commandPaletteReturnFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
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
    } else if (commandPaletteReturnFocus?.isConnected) {
      commandPaletteReturnFocus.focus({ preventScroll: true });
    }
    commandPaletteReturnFocus = null;
  }

  function openPrintSettingsDialog() {
    if (!printSettingsDialog || !printFontSelect || !printMarginSelect) {
      showCommandMessage("Printer settings are unavailable on this page.");
      return;
    }
    printFontSelect.value = root.dataset.printFont;
    printMarginSelect.value = root.dataset.printMargin;
    if (printSettingsStatus) {
      printSettingsStatus.textContent = "";
      printSettingsStatus.hidden = true;
    }
    printSettingsDialog.hidden = false;
    printFontSelect.focus();
  }

  function closePrintSettingsDialog() {
    if (!printSettingsDialog) return;
    printSettingsDialog.hidden = true;
    const focusTarget = commandInput || noteActionsToggle || document.querySelector(".site-header a");
    focusTarget?.focus({ preventScroll: true });
  }

  function savePrintSettings() {
    if (!printFontSelect || !printMarginSelect || !printPageRule) {
      showCommandMessage("Printer settings could not be applied. Reload the page and try again.");
      return;
    }
    const font = printFontSelect.value;
    const margin = printMarginSelect.value;
    if (!Object.prototype.hasOwnProperty.call(printFonts, font) ||
        !Object.prototype.hasOwnProperty.call(printMargins, margin)) {
      if (printSettingsStatus) {
        printSettingsStatus.textContent = "Choose a valid typeface and margin size.";
        printSettingsStatus.hidden = false;
      }
      return;
    }
    try {
      localStorage.setItem("pascowl:print-font", font);
      localStorage.setItem("pascowl:print-margin", margin);
    } catch (error) {
      if (printSettingsStatus) {
        printSettingsStatus.textContent = `Could not save printer settings. ${error.message}`;
        printSettingsStatus.hidden = false;
      }
      return;
    }
    root.dataset.printFont = font;
    root.dataset.printMargin = margin;
    printPageRule.textContent = `@page { margin: ${printMargins[margin]}; }`;
    closePrintSettingsDialog();
    showCommandMessage("Printer settings saved for this device.");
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
        if (!/^[\p{Letter}\p{Number}_. ,&-]+$/u.test(part) || part === "." || part === "..") break;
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

  function rebuildHomeExplorerItems(selectedPath = "") {
    if (!homeExplorerRoot) return;
    const items = [{ kind: "folder", name: "Content", path: "Content", depth: 0 }];
    const appendChildren = (node, depth) => {
      const folders = [...node.folders.values()]
        .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
      for (const folder of folders) {
        items.push({ kind: "folder", name: folder.name, path: folder.path, depth });
        if (homeExplorerExpanded.has(folder.path)) appendChildren(folder, depth + 1);
      }
      const files = [...node.files]
        .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
      for (const file of files) {
        items.push({ kind: "file", name: file.name, path: file.path, depth });
      }
    };
    if (homeExplorerExpanded.has("Content")) appendChildren(homeExplorerRoot, 1);
    homeExplorerItems = items;
    const selectedIndex = items.findIndex((item) => item.path === selectedPath);
    if (selectedIndex >= 0) homeExplorerSelection = selectedIndex;
    else homeExplorerSelection = Math.min(homeExplorerSelection, items.length - 1);
  }

  function renderHomeExplorer() {
    if (!commandOutput) return;
    const section = document.createElement("section");
    section.className = "terminal-explorer";
    const heading = document.createElement("p");
    heading.className = "terminal-explorer-heading";
    heading.textContent = "CONTENT FILES";
    const list = document.createElement("ul");
    list.className = "terminal-explorer-tree";
    list.setAttribute("role", "tree");
    list.setAttribute("aria-label", "Content folders and Markdown files");
    homeExplorerItems.forEach((item, index) => {
      const row = document.createElement("li");
      row.setAttribute("role", "none");
      const button = document.createElement("button");
      button.id = `home-explorer-item-${index}`;
      button.type = "button";
      button.className = "terminal-result terminal-explorer-item";
      button.setAttribute("role", "treeitem");
      button.setAttribute("aria-level", String(item.depth + 1));
      button.setAttribute("aria-selected", String(index === homeExplorerSelection));
      if (item.kind === "folder") {
        const expanded = homeExplorerExpanded.has(item.path);
        button.setAttribute("aria-expanded", String(expanded));
        button.textContent = `${"  ".repeat(item.depth)}${expanded ? "- " : "+ "}${item.name}/`;
      } else {
        button.textContent = `${"  ".repeat(item.depth)}  ${item.name}`;
      }
      button.title = item.path;
      button.addEventListener("click", () => {
        if (index === homeExplorerSelection) {
          void activateHomeExplorerItem(item);
          return;
        }
        homeExplorerSelection = index;
        renderHomeExplorer();
        commandInput?.focus({ preventScroll: true });
      });
      row.append(button);
      list.append(row);
    });
    const status = document.createElement("p");
    status.className = "terminal-explorer-status";
    status.setAttribute("role", "status");
    status.textContent = homeExplorerStatus ||
      "j/k select · Enter open or expand · m move · r rename · d Trash · Alt+M move · q close";
    section.append(heading, list, status);
    commandOutput.replaceChildren(section);
    commandOutput.hidden = false;
    commandInput?.setAttribute("aria-expanded", "true");
    commandInput?.setAttribute("aria-activedescendant", `home-explorer-item-${homeExplorerSelection}`);
  }

  function setHomeExplorerStatus(message) {
    homeExplorerStatus = message;
    renderHomeExplorer();
  }

  function closeHomeFileExplorer() {
    homeExplorerVisible = false;
    homeExplorerStatus = "";
    commandOutput?.replaceChildren();
    if (commandOutput) commandOutput.hidden = true;
    commandInput?.setAttribute("aria-expanded", "false");
    commandInput?.removeAttribute("aria-activedescendant");
    commandInput?.focus({ preventScroll: true });
  }

  async function openHomeFileExplorer(selectedPath = "") {
    if (homeEntryMode && homeEntryBuffer.trim()) {
      try {
        getPendingHomeEntry(homeEntryBuffer);
      } catch (error) {
        showCommandMessage(`Could not keep the quick-entry draft. ${error.message}`);
        return false;
      }
    }
    homeExplorerVisible = true;
    homeExplorerStatus = "Loading Content files…";
    commandInput?.focus({ preventScroll: true });
    renderHomeExplorer();
    try {
      let paths;
      if (apiBase && sessionId) {
        const result = await apiRequest("/api/tree", { token: sessionId });
        paths = result.paths;
      } else {
        const index = await getSearchIndex();
        paths = index.map((item) => item.sourcePath).filter(Boolean);
      }
      if (!Array.isArray(paths)) throw new TypeError("The Content file list was invalid.");
      homeExplorerRoot = createMoveTree(paths);
      homeExplorerExpanded.add("Content");
      if (selectedPath.startsWith("Content/")) {
        const parts = selectedPath.split("/");
        let parentPath = "Content";
        for (const part of parts.slice(1, -1)) {
          parentPath += `/${part}`;
          homeExplorerExpanded.add(parentPath);
        }
      }
      rebuildHomeExplorerItems(selectedPath || homeExplorerItems[homeExplorerSelection]?.path || "Content");
      homeExplorerStatus = "";
      renderHomeExplorer();
      return true;
    } catch (error) {
      console.error("Could not load the Content explorer:", error);
      homeExplorerStatus = `Could not load Content files. ${error.message}`;
      renderHomeExplorer();
      return false;
    }
  }

  function selectedHomeExplorerItem() {
    return homeExplorerItems[homeExplorerSelection] || null;
  }

  function moveHomeExplorerSelection(offset) {
    homeExplorerSelection = Math.max(
      0,
      Math.min(homeExplorerItems.length - 1, homeExplorerSelection + offset),
    );
    renderHomeExplorer();
  }

  function toggleHomeExplorerFolder(item, expanded = !homeExplorerExpanded.has(item.path)) {
    if (!item || item.kind !== "folder") return;
    if (expanded) homeExplorerExpanded.add(item.path);
    else homeExplorerExpanded.delete(item.path);
    rebuildHomeExplorerItems(item.path);
    renderHomeExplorer();
  }

  async function activateHomeExplorerItem(item) {
    if (!item) return;
    if (item.kind === "folder") {
      toggleHomeExplorerFolder(item);
      return;
    }
    if (homeEntryBuffer.trim()) {
      try {
        getPendingHomeEntry(homeEntryBuffer);
      } catch (error) {
        setHomeExplorerStatus(`Could not keep the quick-entry draft. ${error.message}`);
        return;
      }
    }
    try {
      const index = await getSearchIndex();
      const indexedFile = index.find((page) => page.sourcePath === item.path);
      if (indexedFile?.url) {
        window.location.assign(new URL(indexedFile.url, document.baseURI));
      } else {
        const encodedPath = item.path.split("/").map(encodeURIComponent).join("/");
        window.location.assign(`https://github.com/pascowl/pascowl.com/blob/gh-pages/${encodedPath}`);
      }
    } catch (error) {
      console.error("Could not open the selected Content file:", error);
      setHomeExplorerStatus(`Could not open ${item.path}. ${error.message}`);
    }
  }

  function isValidExplorerMarkdownPath(path) {
    return typeof path === "string" && path.length <= 240 &&
      path.startsWith("Content/") && path.endsWith(".md") &&
      path.split("/").every((part) =>
        part !== "" && part !== "." && part !== ".." &&
        /^[\p{Letter}\p{Number}_. ,&-]+$/u.test(part),
      );
  }

  function normalizeExplorerFolder(value) {
    let folder = value.trim().replace(/\\/gu, "/").replace(/\/+$/u, "");
    if (folder === "Content") return "Content";
    if (folder.startsWith("Content/")) folder = folder.slice("Content/".length);
    if (!folder || folder.startsWith("/") || folder.includes("//") ||
        folder.split("/").some((part) =>
          part === "" || part === "." || part === ".." ||
          !/^[\p{Letter}\p{Number}_. ,&-]+$/u.test(part),
        )) {
      throw new Error("Choose a valid destination folder inside Content/.");
    }
    return `Content/${folder}`;
  }

  async function createHomeExplorerDraft(path) {
    const source = await apiRequest(`/api/source?path=${encodeURIComponent(path)}`);
    if (typeof source.content !== "string") {
      throw new TypeError("The Worker did not return Markdown for this file.");
    }
    const draft = await apiRequest("/api/draft", {
      method: "POST",
      body: { path, content: source.content },
    });
    if (draft.path !== path || typeof draft.token !== "string") {
      throw new TypeError("The Worker did not return a valid file draft.");
    }
    return draft.token;
  }

  async function moveHomeExplorerFile(sourcePath, targetPath) {
    if (!apiBase) {
      setHomeExplorerStatus("Moving and renaming files requires the configured Worker.");
      return;
    }
    if (!sessionId) {
      setHomeExplorerStatus("Sign in as the repository owner before moving or renaming files.");
      return;
    }
    if (!isValidExplorerMarkdownPath(sourcePath) || !isValidExplorerMarkdownPath(targetPath)) {
      setHomeExplorerStatus("Choose a valid Markdown destination inside Content/.");
      return;
    }
    if (sourcePath === targetPath) {
      setHomeExplorerStatus("Choose a different file name or destination folder.");
      return;
    }
    try {
      const draftToken = await createHomeExplorerDraft(sourcePath);
      const result = await apiRequest("/api/move", {
        method: "POST",
        token: sessionId,
        body: { draftToken, targetPath, kind: "file" },
      });
      const refreshed = await openHomeFileExplorer(result.path);
      setHomeExplorerStatus(refreshed
        ? `Moved ${sourcePath} to ${result.path}.`
        : `Moved ${sourcePath} to ${result.path}, but could not reload the Content file list.`);
    } catch (error) {
      console.error("Could not move the selected Content file:", error);
      setHomeExplorerStatus(`Could not move ${sourcePath}. ${error.message}`);
    }
  }

  function promptHomeExplorerMove() {
    const item = selectedHomeExplorerItem();
    if (!item || item.kind !== "file") {
      setHomeExplorerStatus("Select a Markdown file before moving it.");
      return;
    }
    const currentFolder = item.path.slice(0, item.path.lastIndexOf("/"));
    const destination = window.prompt("Move file to a folder under Content/:", currentFolder);
    if (destination === null) return;
    try {
      const folder = normalizeExplorerFolder(destination);
      const fileName = item.path.slice(item.path.lastIndexOf("/") + 1);
      void moveHomeExplorerFile(item.path, `${folder}/${fileName}`);
    } catch (error) {
      setHomeExplorerStatus(error.message);
    }
  }

  function promptHomeExplorerRename() {
    const item = selectedHomeExplorerItem();
    if (!item || item.kind !== "file") {
      setHomeExplorerStatus("Select a Markdown file before renaming it.");
      return;
    }
    const currentName = item.path.slice(item.path.lastIndexOf("/") + 1);
    const enteredName = window.prompt("Rename Markdown file:", currentName);
    if (enteredName === null) return;
    const fileName = enteredName.trim().endsWith(".md")
      ? enteredName.trim()
      : `${enteredName.trim()}.md`;
    if (!/^[\p{Letter}\p{Number}_. ,&-]+\.md$/u.test(fileName) ||
        fileName === "." || fileName === "..") {
      setHomeExplorerStatus("Enter a Markdown filename using letters, numbers, spaces, dots, underscores, commas, ampersands, or hyphens.");
      return;
    }
    const folder = item.path.slice(0, item.path.lastIndexOf("/"));
    void moveHomeExplorerFile(item.path, `${folder}/${fileName}`);
  }

  async function trashHomeExplorerFile() {
    const item = selectedHomeExplorerItem();
    if (!item || item.kind !== "file") {
      setHomeExplorerStatus("Select a Markdown file before moving it to Trash.");
      return;
    }
    if (!window.confirm(`Move ${item.path} to Trash? It will be permanently removed from the active branch after 14 days.`)) {
      return;
    }
    if (!apiBase) {
      setHomeExplorerStatus("Moving files to Trash requires the configured Worker.");
      return;
    }
    if (!sessionId) {
      setHomeExplorerStatus("Sign in as the repository owner before moving files to Trash.");
      return;
    }
    try {
      const draftToken = await createHomeExplorerDraft(item.path);
      const result = await apiRequest("/api/trash", {
        method: "POST",
        token: sessionId,
        body: { draftToken },
      });
      const refreshed = await openHomeFileExplorer();
      setHomeExplorerStatus(refreshed
        ? `Moved ${item.path} to Trash. GitHub commit: ${result.commitUrl || "complete"}.`
        : `Moved ${item.path} to Trash, but could not reload the Content file list.`);
    } catch (error) {
      console.error("Could not move the selected Content file to Trash:", error);
      setHomeExplorerStatus(`Could not move ${item.path} to Trash. ${error.message}`);
    }
  }

  function handleHomeExplorerKey(event, count, hasCount) {
    if (event.key !== "g") lastKeys = "";
    if (event.key === "Escape" || event.key === "q") {
      event.preventDefault();
      closeHomeFileExplorer();
      return true;
    }
    if (event.key === ":") {
      event.preventDefault();
      closeHomeFileExplorer();
      enterHomeCommandMode();
      return true;
    }
    if (event.key === "j" || event.key === "ArrowDown") {
      event.preventDefault();
      moveHomeExplorerSelection(count);
      return true;
    }
    if (event.key === "k" || event.key === "ArrowUp") {
      event.preventDefault();
      moveHomeExplorerSelection(-count);
      return true;
    }
    const item = selectedHomeExplorerItem();
    if (event.key === "g") {
      event.preventDefault();
      if (lastKeys.endsWith("g")) {
        const target = hasCount ? count : vimPendingGCount;
        homeExplorerSelection = Math.min(homeExplorerItems.length - 1, target - 1);
        lastKeys = "";
        vimPendingGCount = 1;
        renderHomeExplorer();
      } else {
        lastKeys = "g";
        vimPendingGCount = hasCount ? count : 1;
      }
      return true;
    }
    if (event.key === "G") {
      event.preventDefault();
      homeExplorerSelection = hasCount
        ? Math.min(homeExplorerItems.length - 1, count - 1)
        : homeExplorerItems.length - 1;
      renderHomeExplorer();
      return true;
    }
    if (event.key === "0") {
      event.preventDefault();
      homeExplorerSelection = 0;
      renderHomeExplorer();
      return true;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      void activateHomeExplorerItem(item);
      return true;
    }
    if (event.key === "h" || event.key === "ArrowLeft") {
      event.preventDefault();
      if (item?.kind === "folder" && homeExplorerExpanded.has(item.path)) {
        toggleHomeExplorerFolder(item, false);
      } else if (item?.path !== "Content") {
        const parentPath = item?.path.slice(0, item.path.lastIndexOf("/")) || "Content";
        homeExplorerSelection = Math.max(0, homeExplorerItems.findIndex((entry) => entry.path === parentPath));
        renderHomeExplorer();
      }
      return true;
    }
    if (event.key === "l" || event.key === "ArrowRight") {
      event.preventDefault();
      if (item?.kind === "folder") toggleHomeExplorerFolder(item, true);
      return true;
    }
    if (event.key === "m") {
      event.preventDefault();
      promptHomeExplorerMove();
      return true;
    }
    if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      promptHomeExplorerRename();
      return true;
    }
    if (event.key === "d" || event.key === "D") {
      event.preventDefault();
      void trashHomeExplorerFile();
      return true;
    }
    return false;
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
      window.setTimeout(() => location.assign(root.dataset.libraryPath), 1500);
    } catch (error) {
      console.error("Could not move the current Markdown file to Trash:", error);
      setEditorStatus(`Could not move this note to Trash. ${error.message}`, "error");
    }
  }

  function runPaletteCommand(id) {
    closeCommandPalette();
    if (id === "open-settings") window.location.assign(`${root.dataset.homePath}settings/`);
    else if (id === "print-page") window.print();
    else if (id === "print-settings") openPrintSettingsDialog();
    else if (id === "toggle-editing") toggleNoteEditing();
    else if (id === "line-length") {
      const readable = toggleReadableLineLength();
      const message = `Readable line length ${readable ? "enabled" : "disabled"}.`;
      if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
      else showCommandMessage(message);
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

  printPageButton?.addEventListener("click", () => window.print());
  editorPrintButton?.addEventListener("click", () => window.print());
  sharePageButton?.addEventListener("click", () => void shareCurrentPage());
  window.addEventListener("beforeprint", () => {
    if (!editorOverlay || editorOverlay.hidden || !noteContent || !editorInput) return;
    editorContentHiddenBeforePrint = noteContent.hidden;
    noteContent.hidden = false;
  });
  window.addEventListener("afterprint", () => {
    if (editorContentHiddenBeforePrint === null || !noteContent) return;
    noteContent.hidden = editorContentHiddenBeforePrint;
    editorContentHiddenBeforePrint = null;
  });
  savePrintSettingsButton?.addEventListener("click", savePrintSettings);
  closePrintSettingsButton?.addEventListener("click", closePrintSettingsDialog);
  printSettingsDialog?.addEventListener("click", (event) => {
    if (event.target === printSettingsDialog) closePrintSettingsDialog();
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
    if (studyReflectionEditing) {
      saveStudyReflection(true);
      return;
    }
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
        setAuthState("signed-out", "Sign in as pascowl");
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
        setAuthState("signed-out", "Sign in as pascowl");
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
          if (studyReflectionEditing) studyReflectionEditing.value = content;
          else if (!suppressEditorChanges) scheduleDraftSync();
        },
        onModeChange(label, mode) {
          setVimInputMode(mode);
          if (editorMode) {
            editorMode.textContent = label;
            editorMode.dataset.mode = mode;
            editorMode.setAttribute("aria-label", `${label.replace(/-/gu, "").toLocaleLowerCase()} mode. Tap to toggle.`);
          }
        },
        write: () => studyReflectionEditing ? saveStudyReflection() : persistDraftNow(),
        writeQuit: () => studyReflectionEditing ? saveStudyReflection(true) : saveAndQuit(),
        quit: closeEditor,
        usage: showUsage,
        clearUsage,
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
    const pendingHomeEntry = sessionStorage.getItem(pendingHomeEntryKey);
    if (pendingHomeEntry && githubAuthResult === "connected") {
      window.setTimeout(async () => {
        try {
          const entry = JSON.parse(pendingHomeEntry);
          if (typeof entry.path !== "string" || typeof entry.content !== "string" ||
              typeof entry.text !== "string" || !Number.isSafeInteger(entry.requestedAt) ||
              Date.now() - entry.requestedAt > 10 * 60 * 1000) {
            throw new Error("The pending entry is invalid or expired. Copy its text before trying again.");
          }
          await commitHomeEntry(entry);
        } catch (error) {
          console.error("Could not save the pending quick entry after GitHub sign-in:", error);
          try {
            const entry = JSON.parse(sessionStorage.getItem(pendingHomeEntryKey) || "null");
            if (typeof entry?.text === "string" && commandInput) commandInput.value = entry.text;
          } catch (restoreError) {
            console.error("Could not restore the pending quick entry:", restoreError);
          }
          updateTerminalLineNumbers();
          scheduleTerminalCursorPosition();
          showCommandMessage(`Entry not saved. Your text remains in this tab. ${error.message}`);
        }
      }, 0);
    } else if (pendingHomeEntry && githubAuthResult) {
      try {
        const entry = JSON.parse(pendingHomeEntry);
        if (typeof entry.text === "string" && commandInput) commandInput.value = entry.text;
        updateTerminalLineNumbers();
        scheduleTerminalCursorPosition();
        showCommandMessage("GitHub sign-in did not finish. Your entry text was restored; sign in and use :w to retry.");
      } catch (error) {
        console.error("Could not restore the pending quick entry:", error);
        showCommandMessage("GitHub sign-in did not finish and the pending entry could not be restored.");
      }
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
  editorCloseButton?.addEventListener("click", () => {
    if (studyReflectionEditing) saveStudyReflection(true);
    else closeEditor();
  });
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

  async function shareCurrentPage() {
    const title = noteTitle?.textContent?.trim() || document.title;
    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text: `Read ${title}`,
          url: window.location.href,
        });
        return;
      }
      if (!navigator.clipboard?.writeText) {
        throw new Error("Sharing and clipboard access are not supported in this browser.");
      }
      await navigator.clipboard.writeText(window.location.href);
      showCommandMessage("Page link copied to the clipboard.");
    } catch (error) {
      if (error?.name === "AbortError") return;
      const message = error instanceof Error ? error.message : String(error);
      showCommandMessage(`Could not share this page. ${message}`);
    }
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

  function applyModeCommand() {
    const message = "Appearance follows your device’s system setting. Change dark/light mode in your system preferences.";
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  }

  function applyThemeCommand(value) {
    const normalized = value.trim().toLocaleLowerCase();
    const message = normalized === "terminator" || normalized === "the terminator" || normalized === "skynet"
      ? "The Terminator theme is active."
      : "The Terminator is the only available theme.";
    if (editorOverlay && !editorOverlay.hidden) setEditorStatus(message);
    else showCommandMessage(message);
  }

  function openNewNoteDialog(initialTitle = "") {
    if (!newNoteDialog || !newNoteFolderInput || !newNoteName) {
      showCommandMessage("New Markdown files can be created from the homepage or a library folder.");
      return;
    }
    const currentFolder = sourcePath.startsWith("Content/")
      ? sourcePath.slice("Content/".length).split("/").slice(0, -1).join("/")
      : "";
    newNoteFolderInput.value = currentFolder;
    newNoteName.value = initialTitle;
    newNoteStatus.hidden = true;
    newNoteStatus.textContent = "";
    newNoteReturnFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    newNoteDialog.hidden = false;
    (currentFolder ? newNoteName : newNoteFolderInput).focus();
  }

  function closeNewNoteDialog() {
    if (!newNoteDialog) return;
    newNoteDialog.hidden = true;
    if (newNoteReturnFocus?.isConnected) newNoteReturnFocus.focus({ preventScroll: true });
    else if (editorOverlay && !editorOverlay.hidden) editorInstance?.focus();
    else if (commandInput) commandInput.focus();
    else noteEditButton?.focus();
    newNoteReturnFocus = null;
  }

  async function createMarkdownFile(event) {
    event.preventDefault();
    const folder = normalizeContentFolder(newNoteFolderInput?.value || "");
    const title = newNoteName?.value.trim() || "";
    if (folder === null || !title) {
      newNoteStatus.textContent = folder === null
        ? "Enter a valid folder path under Content/."
        : "Enter a file title.";
      newNoteStatus.hidden = false;
      return;
    }
    const slug = slugify(title);
    if (!slug) {
      newNoteStatus.textContent = "Enter a title containing at least one letter or number.";
      newNoteStatus.hidden = false;
      return;
    }

    const filePath = `Content/${folder ? `${folder}/` : ""}${slug}.md`;
    const submitButton = newNoteForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    newNoteStatus.textContent = "Checking the folder…";
    newNoteStatus.hidden = false;
    try {
      const index = await getSearchIndex();
      if (index.some((item) => item.sourcePath?.toLocaleLowerCase() === filePath.toLocaleLowerCase())) {
        newNoteStatus.textContent = `A note already exists at ${filePath}.`;
        return;
      }
      if (folder && !index.some((item) =>
        typeof item.sourcePath === "string" &&
        item.sourcePath.toLocaleLowerCase().startsWith(`Content/${folder}/`.toLocaleLowerCase()),
      )) {
        newNoteStatus.textContent = `No indexed Markdown files found in Content/${folder}/. Add an _index.md or another note there first.`;
        return;
      }
      const target = new URL(root.dataset.homePath, document.baseURI);
      target.searchParams.set("newNote", title);
      if (folder) target.searchParams.set("folder", folder);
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
        const id = `Content/Dictionary/${slug}.md`;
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

  function makeHomeEntry(buffer) {
    const text = buffer.replace(/\r\n?/gu, "\n").trim();
    if (!text) throw new Error("Write a short entry before using :w or :wq.");
    if (new TextEncoder().encode(text).length > 20_000) {
      throw new Error("Quick entries are limited to 20 KB. Use the full Markdown editor for longer notes.");
    }
    const title = text.split("\n").find((line) => line.trim())?.trim().slice(0, 120) || "Quick entry";
    const now = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const path = `Content/Entries/${date}.md`;
    const content = `---\ntitle: ${JSON.stringify(title)}\ntype: entry\ndate: ${now.toISOString()}\n---\n\n${text}\n`;
    return { path, content, text, requestedAt: Date.now() };
  }

  function getPendingHomeEntry(buffer) {
    const text = buffer.replace(/\r\n?/gu, "\n").trim();
    const previous = JSON.parse(sessionStorage.getItem(pendingHomeEntryKey) || "null");
    const entry = previous?.text === text &&
      Number.isSafeInteger(previous.requestedAt) &&
      typeof previous.path === "string" &&
      /^Content\/Entries\/\d{4}-\d{2}-\d{2}\.md$/u.test(previous.path)
      ? previous
      : makeHomeEntry(buffer);
    sessionStorage.setItem(pendingHomeEntryKey, JSON.stringify(entry));
    return entry;
  }

  async function commitHomeEntry(entry) {
    const result = await apiRequest("/api/entries", {
      method: "POST",
      token: sessionId,
      body: { path: entry.path, content: entry.content },
    });
    sessionStorage.removeItem(pendingHomeEntryKey);
    homeEntryBuffer = "";
    commandInput.value = "";
    root.dataset.homeMode = homeVimMode ? "vim" : "search";
    homeEntryMode = false;
    commandInput.parentElement?.classList.remove("is-entry");
    commandForm?.classList.remove("is-command");
    setHomeQueryStatus("IDLE");
    setVimInputMode("normal");
    hideCommandSuggestions();
    showCommandMessage(`Saved ${result.path} to GitHub. The website will update after Pages deploys.`);
  }

  async function saveHomeEntry(buffer) {
    let entry;
    try {
      entry = getPendingHomeEntry(buffer);
    } catch (error) {
      showCommandMessage(error instanceof Error ? error.message : String(error));
      commandInput.value = buffer;
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
      return;
    }
    if (!apiBase) {
      commandInput.value = buffer;
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
      void openGitHubNewFile(entry.path, entry.content, (message) => showCommandMessage(message));
      return;
    }
    if (!sessionId) {
      showCommandMessage("Connecting to GitHub to save your entry…");
      const started = await beginGitHubLogin();
      if (!started) {
        commandInput.value = buffer;
        updateTerminalLineNumbers();
        scheduleTerminalCursorPosition();
      }
      return;
    }
    try {
      await commitHomeEntry(entry);
    } catch (error) {
      console.error("Could not save the quick entry:", error);
      if (error.status === 401) {
        sessionStorage.removeItem(sessionStorageKey);
        sessionId = "";
        setAuthState("signed-out", "Sign in as pascowl");
        showCommandMessage("GitHub sign-in expired. Reconnecting; your entry is kept in this tab.");
        await beginGitHubLogin();
        return;
      }
      commandInput.value = buffer;
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
      showCommandMessage(`Entry not saved. Your text is still in the terminal. ${error.message}`);
    }
  }

  function enterHomeCommandMode() {
    if (!commandInput) return;
    homeCommandBuffer = homeEntryMode && !commandInput.value.trim()
      ? homeEntryBuffer
      : commandInput.value;
    homeCommandWasEntry = homeEntryMode;
    commandSuggestionRequest += 1;
    hideCommandSuggestions();
    homeCommandMode = true;
    root.dataset.homeMode = "command";
    commandInput.value = ":";
    commandForm?.classList.add("is-command");
    terminalMode.textContent = "COMMAND";
    terminalMode.dataset.mode = "command";
    setHomeQueryStatus("COMMAND");
    commandInput.focus({ preventScroll: true });
    commandInput.setSelectionRange(1, 1);
    resizeTerminalInput();
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
  }

  function leaveHomeCommandMode(restoreBuffer) {
    homeCommandMode = false;
    homeEntryMode = Boolean(restoreBuffer && homeCommandWasEntry && homeVimMode);
    homeCommandWasEntry = false;
    root.dataset.homeMode = homeVimMode ? "vim" : "search";
    commandInput.parentElement?.classList.toggle("is-entry", homeEntryMode);
    commandForm?.classList.remove("is-command");
    commandInput.value = restoreBuffer ? homeCommandBuffer : "";
    homeCommandBuffer = "";
    setVimInputMode("normal");
    commandInput.dispatchEvent(new Event("input", { bubbles: true }));
    setHomeQueryStatus(homeEntryMode ? "QUICK ENTRY" : homeVimMode ? "VIM NORMAL" : "SEARCH");
    commandInput.focus({ preventScroll: true });
    commandInput.setSelectionRange(commandInput.value.length, commandInput.value.length);
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
  }

  function exitHomeVimMode(buffer, retainEntry) {
    if (retainEntry && buffer.trim()) {
      try {
        getPendingHomeEntry(buffer);
      } catch (error) {
        showCommandMessage(error instanceof Error ? error.message : String(error));
        commandInput.value = buffer;
        updateTerminalLineNumbers();
        scheduleTerminalCursorPosition();
        return false;
      }
    }
    closeHomeFileExplorer();
    homeVimMode = false;
    homeEntryMode = false;
    root.dataset.homeMode = "search";
    commandInput.parentElement?.classList.remove("is-entry");
    commandInput.value = "";
    setVimInputMode("normal");
    commandInput.dispatchEvent(new Event("input", { bubbles: true }));
    setHomeQueryStatus("SEARCH");
    showCommandMessage(retainEntry && buffer.trim()
      ? "Vim mode off. Entry draft retained in this browser session; use :v to resume."
      : "Vim mode off.");
    return true;
  }

  function submitHomeCommand() {
    const command = commandInput.value.trim();
    const wasEntry = homeCommandWasEntry;
    const buffer = wasEntry && !homeCommandBuffer.trim()
      ? homeEntryBuffer
      : homeCommandBuffer;
    homeCommandMode = false;
    homeCommandBuffer = "";
    homeCommandWasEntry = false;
    commandForm?.classList.remove("is-command");
    commandInput.value = "";
    setVimInputMode("normal");
    root.dataset.homeMode = homeVimMode ? "vim" : "search";
    setHomeQueryStatus(homeEntryMode ? "QUICK ENTRY" : homeVimMode ? "VIM NORMAL" : "SEARCH");
    if (command === ":vi" || command === ":v") {
      homeVimMode = true;
      let restoredEntry = "";
      try {
        const pending = JSON.parse(sessionStorage.getItem(pendingHomeEntryKey) || "null");
        if (!buffer && typeof pending?.text === "string" &&
            pending.path?.startsWith("Content/Entries/")) {
          restoredEntry = pending.text;
        }
      } catch (error) {
        console.error("Could not restore the pending quick entry:", error);
        showCommandMessage(`Could not restore the saved entry draft. ${error.message}`);
      }
      homeEntryMode = Boolean(restoredEntry);
      homeEntryBuffer = buffer || restoredEntry;
      root.dataset.homeMode = "vim";
      commandInput.parentElement?.classList.toggle("is-entry", homeEntryMode);
      commandInput.value = buffer || restoredEntry;
      commandInput.focus({ preventScroll: true });
      commandInput.setSelectionRange(commandInput.value.length, commandInput.value.length);
      setVimInputMode("normal");
      setHomeQueryStatus("VIM NORMAL");
      hideCommandSuggestions();
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
    } else if (command === ":search") {
      homeVimMode = false;
      homeEntryMode = false;
      root.dataset.homeMode = "search";
      commandInput.parentElement?.classList.remove("is-entry");
      commandInput.value = buffer;
      commandInput.focus({ preventScroll: true });
      commandInput.setSelectionRange(buffer.length, buffer.length);
      setVimInputMode("insert");
      setHomeQueryStatus("SEARCH");
      commandInput.dispatchEvent(new Event("input", { bubbles: true }));
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
    } else if (command === ":w" || command === ":write" || command === ":wq" || command === ":x") {
      commandInput.value = buffer;
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
      void saveHomeEntry(buffer);
    } else if (command === ":q" || command === ":exit") {
      exitHomeVimMode(buffer, wasEntry);
    } else if (/^:exp?$/iu.test(command)) {
      commandInput.value = buffer;
      updateTerminalLineNumbers();
      scheduleTerminalCursorPosition();
      void openHomeFileExplorer();
    } else {
      runCommand(command);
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
    if (command === ":print settings" || command === ":p settings") {
      openPrintSettingsDialog();
      return;
    }
    if (command === ":print" || command === ":p") {
      window.print();
      return;
    }
    if (command === ":help" || command === "help") {
      showCommandMessage("Home terminal: i to insert, Esc for normal, h/j/k/l, w/b/e, x, dd/dw/cw/D/C, v for Visual, Ctrl+V for Visual Block; gg/G jump to the first/last line, and counts work with motions/operators and paste (5p pastes five times). :w saves quick entries to Content/Entries/YYYY-MM-DD.md; :Ex and :Exp both open the Content file explorer. In the explorer use j/k, h/l, Enter, m to move, r to rename, d to move to Trash, Alt+M to move, and q to close. Shift+Z then Shift+Q exits Vim mode; Shift+Enter adds a line. Commands: :v or :vi enables Vim, :q or :exit returns to Search. Vimium: j/k scroll, gg/G jump, f/F show link hints, H/L go back/forward. Ctrl+O opens Search. Print: :print or :p; printer options: :print settings. Other commands: :library, :new/:n, :mode (system appearance info), :colorscheme; Alt+M opens the explorer or moves its selected file.");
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
      showCommandMessage("The Terminator is the only available theme. Appearance follows your system setting.");
      return;
    }
    if (command === ":commands" || command === ":palette") {
      if (commandPalette && commandPaletteInput) openCommandPalette();
      else showCommandMessage("Use :library, :new/:n, :vi, :mode, or :colorscheme.");
      return;
    }
    if (command === ":readable") {
      const readable = toggleReadableLineLength();
      showCommandMessage(`Readable line length ${readable ? "enabled" : "disabled"}.`);
      return;
    }
    if (command === ":library") {
      window.location.assign(new URL(root.dataset.libraryPath, document.baseURI));
      return;
    }
    const viCommand = query.match(/^:(?:v|vi)(?:\s+(.+))?$/iu);
    if (viCommand) {
      if (document.body.classList.contains("home-page") && !viCommand[1]) {
        homeVimMode = true;
        homeEntryMode = false;
        root.dataset.homeMode = "vim";
        commandInput?.parentElement?.classList.remove("is-entry");
        commandInput?.focus({ preventScroll: true });
        setVimInputMode("normal");
        setHomeQueryStatus("VIM NORMAL");
        hideCommandSuggestions();
        updateTerminalLineNumbers();
        scheduleTerminalCursorPosition();
      } else if (document.body.classList.contains("home-page") || !sourcePath) {
        openNewNoteDialog(viCommand[1] || "");
      } else {
        openEditor();
      }
      return;
    }

    if (command === ":w" || command === ":write") {
      if (document.body.classList.contains("home-page") && homeVimMode) {
        void saveHomeEntry(homeEntryBuffer || commandInput?.value || "");
      } else if (!editorOverlay || editorOverlay.hidden) {
        if (sourcePath.startsWith("Content/") && sourcePath.endsWith(".md")) {
          void openGitHubWebEditor();
        } else {
          showCommandMessage("No note or quick entry is open. Use :vi, then i, before saving.");
        }
      } else {
        persistDraftNow();
      }
      return;
    }
    if (command === ":wq" || command === ":x") {
      saveAndQuit();
      return;
    }
    if (command === ":q") {
      if (!editorOverlay || editorOverlay.hidden) {
        showCommandMessage("No note editor is open.");
      } else {
        closeEditor();
      }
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
    homeEntryMode = false;
    commandInput.parentElement?.classList.remove("is-entry");
    commandForm.classList.remove("is-command");
    setVimInputMode("normal");
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
    commandSuggestionRequest += 1;
    runCommand(value);
  });
  newNoteForm?.addEventListener("submit", (event) => {
    void createMarkdownFile(event);
  });
  newNoteDialog?.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !newNoteForm) return;
    const focusable = [...newNoteForm.querySelectorAll(
      'select:not([disabled]), input:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    )].filter((element) => !element.hidden);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!newNoteDialog.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  newNoteCancel?.addEventListener("click", closeNewNoteDialog);
  studyStartForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const session = startStudySession(studyTopicInput.value, studyCourseSelect.value);
      studyStartForm.reset();
      setStudyStatus(`Session started: ${session.topic}. End it when you take a break.`);
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studyActiveSessionList?.addEventListener("click", (event) => {
    const target = event.target;
    const endButton = target instanceof Element ? target.closest("[data-study-stop-session]") : null;
    if (!endButton) return;
    try {
      const session = stopStudySession(endButton.dataset.studyStopSession);
      setStudyStatus(`Session ended: ${session.topic}. Add a reflection below if useful.`);
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studySessionList?.addEventListener("click", (event) => {
    const target = event.target;
    const fullscreenButton = target instanceof Element
      ? target.closest("[data-study-fullscreen-reflection]")
      : null;
    if (fullscreenButton) {
      openStudyReflectionEditor(fullscreenButton.dataset.studyFullscreenReflection, fullscreenButton);
      return;
    }
    const resumeButton = target instanceof Element ? target.closest("[data-study-resume]") : null;
    if (resumeButton) {
      try {
        const session = resumeStudySession(resumeButton.dataset.studyResume);
        setStudyStatus(`Resumed study session: ${session.topic}.`);
      } catch (error) {
        setStudyStatus(error.message, true);
      }
      return;
    }
    const deleteButton = target instanceof Element ? target.closest("[data-study-delete]") : null;
    if (!deleteButton) return;
    const sessionId = deleteButton.dataset.studyDelete;
    try {
      const store = readStudyStore();
      const session = store.sessions.find((item) => item.id === sessionId);
      if (!session || !window.confirm(`Move "${session.topic}" to Trash? It will be kept for 14 days.`)) return;
      moveStudySessionsToTrash([sessionId]);
      setStudyStatus("Study session moved to Trash. It will be kept for 14 days.");
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studySessionList?.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.matches("[data-study-select-session]")) return;
    const sessionId = target.dataset.studySelectSession;
    if (target.checked) selectedStudySessionIds.add(sessionId);
    else selectedStudySessionIds.delete(sessionId);
    target.closest(".study-session-item")?.classList.toggle("is-selected", target.checked);
    updateStudyBulkSelection();
  });
  studyBulkDeleteButton?.addEventListener("click", () => {
    const sessionIds = [...selectedStudySessionIds];
    if (!sessionIds.length) return;
    const reflectionLabel = sessionIds.length === 1 ? "reflection" : "reflections";
    if (!window.confirm(`Move ${sessionIds.length} selected ${reflectionLabel} to Trash? They will be kept for 14 days.`)) {
      return;
    }
    try {
      const count = moveStudySessionsToTrash(sessionIds);
      setStudyStatus(`Moved ${count} selected ${count === 1 ? "reflection" : "reflections"} to Trash. They will be kept for 14 days.`);
    } catch (error) {
      setStudyStatus(error.message, true);
    }
  });
  studyTrashList?.addEventListener("click", (event) => {
    const target = event.target;
    const restoreButton = target instanceof Element ? target.closest("[data-study-trash-restore]") : null;
    if (!restoreButton) return;
    try {
      const session = restoreStudySessionFromTrash(restoreButton.dataset.studyTrashRestore);
      setStudyStatus(`Restored "${session.topic}" from Trash.`);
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
  showHomeReflectionSavedStatus();
  void initializeGitHubContributions();
  if (libraryOracle) void showLibraryQuestion();
  if (homeIndexStatus) {
    void getSearchIndex().catch((error) =>
      console.error("Could not initialize the homepage search index status:", error));
  }
  if (studyDashboard && new URLSearchParams(location.search).get("start") === "1") {
    studyTopicInput?.focus();
  }
  if (studyDashboard) {
    window.setInterval(() => {
      studyActiveSessionList?.querySelectorAll("[data-study-started]").forEach((duration) => {
        const startedAt = Date.parse(duration.dataset.studyStarted);
        if (!Number.isFinite(startedAt)) return;
        const elapsed = formatStudyTimer(Date.now() - startedAt);
        duration.textContent = elapsed;
        duration.setAttribute("aria-label", `Active session timer: ${elapsed}`);
      });
    }, 1000);
    const refreshAtNextDay = () => {
      const nextDay = new Date();
      nextDay.setHours(24, 0, 0, 100);
      window.setTimeout(() => {
        renderStudyDashboard();
        refreshAtNextDay();
      }, Math.max(1000, nextDay.getTime() - Date.now()));
    };
    refreshAtNextDay();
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
      (studyImportDialog && !studyImportDialog.hidden) ||
      (printSettingsDialog && !printSettingsDialog.hidden);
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
    resizeTerminalInput();
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
    if (homeVimMode && homeEntryMode && !homeCommandMode) {
      homeEntryBuffer = commandInput.value;
    }
    if (homeCommandMode) {
      if (terminalMode) terminalMode.textContent = "COMMAND";
      return;
    }
    if (homeEntryMode) {
      setHomeQueryStatus("QUICK ENTRY");
      hideCommandSuggestions();
      return;
    }
    if (homeVimMode) {
      setHomeQueryStatus("VIM NORMAL");
      hideCommandSuggestions();
      return;
    }
    const query = commandInput.value.trim();
    const request = ++commandSuggestionRequest;
    const commandMode = query.startsWith(":");
    commandForm?.classList.toggle("is-command", commandMode);
    if (!query || commandMode) {
      setHomeQueryStatus(commandMode ? "COMMAND" : homeVimMode ? "VIM NORMAL" : "SEARCH");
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
  commandInput?.addEventListener("scroll", () => {
    updateTerminalLineNumbers();
    if (vimInputMode === "visual-block") renderVisualBlockSelection(commandInput);
    scheduleTerminalCursorPosition();
  }, { passive: true });
  commandInput?.addEventListener("click", scheduleTerminalCursorPosition);
  commandInput?.addEventListener("keyup", scheduleTerminalCursorPosition);
  commandInput?.addEventListener("blur", finishHomeTerminalInsert);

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
    if (homeExplorerVisible) {
      if (event.key === "Enter") return;
      if (handleHomeExplorerKey(event, 1, false)) {
        commandInput?.focus({ preventScroll: true });
        return;
      }
    }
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

  function getHomeTerminalSnapshot() {
    if (!commandInput) return null;
    return {
      value: commandInput.value,
      start: commandInput.selectionStart ?? commandInput.value.length,
      end: commandInput.selectionEnd ?? commandInput.value.length,
      direction: commandInput.selectionDirection || "none",
    };
  }

  function pushHomeTerminalUndo(snapshot) {
    if (!snapshot) return;
    homeTerminalUndoStack.push(snapshot);
    if (homeTerminalUndoStack.length > 100) homeTerminalUndoStack.shift();
    homeTerminalRedoStack = [];
  }

  function finishHomeTerminalInsert() {
    if (!homeTerminalInsertSnapshot) return;
    if (vimBlockInsertState && commandInput) {
      const { initialValue, insertionStarts, primaryStart } = vimBlockInsertState;
      const value = commandInput.value;
      const caret = commandInput.selectionStart ?? value.length;
      if (caret >= primaryStart) {
        const insertedText = value.slice(primaryStart, caret);
        let updated = initialValue;
        for (const start of [...insertionStarts].reverse()) {
          updated = `${updated.slice(0, start)}${insertedText}${updated.slice(start)}`;
        }
        commandInput.value = updated;
        commandInput.dispatchEvent(new Event("input", { bubbles: true }));
        const nextCaret = primaryStart + insertedText.length;
        commandInput.setSelectionRange(nextCaret, nextCaret);
      }
      vimBlockInsertState = null;
    }
    if (homeTerminalInsertSnapshot.value !== commandInput?.value) {
      pushHomeTerminalUndo(homeTerminalInsertSnapshot);
    }
    homeTerminalInsertSnapshot = null;
  }

  function restoreHomeTerminalSnapshot(snapshot) {
    if (!commandInput || !snapshot) return false;
    commandInput.value = snapshot.value;
    commandInput.dispatchEvent(new Event("input", { bubbles: true }));
    commandInput.setSelectionRange(snapshot.start, snapshot.end, snapshot.direction);
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
    return true;
  }

  function undoHomeTerminalText(redo = false) {
    const source = redo ? homeTerminalRedoStack : homeTerminalUndoStack;
    const destination = redo ? homeTerminalUndoStack : homeTerminalRedoStack;
    finishHomeTerminalInsert();
    const snapshot = source.pop();
    if (!snapshot) {
      showCommandMessage(redo ? "Nothing to redo." : "Nothing to undo.");
      return;
    }
    const current = getHomeTerminalSnapshot();
    if (current) destination.push(current);
    restoreHomeTerminalSnapshot(snapshot);
    setVimInputMode("normal");
  }

  function setVimInputMode(mode, linewise = false) {
    const activeField = document.activeElement;
    const isTextField = activeField instanceof HTMLTextAreaElement ||
      activeField instanceof HTMLInputElement && activeField.type === "text";
    vimVisualLinewise = mode === "visual" && linewise;
    if (activeField === commandInput) {
      if (mode === "insert" && homeVimMode && homeEntryMode && !homeTerminalInsertSnapshot) {
        homeTerminalInsertSnapshot = getHomeTerminalSnapshot();
      } else if (mode !== "insert" && vimInputMode === "insert") {
        finishHomeTerminalInsert();
      }
    }
    if (isTextField && (mode === "visual" || mode === "visual-block")) {
      vimSelectionAnchor = activeField.selectionStart ?? activeField.value.length;
      vimVisualHead = vimSelectionAnchor;
      if (mode === "visual-block" && activeField === commandInput) {
        const line = currentLineRange(activeField.value, vimSelectionAnchor);
        vimBlockAnchor = {
          lineStart: line.start,
          column: vimSelectionAnchor - line.start,
        };
      }
      if (mode === "visual-block") {
        activeField.setSelectionRange(vimVisualHead, vimVisualHead);
      } else if (vimVisualLinewise && activeField === commandInput) {
        const line = currentLineRange(activeField.value, vimVisualHead);
        activeField.setSelectionRange(line.start, line.after);
      } else {
        const currentCharacterLength = activeField.value.codePointAt(vimVisualHead) > 0xffff ? 2 : 1;
        activeField.setSelectionRange(
          vimVisualHead,
          Math.min(activeField.value.length, vimVisualHead + currentCharacterLength),
        );
      }
    } else if (isTextField && mode !== "visual" && mode !== "visual-block") {
      if (activeField === commandInput && homeVimMode && homeEntryMode &&
          mode === "normal" && vimInputMode === "insert") {
        const value = activeField.value;
        const position = activeField.selectionStart ?? value.length;
        const lineStart = value.lastIndexOf("\n", Math.max(0, position - 1)) + 1;
        if (position > lineStart) {
          const cursor = previousTextPosition(value, position);
          activeField.setSelectionRange(cursor, cursor);
        }
      } else if (activeField.selectionStart !== activeField.selectionEnd) {
        const caret = vimInputMode === "visual" && vimVisualHead !== null
          ? vimVisualHead
          : activeField.selectionDirection === "backward"
            ? activeField.selectionStart
            : activeField.selectionEnd;
        activeField.setSelectionRange(caret, caret);
      }
      vimSelectionAnchor = null;
      vimVisualHead = null;
      vimBlockAnchor = null;
    }
    vimInputMode = mode;
    root.dataset.vimMode = mode;
    if (activeField === commandInput && mode === "visual-block") {
      renderVisualBlockSelection(activeField);
    } else {
      clearVisualBlockSelection();
    }
    if (mode === "normal") {
      vimPendingOperator = "";
      vimPendingOperatorCount = 1;
      vimCountBuffer = "";
      vimPendingGCount = 1;
    }
    if (terminalMode) {
      terminalMode.textContent = homeCommandMode
        ? "COMMAND"
        : !homeVimMode
          ? "SEARCH"
          : mode === "insert" && homeEntryMode
            ? "ENTRY · INSERT"
            : mode.toLocaleUpperCase();
      terminalMode.dataset.mode = homeCommandMode ? "command" : homeVimMode ? mode : "search";
    }
    resizeTerminalInput();
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
  }
  setVimInputMode(vimInputMode);

  function updateTerminalLineNumbers() {
    if (!terminalLineNumbers || !commandInput) return;
    if (!homeVimMode || homeCommandMode) {
      terminalLineNumbers.replaceChildren();
      commandInput.parentElement?.classList.toggle("has-terminal-text", Boolean(commandInput.value));
      return;
    }
    const lines = commandInput.value.split("\n");
    const position = commandInput.selectionStart ?? commandInput.value.length;
    const activeLine = commandInput.value.slice(0, position).split("\n").length - 1;
    const numbers = document.createDocumentFragment();
    lines.forEach((_, index) => {
      const number = document.createElement("span");
      number.textContent = index === activeLine ? "0" : String(Math.abs(index - activeLine));
      if (index === activeLine) number.dataset.current = "true";
      numbers.append(number);
    });
    terminalLineNumbers.replaceChildren(numbers);
    terminalLineNumbers.style.setProperty("--terminal-scroll-offset", `${-commandInput.scrollTop}px`);
    commandInput.parentElement?.classList.toggle("has-terminal-text", Boolean(commandInput.value));
  }

  function resizeTerminalInput() {
    if (!commandInput) return;
    const vimEditorActive = homeVimMode;
    commandForm?.classList.toggle("is-vim-active", vimEditorActive);
    if (vimEditorActive) {
      commandInput.style.height = "100%";
      commandInput.style.minHeight = "0";
      commandInput.style.maxHeight = "100%";
      const style = window.getComputedStyle(commandInput);
      const lineHeight = Number.parseFloat(style.lineHeight) ||
        (Number.parseFloat(style.fontSize) || 16) * 1.55;
      const verticalPadding = Math.max(0, (commandInput.clientHeight - lineHeight) / 2);
      commandInput.style.paddingTop = `${verticalPadding}px`;
      commandInput.style.paddingBottom = `${verticalPadding}px`;
      if (terminalLineNumbers) {
        const borderTopWidth = Number.parseFloat(style.borderTopWidth) || 0;
        terminalLineNumbers.style.top = `${verticalPadding + borderTopWidth}px`;
        terminalLineNumbers.style.lineHeight = `${lineHeight}px`;
      }
      return;
    }

    commandInput.style.removeProperty("min-height");
    commandInput.style.removeProperty("max-height");
    commandInput.style.removeProperty("padding-top");
    commandInput.style.removeProperty("padding-bottom");
    terminalLineNumbers?.style.removeProperty("top");
    terminalLineNumbers?.style.removeProperty("line-height");
    commandInput.style.height = "auto";
    const fallbackHeight = Math.min(window.innerHeight * 0.6, 192);
    commandInput.style.height = `${Math.max(56, Math.min(commandInput.scrollHeight, fallbackHeight))}px`;
  }

  window.addEventListener("resize", () => {
    resizeTerminalInput();
    scheduleTerminalCursorPosition();
  }, { passive: true });

  function previousTextPosition(value, position) {
    if (position <= 0) return 0;
    const previous = value.charCodeAt(position - 1);
    return previous >= 0xdc00 && previous <= 0xdfff &&
      position > 1 && value.charCodeAt(position - 2) >= 0xd800 && value.charCodeAt(position - 2) <= 0xdbff
      ? position - 2
      : position - 1;
  }

  function nextTextPosition(value, position) {
    return Math.min(value.length, position + textFieldCharacterLength(value, position));
  }

  function setTerminalCursorGlyph(cursor, value, position, style) {
    const characterLength = textFieldCharacterLength(value, position);
    const character = characterLength ? value.slice(position, position + characterLength) : "";
    cursor.textContent = character && !/[\r\n\t]/u.test(character) ? character : "\u00a0";
    cursor.style.font = style.font;
    cursor.style.letterSpacing = style.letterSpacing;
    cursor.style.wordSpacing = style.wordSpacing;
    cursor.style.textTransform = style.textTransform;
    cursor.style.textRendering = style.textRendering;
    cursor.style.lineHeight = style.lineHeight;
  }

  function createTerminalInputMirror(field, style) {
    const mirror = document.createElement("div");
    mirror.className = "terminal-cursor-mirror";
    const mirrorStyle = mirror.style;
    mirrorStyle.left = "0";
    mirrorStyle.top = "0";
    const horizontalBorders = (Number.parseFloat(style.borderLeftWidth) || 0) +
      (Number.parseFloat(style.borderRightWidth) || 0);
    mirrorStyle.width = `${field.clientWidth + horizontalBorders}px`;
    mirrorStyle.boxSizing = style.boxSizing;
    mirrorStyle.padding = style.padding;
    mirrorStyle.border = style.border;
    mirrorStyle.font = style.font;
    mirrorStyle.lineHeight = style.lineHeight;
    mirrorStyle.letterSpacing = style.letterSpacing;
    mirrorStyle.wordSpacing = style.wordSpacing;
    mirrorStyle.textAlign = style.textAlign;
    mirrorStyle.textIndent = style.textIndent;
    mirrorStyle.textTransform = style.textTransform;
    mirrorStyle.textRendering = style.textRendering;
    mirrorStyle.fontKerning = style.fontKerning;
    mirrorStyle.fontVariantLigatures = style.fontVariantLigatures;
    mirrorStyle.fontFeatureSettings = style.fontFeatureSettings;
    mirrorStyle.fontVariationSettings = style.fontVariationSettings;
    mirrorStyle.direction = style.direction;
    mirrorStyle.unicodeBidi = style.unicodeBidi;
    mirrorStyle.whiteSpace = "pre-wrap";
    mirrorStyle.overflowWrap = "anywhere";
    mirrorStyle.tabSize = style.tabSize;
    return mirror;
  }

  function scheduleTerminalCursorPosition() {
    if (!commandInput) return;
    if (terminalCursorFrame) window.cancelAnimationFrame(terminalCursorFrame);
    terminalCursorFrame = window.requestAnimationFrame(() => {
      terminalCursorFrame = 0;
      const wrapper = commandInput.parentElement;
      const cursor = wrapper?.querySelector(".block-cursor");
      if (!wrapper || !cursor) return;

      const style = window.getComputedStyle(commandInput);
      const mirror = createTerminalInputMirror(commandInput, style);
      const position = (vimInputMode === "visual" || vimInputMode === "visual-block") &&
        vimVisualHead !== null
        ? vimVisualHead
        : commandInput.selectionStart ?? commandInput.value.length;
      setTerminalCursorGlyph(cursor, commandInput.value, position, style);
      mirror.textContent = commandInput.value.slice(0, position);
      const marker = document.createElement("span");
      const characterLength = textFieldCharacterLength(commandInput.value, position);
      const character = characterLength
        ? commandInput.value.slice(position, position + characterLength)
        : "";
      marker.textContent = character && !/[\r\n\t]/u.test(character) ? character : "\u200b";
      mirror.append(marker);
      wrapper.append(mirror);
      const markerRect = marker.getBoundingClientRect();
      const wrapperRect = wrapper.getBoundingClientRect();
      const lineHeight = Number.parseFloat(style.lineHeight) ||
        (Number.parseFloat(style.fontSize) || 16) * 1.45;
      const textTop = markerRect.top - wrapperRect.top;
      const topInset = (Number.parseFloat(style.borderTopWidth) || 0) +
        (Number.parseFloat(style.paddingTop) || 0);
      const bottomInset = Number.parseFloat(style.paddingBottom) || 0;
      let nextScrollTop = commandInput.scrollTop;
      if (homeVimMode) {
        nextScrollTop = textTop + lineHeight / 2 - commandInput.clientHeight / 2;
      } else {
        const visibleTop = textTop - commandInput.scrollTop;
        if (visibleTop < topInset) {
          nextScrollTop = textTop - topInset;
        } else if (visibleTop + lineHeight > commandInput.clientHeight - bottomInset) {
          nextScrollTop = textTop + lineHeight -
            (commandInput.clientHeight - bottomInset);
        }
      }
      const maxScrollTop = Math.max(0, commandInput.scrollHeight - commandInput.clientHeight);
      nextScrollTop = Math.max(0, Math.min(maxScrollTop, nextScrollTop));
      const scrollChanged = Math.abs(nextScrollTop - commandInput.scrollTop) > 0.5;
      if (scrollChanged) commandInput.scrollTop = nextScrollTop;
      mirror.remove();
      if (scrollChanged) {
        updateTerminalLineNumbers();
        if (vimInputMode === "visual-block") renderVisualBlockSelection(commandInput);
      }
      cursor.style.left = `${markerRect.left - wrapperRect.left - commandInput.scrollLeft}px`;
      cursor.style.top = `${markerRect.top - wrapperRect.top - commandInput.scrollTop}px`;
      cursor.style.height = `${lineHeight}px`;
    });
  }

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

  function setHomeEntryMode(enabled) {
    homeEntryMode = enabled;
    if (enabled && commandInput) homeEntryBuffer = commandInput.value;
    commandInput?.parentElement?.classList.toggle("is-entry", enabled);
    if (terminalMode && vimInputMode === "insert") {
      terminalMode.textContent = enabled ? "ENTRY · INSERT" : "INSERT";
    }
    if (enabled) {
      commandForm?.classList.remove("is-command");
      hideCommandSuggestions();
      setHomeQueryStatus("QUICK ENTRY");
    } else {
      setHomeQueryStatus(homeVimMode ? "VIM NORMAL" : "SEARCH");
    }
  }

  function getTextFieldTarget(value, position, key) {
    const lineStart = value.lastIndexOf("\n", Math.max(0, position - 1)) + 1;
    const newline = value.indexOf("\n", position);
    const lineEnd = newline < 0 ? value.length : newline;
    if (key === "h" || key === "ArrowLeft") {
      return position > lineStart ? previousTextPosition(value, position) : position;
    }
    if (key === "l" || key === "ArrowRight") {
      const next = nextTextPosition(value, position);
      return next < lineEnd ? next : position;
    }
    if (key === "0" || key === "Home") {
      return lineStart;
    }
    if (key === "$" || key === "End") {
      return lineEnd > lineStart ? previousTextPosition(value, lineEnd) : lineStart;
    }
    if (key === "^") {
      const firstText = value.slice(lineStart, lineEnd).search(/\S/u);
      return firstText < 0 ? lineStart : lineStart + firstText;
    }
    if (key === "w") {
      let next = position;
      if (next < value.length && !/\s/u.test(value[next])) {
        while (next < value.length && !/\s/u.test(value[next])) next += 1;
      }
      while (next < value.length && /\s/u.test(value[next])) next += 1;
      return next;
    }
    if (key === "b") {
      let next = Math.max(0, position - 1);
      while (next > 0 && /\s/u.test(value[next])) next -= 1;
      while (next > 0 && !/\s/u.test(value[next - 1])) next -= 1;
      return next;
    }
    if (key === "e") {
      let next = position;
      if (next >= value.length) return value.length;
      if (/\s/u.test(value[next])) {
        while (next < value.length && /\s/u.test(value[next])) next += 1;
      }
      if (next >= value.length) return value.length;
      const lineEnd = value.indexOf("\n", next);
      const end = lineEnd < 0 ? value.length : lineEnd;
      while (next + 1 < end && !/\s/u.test(value[next + 1])) next += 1;
      return next;
    }
    if (["j", "k", "ArrowDown", "ArrowUp"].includes(key)) {
      const moveDown = key === "j" || key === "ArrowDown";
      const lineStart = value.lastIndexOf("\n", Math.max(0, position - 1)) + 1;
      const currentColumn = position - lineStart;
      const previousLineEnd = lineStart - 1;
      const currentLineEnd = value.indexOf("\n", position);
      const end = currentLineEnd < 0 ? value.length : currentLineEnd;
      const targetLineStart = moveDown
        ? end < value.length ? end + 1 : end
        : previousLineEnd >= 0 ? value.lastIndexOf("\n", Math.max(0, previousLineEnd - 1)) + 1 : lineStart;
      const targetLineEndIndex = value.indexOf("\n", targetLineStart);
      const targetLineEnd = targetLineEndIndex < 0 ? value.length : targetLineEndIndex;
      const targetLineLast = targetLineEnd > targetLineStart
        ? previousTextPosition(value, targetLineEnd)
        : targetLineStart;
      return Math.min(targetLineStart + currentColumn, targetLineLast);
    }
    return null;
  }

  function takeVimCount() {
    const explicit = vimCountBuffer !== "";
    const count = explicit ? Number(vimCountBuffer) : 1;
    vimCountBuffer = "";
    return { count, explicit };
  }

  function addVimCountDigit(digit) {
    const next = Number(`${vimCountBuffer}${digit}`);
    if (!Number.isSafeInteger(next) || next > maxVimCount) {
      vimCountBuffer = "";
      showCommandMessage(`Vim counts are limited to ${maxVimCount}.`);
      return;
    }
    vimCountBuffer += digit;
  }

  function moveHomeTerminalToLine(lineNumber) {
    if (!commandInput) return;
    const value = commandInput.value;
    let lineStart = 0;
    for (let line = 1; line < lineNumber; line += 1) {
      const newline = value.indexOf("\n", lineStart);
      if (newline < 0) break;
      lineStart = newline + 1;
    }
    const line = currentLineRange(value, lineStart);
    const firstNonWhitespace = value.slice(line.start, line.end).search(/\S/u);
    const position = firstNonWhitespace < 0 ? line.start : line.start + firstNonWhitespace;
    commandInput.setSelectionRange(position, position);
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
  }

  function clearVisualBlockSelection() {
    commandInput?.parentElement?.querySelector(".terminal-block-selection")?.remove();
  }

  function renderVisualBlockSelection(field) {
    if (field !== commandInput || !vimBlockAnchor || vimVisualHead === null || !commandForm) return;
    const wrapper = field.parentElement;
    if (!wrapper) return;
    let overlay = wrapper.querySelector(".terminal-block-selection");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "terminal-block-selection";
      overlay.setAttribute("aria-hidden", "true");
      wrapper.prepend(overlay);
    }

    const value = field.value;
    const anchorLine = currentLineRange(value, vimBlockAnchor.lineStart);
    const headLine = currentLineRange(value, vimVisualHead);
    const firstLineStart = Math.min(anchorLine.start, headLine.start);
    const lastLineStart = Math.max(anchorLine.start, headLine.start);
    const headColumn = vimVisualHead - headLine.start;
    const firstColumn = Math.min(vimBlockAnchor.column, headColumn);
    const lastColumn = Math.max(vimBlockAnchor.column, headColumn);
    const style = window.getComputedStyle(field);
    const mirror = createTerminalInputMirror(field, style);
    const markers = [];
    let currentPosition = 0;
    for (let lineStart = firstLineStart; lineStart <= lastLineStart;) {
      const line = currentLineRange(value, lineStart);
      const lineLength = line.end - line.start;
      const marker = document.createElement("span");
      if (lineLength <= firstColumn) {
        mirror.append(document.createTextNode(value.slice(currentPosition, line.end)));
        mirror.append(document.createTextNode("\u00a0".repeat(firstColumn - lineLength)));
        marker.textContent = "\u00a0".repeat(lastColumn - firstColumn + 1);
        mirror.append(marker);
      } else {
        const start = line.start + firstColumn;
        const end = Math.min(line.end, line.start + lastColumn + 1);
        mirror.append(document.createTextNode(value.slice(currentPosition, start)));
        marker.textContent = value.slice(start, end) +
          "\u00a0".repeat(Math.max(0, line.start + lastColumn + 1 - end));
        mirror.append(marker);
        mirror.append(document.createTextNode(value.slice(end, line.end)));
      }
      markers.push(marker);
      mirror.append(document.createTextNode(value.slice(line.end, line.after)));
      currentPosition = line.after;
      if (line.after <= lineStart || line.after > lastLineStart) break;
      lineStart = line.after;
    }
    mirror.append(document.createTextNode(value.slice(currentPosition)));
    wrapper.append(mirror);

    const wrapperRect = wrapper.getBoundingClientRect();
    overlay.replaceChildren();
    for (const marker of markers) {
      for (const rect of marker.getClientRects()) {
        const row = document.createElement("span");
        row.className = "terminal-block-selection-row";
        row.style.left = `${rect.left - wrapperRect.left - field.scrollLeft}px`;
        row.style.top = `${rect.top - wrapperRect.top - field.scrollTop}px`;
        row.style.width = `${rect.width}px`;
        row.style.height = `${rect.height}px`;
        overlay.append(row);
      }
    }
    mirror.remove();
  }

  function moveTextFieldCaret(field, key, visual = false, count = 1) {
    const value = field.value;
    const start = field.selectionStart ?? value.length;
    const end = field.selectionEnd ?? start;
    const position = visual && vimVisualHead !== null
      ? vimVisualHead
      : field.selectionDirection === "backward" ? start : end;
    if (visual && key === "e" && position < value.length &&
        !/\s/u.test(value[position]) &&
        (position + textFieldCharacterLength(value, position) >= value.length ||
          /\s/u.test(value[position + textFieldCharacterLength(value, position)]))) {
      return false;
    }
    let nextPosition = position;
    for (let step = 0; step < count; step += 1) {
      const target = getTextFieldTarget(value, nextPosition, key);
      if (target === null) return false;
      if (target === nextPosition) break;
      nextPosition = target;
    }

    if (visual) {
      if (vimSelectionAnchor === null) vimSelectionAnchor = start;
      vimVisualHead = nextPosition;
      if (field === commandInput && vimInputMode === "visual-block") {
        field.setSelectionRange(nextPosition, nextPosition);
        renderVisualBlockSelection(field);
      } else if (field === commandInput && vimVisualLinewise) {
        const anchorLine = currentLineRange(value, vimSelectionAnchor);
        const headLine = currentLineRange(value, nextPosition);
        const firstLine = anchorLine.start <= headLine.start ? anchorLine : headLine;
        const lastLine = anchorLine.start <= headLine.start ? headLine : anchorLine;
        field.setSelectionRange(
          firstLine.start,
          lastLine.after,
          anchorLine.start <= headLine.start ? "forward" : "backward",
        );
      } else {
        const characterLength = nextPosition < value.length && value.codePointAt(nextPosition) > 0xffff ? 2 : 1;
        const selectionStart = Math.min(vimSelectionAnchor, nextPosition);
        const selectionEnd = Math.min(value.length, Math.max(vimSelectionAnchor, nextPosition + characterLength));
        field.setSelectionRange(selectionStart, selectionEnd,
          vimSelectionAnchor <= nextPosition ? "forward" : "backward");
      }
    } else {
      field.setSelectionRange(nextPosition, nextPosition);
    }
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
    return true;
  }

  function currentLineRange(value, position) {
    const start = value.lastIndexOf("\n", Math.max(0, position - 1)) + 1;
    const newline = value.indexOf("\n", position);
    return { start, end: newline < 0 ? value.length : newline, after: newline < 0 ? value.length : newline + 1 };
  }

  function textFieldCharacterLength(value, position) {
    if (position >= value.length) return 0;
    return value.codePointAt(position) > 0xffff ? 2 : 1;
  }

  function isCaseToggleKey(event) {
    return event.key === "~" || event.shiftKey && (event.key === "#" || event.code === "Digit3");
  }

  function toggleCaseText(text) {
    return Array.from(text, (character) => {
      const upper = character.toLocaleUpperCase();
      const lower = character.toLocaleLowerCase();
      if (upper === lower || upper.length !== character.length || lower.length !== character.length) {
        return character;
      }
      return character === upper ? lower : upper;
    }).join("");
  }

  function getVisualBlockTextRanges(field) {
    if (field !== commandInput || !vimBlockAnchor) return [];
    const value = field.value;
    const head = vimVisualHead ?? field.selectionStart ?? 0;
    const headLine = currentLineRange(value, head);
    const firstLine = Math.min(vimBlockAnchor.lineStart, headLine.start);
    const lastLine = Math.max(vimBlockAnchor.lineStart, headLine.start);
    const firstColumn = Math.min(vimBlockAnchor.column, head - headLine.start);
    const lastColumn = Math.max(vimBlockAnchor.column, head - headLine.start);
    const ranges = [];
    for (let lineStart = firstLine; lineStart <= lastLine;) {
      const line = currentLineRange(value, lineStart);
      const start = Math.min(line.end, line.start + firstColumn);
      const end = Math.min(line.end, line.start + lastColumn + 1);
      if (start < end) ranges.push({ start, end });
      if (line.after <= lineStart || line.after >= value.length) break;
      lineStart = line.after;
    }
    return ranges;
  }

  function getVisualBlockInsertionPoints(field) {
    if (field !== commandInput || !vimBlockAnchor) return [];
    const value = field.value;
    const head = vimVisualHead ?? field.selectionStart ?? 0;
    const headLine = currentLineRange(value, head);
    const firstLine = Math.min(vimBlockAnchor.lineStart, headLine.start);
    const lastLine = Math.max(vimBlockAnchor.lineStart, headLine.start);
    const column = Math.min(vimBlockAnchor.column, head - headLine.start);
    const points = [];
    for (let lineStart = firstLine; lineStart <= lastLine;) {
      const line = currentLineRange(value, lineStart);
      points.push(Math.min(line.end, line.start + column));
      if (line.after <= lineStart) break;
      lineStart = line.after;
    }
    return points;
  }

  function toggleHomeTerminalCase(field) {
    const value = field.value;
    const selectionStart = field.selectionStart ?? value.length;
    const selectionEnd = field.selectionEnd ?? selectionStart;
    const selectionDirection = field.selectionDirection || "none";
    let ranges;
    if (field === commandInput && vimInputMode === "visual-block") {
      ranges = getVisualBlockTextRanges(field);
    } else if (vimInputMode === "visual") {
      const start = field.selectionStart ?? 0;
      const end = field.selectionEnd ?? start;
      ranges = start < end ? [{ start, end }] : [];
    } else {
      const start = field.selectionStart ?? value.length;
      const end = start + textFieldCharacterLength(value, start);
      ranges = start < end ? [{ start, end }] : [];
    }

    const changes = ranges.map(({ start, end }) => ({
      start,
      end,
      replacement: toggleCaseText(value.slice(start, end)),
    })).filter(({ start, end, replacement }) => replacement !== value.slice(start, end));
    if (!changes.length) return false;

    if (field === commandInput) {
      pushHomeTerminalUndo({
        value,
        start: field.selectionStart ?? value.length,
        end: field.selectionEnd ?? value.length,
        direction: field.selectionDirection || "none",
      });
    }
    let updated = value;
    for (const change of [...changes].reverse()) {
      updated = `${updated.slice(0, change.start)}${change.replacement}${updated.slice(change.end)}`;
    }
    field.value = updated;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    if (vimInputMode === "visual-block" && field === commandInput) {
      const position = vimVisualHead ?? selectionStart;
      field.setSelectionRange(position, position);
      renderVisualBlockSelection(field);
    } else if (vimInputMode === "visual") {
      field.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    } else {
      field.setSelectionRange(selectionStart, selectionStart);
    }
    updateTerminalLineNumbers();
    scheduleTerminalCursorPosition();
    return true;
  }

  function applyTextFieldChange(field, start, end, replacement = "", enterInsert = false) {
    if (field === commandInput) {
      const nextValue = `${field.value.slice(0, start)}${replacement}${field.value.slice(end)}`;
      if (nextValue !== field.value) {
        pushHomeTerminalUndo({
          value: field.value,
          start: field.selectionStart ?? field.value.length,
          end: field.selectionEnd ?? field.value.length,
          direction: field.selectionDirection || "none",
        });
      }
      homeTerminalInsertSnapshot = null;
    }
    field.setRangeText(replacement, start, end, "start");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    if (enterInsert) {
      setVimInputMode("insert");
    } else {
      setVimInputMode("normal");
    }
    scheduleTerminalCursorPosition();
  }

  function applyTextFieldOperator(field, operator, motion, count = 1) {
    const value = field.value;
    const position = field.selectionStart ?? value.length;
    let start = position;
    let end = position;
    const line = currentLineRange(value, position);
    let lastLine = line;

    if (motion === operator) {
      start = line.start;
      for (let index = 1; index < count && lastLine.after > lastLine.end; index += 1) {
        lastLine = currentLineRange(value, lastLine.after);
      }
      end = lastLine.after;
    } else if (motion === "$") {
      end = line.end;
    } else if (motion === "0" || motion === "^") {
      const target = getTextFieldTarget(value, position, motion);
      start = Math.min(position, target);
      end = Math.max(position, target);
    } else {
      let target = position;
      for (let index = 0; index < count; index += 1) {
        const next = getTextFieldTarget(value, target, motion);
        if (next === null) return false;
        if (next === target) break;
        target = next;
      }
      start = Math.min(position, target);
      end = Math.max(position, target);
      if (motion === "e") end = Math.min(value.length, target + textFieldCharacterLength(value, target));
      if (motion === "w" && target > position && operator === "c") {
        while (end > position && /\s/u.test(value[end - 1])) end -= 1;
      }
    }
    start = Math.max(0, start);
    end = Math.min(value.length, end);
    if (start === end && operator !== "y") return false;
    if (operator === "y") {
      vimRegisterLinewise = motion === operator;
      vimRegister = vimRegisterLinewise
        ? value.slice(line.start, lastLine.end)
        : value.slice(start, end);
      field.setSelectionRange(position, position);
      setVimInputMode("normal");
      return true;
    }
    applyTextFieldChange(field, start, end, "", operator === "c");
    return true;
  }

  function applyVisualTextOperator(field, operator) {
    if (vimInputMode === "visual-block" && vimBlockAnchor) {
      const value = field.value;
      const ranges = getVisualBlockTextRanges(field);
      const insertionStarts = getVisualBlockInsertionPoints(field);
      if (operator === "y") {
        vimRegister = ranges.map(({ start, end }) => value.slice(start, end)).join("\n");
        vimRegisterLinewise = false;
        setVimInputMode("normal");
        return true;
      }
      if (!ranges.length && (operator !== "c" || !insertionStarts.length)) return false;
      const undoSnapshot = {
        value,
        start: field.selectionStart ?? 0,
        end: field.selectionEnd ?? 0,
        direction: field.selectionDirection || "none",
      };
      if (operator !== "c") pushHomeTerminalUndo(undoSnapshot);
      else setHomeEntryMode(true);
      const adjustedInsertionStarts = insertionStarts.map((start) =>
        start - ranges.reduce((removed, range) =>
          removed + (range.start < start && range.end <= start ? range.end - range.start : 0), 0),
      );
      let updated = value;
      for (const range of [...ranges].reverse()) {
        updated = `${updated.slice(0, range.start)}${updated.slice(range.end)}`;
      }
      field.value = updated;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      const primaryStart = adjustedInsertionStarts[0] ?? ranges[0]?.start ?? 0;
      field.setSelectionRange(primaryStart, primaryStart);
      setVimInputMode(operator === "c" ? "insert" : "normal");
      if (operator === "c") {
        homeTerminalInsertSnapshot = undoSnapshot;
        vimBlockInsertState = {
          initialValue: updated,
          insertionStarts: adjustedInsertionStarts,
          primaryStart,
        };
      }
      scheduleTerminalCursorPosition();
      return true;
    }
    if (vimInputMode === "visual" && vimVisualLinewise) {
      const value = field.value;
      const anchorLine = currentLineRange(value, vimSelectionAnchor ?? field.selectionStart ?? 0);
      const headLine = currentLineRange(value, vimVisualHead ?? field.selectionEnd ?? 0);
      const firstLine = anchorLine.start <= headLine.start ? anchorLine : headLine;
      const lastLine = anchorLine.start <= headLine.start ? headLine : anchorLine;
      const start = firstLine.start;
      const end = lastLine.after;
      if (operator === "y") {
        vimRegister = value.slice(start, lastLine.end);
        vimRegisterLinewise = true;
        setVimInputMode("normal");
        return true;
      }
      if (start === end && operator !== "y") return false;
      if (operator === "c" && field === commandInput) setHomeEntryMode(true);
      if (operator === "c") {
        const undoSnapshot = {
          value,
          start: field.selectionStart ?? start,
          end: field.selectionEnd ?? end,
          direction: field.selectionDirection || "none",
        };
        field.value = `${value.slice(0, start)}${value.slice(end)}`;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.setSelectionRange(start, start);
        setVimInputMode("insert");
        if (field === commandInput) homeTerminalInsertSnapshot = undoSnapshot;
      } else {
        applyTextFieldChange(field, start, end, "");
      }
      return true;
    }
    const start = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? start;
    if (start === end && operator !== "y") return false;
    if (operator === "y") {
      vimRegister = field.value.slice(start, end);
      vimRegisterLinewise = false;
      setVimInputMode("normal");
      return true;
    }
    if (operator === "c" && field === commandInput) setHomeEntryMode(true);
    applyTextFieldChange(field, start, end, "", operator === "c");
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
    )].filter((target) =>
      isHintTargetVisible(target) && (!openInNewTab || target instanceof HTMLAnchorElement),
    );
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
    const homeShortcutBlocked = (commandPalette && !commandPalette.hidden) ||
      (newNoteDialog && !newNoteDialog.hidden) || (moveFileDialog && !moveFileDialog.hidden);
    if (isMoveShortcut && document.body.classList.contains("home-page") && homeVimMode &&
        vimInputMode === "normal" && !homeShortcutBlocked) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (homeExplorerVisible) promptHomeExplorerMove();
      else void openHomeFileExplorer();
      return;
    }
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
    if (printSettingsDialog && !printSettingsDialog.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closePrintSettingsDialog();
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
      if (field) {
        if (field === commandInput) setHomeEntryMode(false);
        field.value = "";
      }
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
    const isHomeTerminal = document.body.classList.contains("home-page") && target === commandInput;
    if (isHomeTerminal) {
      if (homeCommandMode) {
        if (event.key === "Escape" ||
            event.ctrlKey && (event.key === "[" || event.code === "BracketLeft")) {
          event.preventDefault();
          event.stopImmediatePropagation();
          leaveHomeCommandMode(true);
        } else if (event.key === "Enter") {
          event.preventDefault();
          event.stopImmediatePropagation();
          submitHomeCommand();
        }
        return;
      }

      if (!homeVimMode) {
        if (viMode && event.shiftKey && event.key.toLocaleLowerCase() === "f") {
          event.preventDefault();
          event.stopImmediatePropagation();
          openLinkHints(true);
        } else if (event.key === ":") {
          event.preventDefault();
          event.stopImmediatePropagation();
          enterHomeCommandMode();
        } else if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          event.stopImmediatePropagation();
          commandForm?.requestSubmit();
        }
        return;
      }

      if (vimInputMode === "normal" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === "Shift") return;
        if (event.shiftKey && event.key.toLocaleLowerCase() === "z") {
          event.preventDefault();
          event.stopImmediatePropagation();
          lastKeys = "Z";
          return;
        }
        if (lastKeys === "Z" && event.key.toLocaleLowerCase() === "q") {
          event.preventDefault();
          event.stopImmediatePropagation();
          lastKeys = "";
          exitHomeVimMode(commandInput.value, homeEntryMode);
          return;
        }
        if (lastKeys === "Z") lastKeys = "";
      }

      if (homeExplorerVisible && vimInputMode === "normal") {
        if (/^[0-9]$/u.test(event.key) && (event.key !== "0" || vimCountBuffer)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          addVimCountDigit(event.key);
          return;
        }
        const { count, explicit: hasCount } = takeVimCount();
        if (handleHomeExplorerKey(event, count, hasCount)) {
          event.stopImmediatePropagation();
          return;
        }
      }

      if (event.ctrlKey && (event.key === "[" || event.code === "BracketLeft")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setVimInputMode("normal");
        lastKeys = "";
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setVimInputMode("normal");
        hideCommandSuggestions();
        lastKeys = "";
        return;
      }
      if (event.ctrlKey && !event.metaKey && event.key.toLocaleLowerCase() === "r" &&
          vimInputMode === "normal") {
        event.preventDefault();
        event.stopImmediatePropagation();
        undoHomeTerminalText(true);
        return;
      }
      if (event.ctrlKey && !event.metaKey && event.key.toLocaleLowerCase() === "v" &&
          vimInputMode === "normal") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setVimInputMode("visual-block");
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (viMode && vimInputMode === "normal" &&
          (event.key === "f" || event.key === "F")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openLinkHints(event.shiftKey || event.key === "F");
        return;
      }

      if (vimInputMode === "insert") {
        if (event.key === "Enter" && !event.shiftKey && !homeEntryMode) {
          event.preventDefault();
          event.stopImmediatePropagation();
          commandForm?.requestSubmit();
        }
        return;
      }

      if (/^[0-9]$/u.test(event.key) && (event.key !== "0" || vimCountBuffer)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        lastKeys = "";
        addVimCountDigit(event.key);
        return;
      }
      const { count, explicit: hasCount } = takeVimCount();

      if (vimInputMode === "visual" || vimInputMode === "visual-block") {
        if (isCaseToggleKey(event)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          toggleHomeTerminalCase(commandInput);
          return;
        }
        const visualOperator = { d: "d", c: "c", y: "y" }[event.key];
        if (visualOperator) {
          event.preventDefault();
          event.stopImmediatePropagation();
          applyVisualTextOperator(commandInput, visualOperator);
          return;
        }
        if (event.key === "V" || event.shiftKey && event.key.toLocaleLowerCase() === "v") {
          event.preventDefault();
          setVimInputMode("visual", true);
          return;
        }
        if (event.key === "v") {
          event.preventDefault();
          setVimInputMode("normal");
          return;
        }
        if (moveTextFieldCaret(commandInput, event.key, true, count)) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        return;
      }

      if (event.key !== "g") {
        lastKeys = "";
        vimPendingGCount = 1;
      }
      if (vimPendingOperator) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const operator = vimPendingOperator;
        const operatorCount = vimPendingOperatorCount;
        vimPendingOperator = "";
        vimPendingOperatorCount = 1;
        const combinedCount = Math.min(maxVimCount, operatorCount * count);
        if (event.key === operator) {
          applyTextFieldOperator(commandInput, operator, operator, combinedCount);
        } else if (["w", "b", "e", "h", "l", "0", "^", "$", "j", "k"].includes(event.key)) {
          applyTextFieldOperator(commandInput, operator, event.key, combinedCount);
        }
        return;
      }

      const currentPosition = commandInput.selectionStart ?? commandInput.value.length;
      const currentLine = currentLineRange(commandInput.value, currentPosition);
      if (isCaseToggleKey(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleHomeTerminalCase(commandInput);
        return;
      }
      if (event.key === ":") {
        event.preventDefault();
        enterHomeCommandMode();
        return;
      }
      if (event.key === "i") {
        event.preventDefault();
        setHomeEntryMode(true);
        setVimInputMode("insert");
        return;
      }
      if (event.key === "a") {
        event.preventDefault();
        setHomeEntryMode(true);
        const nextPosition = currentPosition < currentLine.end
          ? nextTextPosition(commandInput.value, currentPosition)
          : currentLine.end;
        commandInput.setSelectionRange(nextPosition, nextPosition);
        setVimInputMode("insert");
        return;
      }
      if (event.key === "I" || event.key === "A") {
        event.preventDefault();
        setHomeEntryMode(true);
        const position = event.key === "I"
          ? getTextFieldTarget(commandInput.value, currentPosition, "^")
          : currentLine.end;
        commandInput.setSelectionRange(position, position);
        setVimInputMode("insert");
        return;
      }
      if (event.key === "V" || event.shiftKey && event.key.toLocaleLowerCase() === "v") {
        event.preventDefault();
        setVimInputMode("visual", true);
        return;
      }
      if (event.key === "v") {
        event.preventDefault();
        setVimInputMode("visual");
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        setHomeEntryMode(false);
        commandInput.value = "";
        commandInput.focus({ preventScroll: true });
        setVimInputMode("insert");
        updateTerminalLineNumbers();
        scheduleTerminalCursorPosition();
        return;
      }
      if (event.key === "o" || event.key === "O") {
        event.preventDefault();
        const position = event.key === "o" ? currentLine.end : currentLine.start;
        const replacement = event.key === "o" ? "\n" : "\n";
        applyTextFieldChange(commandInput, position, position, replacement, true);
        commandInput.setSelectionRange(position + (event.key === "o" ? 1 : 0), position + (event.key === "o" ? 1 : 0));
        return;
      }
      if (event.key === "D" || event.key === "C") {
        event.preventDefault();
        applyTextFieldOperator(commandInput, event.key === "D" ? "d" : "c", "$");
        return;
      }
      if (event.key === "d" || event.key === "c" || event.key === "y") {
        event.preventDefault();
        vimPendingOperator = event.key;
        vimPendingOperatorCount = count;
        return;
      }
      if (event.key === "x" || event.key === "s") {
        event.preventDefault();
        const start = commandInput.selectionStart ?? commandInput.value.length;
        const end = commandInput.selectionEnd ?? start;
        let deleteEnd = end;
        if (end === start) {
          const line = currentLineRange(commandInput.value, start);
          deleteEnd = start;
          for (let index = 0; index < count && deleteEnd < line.end; index += 1) {
            deleteEnd = nextTextPosition(commandInput.value, deleteEnd);
          }
        }
        applyTextFieldChange(commandInput, start, deleteEnd, "", event.key === "s");
        return;
      }
      if (event.key === "X") {
        event.preventDefault();
        const start = commandInput.selectionStart ?? commandInput.value.length;
        const end = commandInput.selectionEnd ?? start;
        let deleteStart = start;
        if (end === start) {
          const line = currentLineRange(commandInput.value, start);
          deleteStart = start;
          for (let index = 0; index < count && deleteStart > line.start; index += 1) {
            deleteStart = previousTextPosition(commandInput.value, deleteStart);
          }
        }
        applyTextFieldChange(commandInput, deleteStart, end, "");
        return;
      }
      if (event.key === "p" || event.key === "P") {
        event.preventDefault();
        if (!vimRegister && !vimRegisterLinewise) return;
        const position = commandInput.selectionStart ?? commandInput.value.length;
        if (vimRegister.length * count > 20_000) {
          showCommandMessage("Repeated paste is limited to 20 KB.");
          return;
        }
        if (vimRegisterLinewise) {
          const line = currentLineRange(commandInput.value, position);
          const insertionStart = event.key === "p"
            ? line.after
            : line.start;
          const insertAtEnd = event.key === "p" && line.after === line.end;
          const repeatedRegister = Array(count).fill(vimRegister).join("\n");
          const replacement = event.key === "p"
            ? insertAtEnd ? `\n${repeatedRegister}` : `${repeatedRegister}\n`
            : `${repeatedRegister}\n`;
          const cursor = insertionStart + (insertAtEnd ? 1 : 0);
          applyTextFieldChange(commandInput, insertionStart, insertionStart, replacement);
          commandInput.setSelectionRange(cursor, cursor);
          updateTerminalLineNumbers();
          scheduleTerminalCursorPosition();
          return;
        }
        const afterCharacter = event.key === "p"
          ? nextTextPosition(commandInput.value, position)
          : position;
        applyTextFieldChange(commandInput, afterCharacter, afterCharacter, vimRegister.repeat(count));
        return;
      }
      if (event.key === "u") {
        event.preventDefault();
        for (let index = 0; index < count && homeTerminalUndoStack.length; index += 1) {
          undoHomeTerminalText();
        }
        return;
      }
      if (event.key === "g") {
        event.preventDefault();
        if (lastKeys.endsWith("g")) {
          moveHomeTerminalToLine(hasCount ? count : vimPendingGCount);
          lastKeys = "";
          vimPendingGCount = 1;
        } else {
          lastKeys = "g";
          vimPendingGCount = hasCount ? count : 1;
        }
        return;
      }
      if (event.key === "G") {
        event.preventDefault();
        const lineCount = (commandInput.value.match(/\n/gu) || []).length + 1;
        moveHomeTerminalToLine(hasCount ? count : lineCount);
        return;
      }
      if (moveTextFieldCaret(commandInput, event.key, false, count)) {
        event.preventDefault();
        return;
      }
      if (event.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(event.key)) {
        event.preventDefault();
      }
      return;
    }

    const isHomePage = document.body.classList.contains("home-page");
    const homeSearchMode = isHomePage && !homeVimMode && !homeCommandMode && !editorHasFocus;
    const homeSearchTarget = target instanceof Element &&
      !target.closest('a[href], button, input, textarea, select, summary, [contenteditable="true"], [role="button"]');
    if (homeSearchMode && homeSearchTarget) {
      if (viMode && event.shiftKey && event.key.toLocaleLowerCase() === "f") {
        event.preventDefault();
        event.stopImmediatePropagation();
        openLinkHints(true);
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key === ":") {
        event.preventDefault();
        commandInput?.focus({ preventScroll: true });
        enterHomeCommandMode();
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 && commandInput) {
        event.preventDefault();
        commandInput.focus({ preventScroll: true });
        commandInput.value += event.key;
        commandInput.setSelectionRange(commandInput.value.length, commandInput.value.length);
        commandInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }

    const homeEscape = isHomePage && homeVimMode && !editorHasFocus &&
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
      if (document.body.classList.contains("home-page")) setHomeEntryMode(true);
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
      if (document.body.classList.contains("home-page")) {
        setHomeEntryMode(false);
        if (commandInput) commandInput.value = "";
        hideCommandSuggestions();
      }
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
