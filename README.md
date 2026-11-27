# Pascowl

A Markdown-first Hugo site for public English language and literature notes. The `content` directory is the source of truth; Hugo builds the static site for GitHub Pages.

The Transparent theme uses a monospaced, terminal-inspired interface throughout. Colour mode follows the device preference by default; the home page and note headers provide controls to change the palette and mode.

## Local preview

Run **Hugo: build and watch** from VS Code's **Terminal → Run Task** menu. On first setup, run `npm ci`; the task bundles the editor, builds the site into `public`, and rebuilds when content or theme files change. The workspace Live Server setting serves that output at `http://127.0.0.1:5500/`.

Hugo Extended and Node.js 24 are required.

## Notes and courses

On the home page, type a word or phrase and press Enter to search published notes. Type `:help` for commands, `:courses` or `:dictionary` to browse, and `:write` for the authoring workflow.

Each course has a folder, a matching `_index.md`, and a same-named Markdown file used as its main note. On a note page, choose **Edit note** or type `:vi` to open the browser editor. It opens in Markdown source mode; press `Ctrl+E` in Normal mode to switch between source and reading views. The article title stays centered in the editor header in both views, and the published note title is centered too. Changes render on the note when you close with `:q` or `:wq`, and a status badge distinguishes published notes, local drafts, cloud drafts, and GitHub commits. The **Readable line length** switch controls the source, reading preview, and note page width. Place the cursor in a word (or select it) and press `Ctrl+]` to wrap it as `[[word]]`; with the cursor on a wiki link, press `Alt+Enter` or `Alt+Right`, or Alt-click it in reading view, to open that dictionary note in the editor. The target must exist as a generated/published note first: new dictionary stubs are generated from Markdown files in the repository, not from browser-only drafts. If it is not published yet, the editor explains that instead of opening a broken page. `:w` saves a draft, `:wq` requests a GitHub commit when the Worker is configured and you are signed in as `pascowl`, `:download` exports a `.md` file, `:usage` shows local key counts, and `:cu` clears those counts. The usage counters store only a small, allowlisted set of Vim keys in that browser; they never record note text or sync to a server.

This is a Vim-keybinding layer in a web editor, not the Neovim program: it has no Lua runtime and cannot execute `init.lua`/`init.vim`, shell commands, or Neovim plugins. Browser-compatible mappings and options can be implemented here, but an `init.lua` must be translated rather than run; share its contents to choose which settings can be reproduced. Put short lesson notes in the course's main file under headings such as `#### 2026-11-26`; add separate Markdown files in the course folder when needed. Course pages can include `lecturer`, `course_code`, and `semester` metadata; notes can include `course`, `lecturer`, `date`, `source`, and `tags`. Notes inherit the course and lecturer labels from their parent course where available.

Use `[[word or phrase]]` in a note to link to a dictionary entry. The local watcher and GitHub Pages build create a starter Markdown file in `content/dictionary` for each new link without overwriting existing entries. Fill in the meaning, lexical chunks, and examples before sharing. `[[word|display text]]` is supported too.

## Keyboard

The home-page search is focused on load, so you can type directly (including when using Vimium); use `gi` to return to it after moving focus. Matching note titles appear as you type. Use Tab to move through suggestions and Shift+Tab to move backward; arrow keys and Enter also work. Use `:help` for commands, `:courses` and `:dictionary` to browse, and `:vi` to edit the current Markdown source. The colour mode follows your system setting until you choose a mode; use `:mode system|light|dark` or the appearance control on the home page and note pages. Each mode has **Default Amber**, **C:\\ IBM DOS**, and **Default Green** schemes, selected with `:colorscheme amber|ibm|green`. In Normal mode, `Ctrl+P` opens the command palette with view, readable-line-length, appearance, colour-scheme, and save commands. Use `:readable` or the palette to toggle readable line length. With the optional Worker configured below, edits autosave as a cloud draft and can be reopened on another device with a private recovery link. `:wq` requests a GitHub commit as `pascowl`; only Markdown files under `content/` are accepted.

Course notes are Markdown files with front matter. The A. R. W. E. I. example uses a Hugo shortcode to build its notes table from matching files' `course`, `date`, `note_type`, and `tags` metadata; adding a matching note updates the table on the next site build.

Vimium browser bindings are available outside editable controls. While the Markdown editor is open, its own Vim mode handles navigation keys; Vimium normally suspends itself in text editors to avoid keybinding conflicts.

## Desktop editor

The Tauri desktop shell loads the same Hugo pages, CodeMirror editor, theme, and keyboard workflow as the website. Run `npm run desktop:dev` from the repository root. In desktop mode, edits save to the open file under `content/`; **Commit note** stages and commits only that file, while **Push** is a separate action. The shell uses the current Git checkout (or `PASCOWL_REPO_ROOT` if set). Run `npm run desktop:build` on Windows to build the app and create an NSIS installer under `src-tauri/target/release/bundle/nsis/`. Building requires the Tauri toolchain, including the MSVC C++ build tools and WebView2.

The CRT treatment uses subtle scanlines, phosphor glow, a curved-glass highlight and vignette. The home search displays scattered raster traces whose positions and breathing phases are randomized on each page load. They gently brighten and dim at staggered intervals; the thick central beam is omitted. Brief screen glitches and sweeps occur at random intervals; animations are disabled for reduced-motion preferences. Lens distortion is not used in the editor. Effects are inspired by [cool-retro-term](https://github.com/Swordfish90/cool-retro-term).

Markdown files in `content` are the notes database, and Git provides storage and version history. Without the optional editor backend, browser edits are saved only in that browser and can be downloaded, but cannot update the repository or sync across devices. With the Worker configured below, the site can sync drafts and request commits as `pascowl`. GitHub Pages rebuilds the site after a commit. Keep private notes outside the public repository.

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

Until this setup is complete, the browser editor still works with local drafts, but GitHub sign-in controls are hidden and changes cannot be committed or synced to another device. Free-plan limits can change; check Cloudflare's current [Workers](https://developers.cloudflare.com/workers/platform/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) limits before deploying.

For deployment, set the repository's GitHub Pages source to **GitHub Actions**. The workflow builds the site and deploys it to the configured custom domain.
