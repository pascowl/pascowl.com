<p align="center">
  <img src="static/JPR.png" alt="Pascowl logo" width="112">
</p>

<h1 align="center">Pascowl</h1>

<p align="center">
  A Markdown-first library for notes on books, plays, poetry, people, and concepts.<br>
  <a href="https://pascowl.com/">Explore the site</a>
</p>

The homepage GitHub link opens this README. For questions, bugs, or proposed changes, open a GitHub issue or pull request.

## How the project works

1. **Write Markdown.** `Content/` is the source of truth. Files in it are published on the public website; do not put private notes or secrets there.
2. **Build the site.** Hugo turns the Markdown and templates into static pages in `public/`. The build also creates a JSON search index and runs `scripts/dictionary-sync.mjs` to create missing pages for dictionary wikilinks.
3. **Use the browser app.** The site provides search, linked notes, a local graph, and a Vim-style editor. Browser drafts are stored locally unless the optional editor service is configured.
4. **Deploy with GitHub Actions.** `.github/workflows/pages.yml` builds the site and deploys it to GitHub Pages when `main` or `gh-pages` is updated.

| Path | Purpose |
| --- | --- |
| `Content/` | Public Markdown pages and library shelves |
| `themes/transparent/layouts/` | Hugo page templates and partials |
| `themes/transparent/assets/` | Site styles and browser-side JavaScript |
| `scripts/` | Development build, dictionary sync, and maintenance scripts |
| `worker/` | Optional Cloudflare Worker and D1-backed editor service |
| `.github/workflows/` | GitHub Pages deployment and scheduled maintenance |
| `static/` | Files copied directly to the published site |

## Local development

Requirements: Node.js 24 and Hugo Extended 0.166.0.

```sh
npm ci
npm run build:site
npm test
```

The build writes the complete site to `public/`. In VS Code, the **Hugo: build and watch** task rebuilds when content or site files change; the workspace Live Server can serve `public/` at `http://127.0.0.1:5500/`.

Add notes under a subject folder such as `Content/Books/` or `Content/Concepts/`. Add an `_index.md` when that folder needs its own browsable shelf page. The homepage links directly to the Library page, whose searchable table combines items from Books, Plays, Poetry, People, Concepts, and Dictionary. Filter by available metadata fields such as category, author, stage, or library; Kind and Source are omitted from this overview. Combine fields to narrow results, and select a title to open its note. Each subject shelf also has its own metadata-driven table with configurable columns. The homepage search index includes note content and frontmatter, so titles, authors, stages, tags, and other metadata are searchable. Dictionary entries live in `Content/Dictionary/`; the sync script creates missing pages there for wikilinks.

## Editing and optional backend

Without a backend, browser edits stay in that browser's local storage. To publish, use **Edit on GitHub** and commit the Markdown change to the repository.

An optional Cloudflare Worker can provide GitHub sign-in, draft recovery across devices, and repository edits. It uses a GitHub App restricted to this repository and a D1 database. It is **not enabled by default**: `editorApiBase` in `hugo.toml` is empty. Deployment requires configuring the Worker and keeping its secrets in Cloudflare—not in this repository. The static website itself does not need GitHub credentials.

Everything under `Content/` is public. Cloud drafts, if enabled, are separate from published notes; keep recovery links private. Never commit credentials, private keys, or personal access tokens.

## AI and LLMs

No LLM, AI API key, or autonomous agent runs as part of the published website. The homepage's library question feature chooses a note from the generated local search index and fills a prewritten question template; it does not send note text to an AI service.

AI coding assistants may be used during development. They are development tools, not a site feature; their access depends on the developer's host and permissions. Review generated changes and run the tests before merging. Do not provide an AI service with secrets or private notes.

## License, attribution, and reserved assets

### Software source

Original software code is available under the [MIT License](./LICENSE). If you reuse it, retain the copyright and license notices and credit the source repository: <https://github.com/pascowl/pascowl.com>.

The software license does **not** cover the files in `Content/`, the Pascowl logo or branding, or third-party materials and dependencies. Those remain subject to their own terms.

### Notes and logo

The Markdown notes in `Content/` are not licensed under MIT. You may quote or share excerpts only where permitted by applicable fair-use or fair-dealing law; cite the original Pascowl page and author. Attribution alone does not make an otherwise infringing use permissible. Ask for permission before reproducing complete notes or making other uses that require permission.

The Pascowl logo and branding—including `static/JPR.png` and the favicon artwork—are **all rights reserved**. You may not copy, modify, distribute, or use them without prior written permission. Third-party names and marks belong to their respective owners.

## Third-party services

- The About page gets public contribution-calendar data from the [GitHub Contributions API](https://github-contributions-api.jogruber.de/).
- The About page embeds YouTube videos for optional background music.
- The optional editor backend uses Cloudflare Workers/D1 and GitHub OAuth.

The homepage question feature does not use any of these services or require an API key.
