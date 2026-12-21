# Pascowl

A Markdown-first Hugo site for public English language and literature notes. The `Content` directory is the source of truth; Hugo builds the static site for GitHub Pages.

The browser app is the only supported client.

The Terminator theme is the active theme. Dark or sepia light appearance follows the device’s system preference and updates automatically when that preference changes. Retired experiments and themes remain in `Content/archive/`, organized by date and app version; the archive landing page is not shown in site navigation.

## Local preview

Run **Hugo: build and watch** from VS Code's **Terminal → Run Task** menu. On first setup, run `npm ci`; the task bundles the editor, builds the site into `public`, and rebuilds when content or theme files change. The workspace Live Server setting serves that output at `http://127.0.0.1:5500/`.

Hugo Extended and Node.js 24 are required.

## Notes and courses

On the home page, type a word or phrase and press Enter to search published notes. Type `:help` for commands, `:courses` or `:dictionary` to browse, and `:write` for the authoring workflow.

The **Study** page provides a local study-session log and activity summary. Editing a Markdown note or entering a homepage quick entry starts a session automatically; leaving the editor ends it. The retired year chart is preserved at `/archive/2026-12-21-v0.1.2/hunt/`. You can still start a session manually with `:study start Macbeth: ambition and kingship`, check it with `:study status`, or type `:study` to open the dashboard. On the dashboard, add a reflection and next action after a session, select multiple reflections, and move them to local Trash. Deleted sessions can be restored for 14 days before automatic removal. Export or merge-import completed sessions as JSON. Session data is stored unencrypted in this browser profile and is not synced; anyone with access to the profile may view it. The dashboard reports activity, not learning or efficiency.

Each course lives in `Content/Courses/<full course name>/`, with an `_index.md` for the course and a separate main-note file named after its abbreviation; for example, `Content/Courses/Academic Research, Writing and Ethics I/A. R. W. E. I.md`. Course note tables show each note and its type. Note pages keep the Content tree in an independent left pane and the local graph in an independent right pane; the graph is visible by default. On a note page, choose **Edit note**, type `:vi`, or press `Ctrl+E` to edit inline beneath the title. Press `Ctrl+E` again, choose **Done editing**, or press `Escape` in Normal mode to return to the rendered note; editing and reading stay on the same page. On the homepage, `:vi` starts a new-note flow and asks for a course and title; on a course page, `:new` and `:n` do the same, while `:vi` edits the current note. New course-note drafts show their repository-relative path above the title. `Escape` or `Ctrl+[` returns Insert/Visual mode to Normal; in the note editor, `Ctrl+[` opens the Cambridge lookup for selected text. The source gutter shows relative line numbers (the current line stays absolute); `Ctrl+V` starts blockwise selection and `g+m` moves the cursor to screen center. The width icon toggles readable line length. This Vim-keybinding layer is a browser editor, not Neovim: it cannot run Lua or `init.lua`. Place the cursor in a word (or select it) and press `Ctrl+]` to wrap it as `[[word]]`; with the cursor on a wiki link, press `Alt+Enter` or `Alt+Right`, or Alt-click it in the rendered note, to navigate to that dictionary note. Double-click a word in page content to show a Cambridge Dictionary lookup button. New wiki links create empty dictionary pages during the site build; existing pages open normally, while links to unpublished words open a new entry draft in the browser. Download the Markdown to add it to the repository; it is not saved to GitHub automatically. Press `Alt+M` or choose **Move current file to another folder** from the command palette to move a Markdown file or its whole folder within `Content/`; matching Markdown links are updated automatically. **Delete current file** moves a note into the top-level `trash/` folder, outside the published Hugo content. File moves and Trash require the configured Worker and the repository owner's GitHub sign-in. A scheduled GitHub Action removes Trash batches after 14 days. Trash is not private, and the original content remains recoverable from Git history after the purge. `:w` saves a draft, `:wq` requests a GitHub commit when the Worker is configured and you are signed in as `pascowl`, `:download` exports a `.md` file, `:usage` shows local key counts, and `:cu` clears those counts. The usage counters store only a small, allowlisted set of Vim keys in that browser; they never record note text or sync to a server.

Course-note filenames begin with a capital letter. Keep Hugo's required section index files named `_index.md`.

For existing course notes, the status tag shows whether the current text is a local draft, a synced cloud draft, saved to GitHub, or published. A matching browser draft is labelled **Pushed**; if it differs from the published Markdown it is labelled **Local draft**. When the Worker is configured, **Connect & save** signs in as `pascowl` and commits the note; the draft is synced before leaving for sign-in, and a successful sign-in completes the pending commit. After that, **Save to GitHub** commits subsequent edits. Without the Worker, **Edit on GitHub** saves the current text in this browser and copies it to the clipboard before opening GitHub; paste it into GitHub's editor, review it, and commit. New dictionary drafts open GitHub's new-file editor instead.

Each course note and dictionary entry shows a **Last commit** date and time linked to its Markdown file on GitHub. Hugo generates this from Git history on every Pages build; the workflow fetches full history so commits to other files do not hide the last commit. After a push, the link updates with the next successful Pages deployment. Uncommitted browser changes show a pink **Not committed** status.

This is a Vim-keybinding layer in a web editor, not the Neovim program: it has no Lua runtime and cannot execute `init.lua`/`init.vim`, shell commands, or Neovim plugins. Browser-compatible mappings and options can be implemented here, but an `init.lua` must be translated rather than run. Put short lesson notes in the course's main file under headings such as `#### 2026-11-26`; add separate Markdown files in the course folder when needed. Course pages can include `course_code`, `semester`, and `period` metadata; notes can include `course`, `date`, `period`, `source`, and `tags`. Notes inherit the course and period labels from their parent course where available.

Use `[[word or phrase]]` in a note to link to a dictionary entry. The local watcher and GitHub Pages build create an empty Markdown file in `Content/dictionary` for each new link without overwriting existing entries. Click the new entry to open its editor and add a meaning, lexical chunks, and examples. If the page is not published yet, clicking the link opens an unsaved browser draft that can be downloaded as Markdown. `[[word|display text]]` is supported too.

## Keyboard

In Normal mode, press `i` or `gi` to focus the home-page search and enter text. Matching files appear as you type. Press `Ctrl+O` for normal file search or `Ctrl+Shift+O` for omni-search across rendered note text, raw Markdown/shortcode content, and locally saved drafts. Use Tab to move through suggestions and Shift+Tab to move backward; arrow keys and Enter also work. Colon-prefixed input is visibly marked as command mode. Use `:help` for commands, `:courses` and `:dictionary` to browse, and `:vi` to edit the current Markdown source. Appearance follows the device’s system preference; `:mode` displays this information and cannot override it. The Terminator theme is active; retired material remains in `Content/archive/` and is not linked from the active navigation. On note pages, `Ctrl+P` opens the command palette from any editor mode; it includes view, readable-line-length, save, and move commands. Use `:readable` or the palette to toggle readable line length. With the optional Worker configured below, edits autosave as a cloud draft and can be reopened on another device with a private recovery link. `:wq` requests a GitHub commit as `pascowl`; only Markdown files under `Content/` are accepted.

Vimium-style navigation is built into the website. Normal mode is active by default: use `j`/`k` to scroll, `u`/`d` to scroll up/down half a page, `gg`/`G` to go to the top/bottom, `H`/`L` for browser history, and `f`/`F` for link hints (current tab/new tab), including while the note editor is open. In a focused home search, Normal mode also uses `h`/`l`, `w`/`b`, and `0`/`$` to move through the text; `v` starts a Visual selection. Press `i` to enter Insert mode, `gi` to focus the text search in Insert mode, and `Escape` to return to Normal mode. On the homepage, `Ctrl+[` works like `Escape`. The cursor colour indicates the mode. Press `/` for normal file search. `:vimium` enables navigation and `:normal` disables it.

On the homepage, `:v` and `:vi` enable Vim mode; its page-height workspace uses a readable line width and keeps the caret vertically centered while editing. `:q`, `:exit`, or `Shift+Z` then `Shift+Q` return to Search. Type a short entry and use `:w` to save it as `Content/Entries/YYYY-MM-DD.md` with the configured Worker. Both `:Ex` and `:Exp` open the Vim-style Content explorer. In the explorer, `j`/`k` select, `h`/`l` collapse or expand folders, `Enter` opens a file or toggles a folder, `m` moves, `r` renames, `d` moves a file to Trash, `Alt+M` opens the explorer or moves its selected file, and `q` closes it. File operations require the configured Worker and the repository owner's GitHub sign-in. `Ctrl+V` starts block Visual mode and `Shift+V` starts linewise Visual mode. Vim counts work with motions, operators, and paste (for example, `5p` pastes the yanked text five times); `gg` and `G` move to the first and last line. With no Worker configured, `:w` opens GitHub's new-file editor and copies the Markdown for you to paste and commit; the local draft also remains in the browser session. The GitHub destination folder is checked before redirecting.

Press `Alt+Z` to toggle fullscreen zen mode in the browser.

Course notes are Markdown files with front matter. The A. R. W. E. I. example uses a Hugo shortcode to build its notes table from matching files' `course`, `date`, `note_type`, and `tags` metadata; adding a matching note updates the table on the next site build.

The homepage is focused on search and quick entry. Its centered repository link opens GitHub Desktop on Windows or macOS when available; on mobile it links to GitHub, which may open the GitHub app. When the editor service is configured, the GitHub identity control shows the authenticated account; the homepage also identifies `@pascowl` as the expected repository owner and save destination. The About page randomly selects one of five music videos from the LukHash YouTube channel for muted background audio. The centered speaker control is 7% opaque, and unmuted playback uses 40% volume. Captions are disabled by default; browser autoplay restrictions may still prevent playback. Homepage search results open in a new tab so audio can continue playing uninterrupted in the original tab. The Terminator theme has no flicker or glitch animation. Browser drafts are stored separately in each browser's local storage. They remain available in the editor without replacing the published page on initial load.

Markdown files in `Content` are the notes database, and Git provides storage and version history. Course pages can include `course_code`, `semester`, and `period` metadata; notes can include `course`, `date`, `period`, `source`, and `tags`. Notes inherit the course and period labels from their parent course where available. Without the optional editor backend, edits inside the Pascowl editor are saved only in that browser and can be downloaded, but cannot update the repository or sync across devices. To publish from any browser without another backend, sign in to GitHub as `pascowl`, edit the Markdown file in the `gh-pages` branch using GitHub's web editor, review the diff, and commit; GitHub Actions rebuilds the site. With the Worker configured below, the Pascowl editor can sync drafts and request commits as `pascowl`. Keep private notes outside the public repository.

## Optional web editor (free tiers)

The web editor uses a Cloudflare Worker and D1 database. The site remains hosted on GitHub Pages. GitHub sign-in is handled by a GitHub App installed only on `pascowl/pascowl.com`, with **Contents: read and write** permission. The Worker verifies the authenticated GitHub username is exactly `pascowl` before committing a draft. GitHub passwords and personal access tokens are never put in the website.

The Worker stores OAuth tokens encrypted in D1. Unsigned drafts are stored in D1 and can be reopened on another device using a private recovery link. Anyone with that link can read and edit that draft, so keep it private. A local browser copy is also kept as a fallback. Drafts remain in D1 until manually removed; GitHub commits are public because the repository is public.

Setup is required before cloud drafts, cross-device recovery, and GitHub commits can work:

1. Use Cloudflare's Free plan; do not upgrade. D1 has free daily quotas, and requests stop rather than automatically upgrading when a quota is reached.
2. Install Wrangler locally with `npx wrangler login`, create the D1 database with `npx wrangler d1 create pascowl-editor`, and copy its ID into `worker/wrangler.jsonc`.
3. Apply the database schema and deploy the Worker from the `worker` directory:

   ```powershell
   npx wrangler d1 migrations apply pascowl-editor --remote
   npx wrangler deploy
   ```

4. Create a private GitHub App on the `pascowl` account. Set its callback URL to `https://<worker-name>.<account>.workers.dev/auth/callback`, request **Contents: read and write**, and install it only on `pascowl/pascowl.com`. Put its client ID and callback URL in `worker/wrangler.jsonc`.
5. Add the App client secret and a fresh 32-byte encryption key as Worker secrets. Generate an encryption key with `node -p "require('node:crypto').randomBytes(32).toString('base64')"` and enter it at the Wrangler prompt:

   ```powershell
   npx wrangler secret put GITHUB_CLIENT_SECRET
   npx wrangler secret put SESSION_ENCRYPTION_KEY
   ```

   Never commit or share these secret values.
6. Deploy the Worker again, then set `editorApiBase` in `hugo.toml` to its `https://<worker-name>.<account>.workers.dev` URL and rebuild/deploy the Hugo site.

Until this setup is complete, the browser editor still works with local drafts. Direct GitHub sign-in, automatic commits, and cross-device draft sync cannot work; use **Edit on GitHub** to open GitHub's own editor and commit manually. Homepage quick entries use `:w` to commit a date-named Markdown file under `Content/Entries/` when the Worker is configured and you are signed in as `pascowl`; without the Worker, the text stays in the browser session and no file download is triggered. Use `:Ex` or `:Exp` to browse Content, `:v` or `:vi` to enable Vim, and `:q`, `:exit`, or `Shift+Z` then `Shift+Q` to return to Search. `Ctrl+V` starts block Visual mode and `Shift+V` starts linewise Visual mode. Free-plan limits can change; check Cloudflare's current [Workers](https://developers.cloudflare.com/workers/platform/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) limits before deploying.

If the Worker is already deployed, redeploy it after updating this repository so its file operations accept the capitalized `Content/` paths.

For deployment, set the repository's GitHub Pages source to **GitHub Actions** and configure `pascowl.com` as the Pages custom domain. The workflow builds the site and deploys it to the configured domain.
