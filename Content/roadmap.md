---
title: JPR study-system roadmap
description: Where JPR is today, how it can grow into a focused literature study journal, and what success should look like.
---

JPR should make it quick to capture a thought, easy to find its context, and useful to return to it later. The aim is not to imitate every feature in Neovim or Obsidian; it is to make a dependable, keyboard-first study environment for English literature that connects lectures, reading, and the media that shape your thinking.

## Implementation progress

**Current position:** Study Sessions v1 is implemented locally; shared workflow foundations are still being verified, and active recall is next. The latest interface update—The Terminator default, a left-side Content tree, compact graph, and local homepage activity panel—is also implemented in this worktree, not deployed.

This timeline is updated with each implementation. A local implementation is shown separately from a production deployment; planned milestones are not given estimated dates.

{{< roadmap-timeline >}}

## Current position

JPR already has a strong base for a personal knowledge system:

- **Markdown is the source of truth.** Course notes and dictionary entries live in `Content/`, can be edited as ordinary files, and retain Git history.
- **The website is lightweight and searchable.** Hugo builds a static site for GitHub Pages. The browser has full-text search, an inline Markdown editor, a command palette, Vim-style navigation, linked dictionary entries, a Content tree, a collapsible local graph, and a table of contents.
- **The web app is the only supported client.** Hugo builds the browser experience for GitHub Pages, with editing and publishing handled through the optional web editor service.
- **The learning material has a useful starting structure.** Courses, periods, note types, sources, dates, and tags are already represented in course and note metadata.
- **There is a first, limited usage signal.** `:usage` counts a small allowlist of Vim keys in that browser. It records interaction counts, not study time or learning.
- **Study sessions v1 is now implemented.** The Study page records optional, manually started sessions, a course/topic, a linked note when started from one, a reflection, and a next action. Its seven-day dashboard shows session, logged-time, and topic totals.
- **Navigation and the homepage have a local activity view.** The Content tree exposes published notes by folder, while the homepage shows recently opened pages and whether a study session is active. Recent-page history is local to that browser and can be cleared; it is not site analytics or a measure of learning.

There are also clear limits to address before calling JPR a study dashboard:

- The new dashboard measures **self-recorded activity only**. There is still no active recall, review schedule, or measure of retention.
- The homepage's recent-page list is a convenience for resuming work, not a record of what is new or recently changed on the site.
- Browser drafts and key counts are stored locally in that browser. Cross-device editor sync is optional; the current site configuration does not set an editor API URL.
- Study-session data is local and unencrypted in the current browser profile. JSON export/import is available, but this first version does not sync sessions across devices.
- The Vim layer is a browser-friendly subset, not Neovim: it does not run Neovim, Lua configuration, shell commands, or Neovim plugins.

**Assessment:** the structure is sound for an early, content-first product. Keep Markdown and the web-first architecture; do not start with a rewrite or a large analytics service. The main architectural gap is that study activity and learning outcomes do not yet have a clear, portable data model.

## Product principles

1. **Fast capture, deliberate study.** Search, open, edit, and link notes from the keyboard; add study steps only when they help recall or understanding.
2. **Measure learning, not screen time.** Prioritize retrieval, later recall, and useful synthesis over time spent, page views, or keystrokes.
3. **Keep the learner in control.** Make sessions and reviews explicit, easy to pause, and free of guilt-driven streaks or surprise tracking.
4. **Preserve ownership and portability.** Keep lecture knowledge readable and exportable as Markdown. Explain where private activity data is stored before adding sync.
5. **Connect ideas with evidence.** A link between a lecture, a literary work, mythology, or media should say what the connection is and where the interpretation came from.

## Short term — a trustworthy study loop

**Goal:** make JPR useful during an actual literature study session before expanding the data model.

- **Stabilize the web workflow.** Write down and test the core keyboard journeys: search, open, edit, save, link, and return. Keep Vim-like interactions responsive and expose errors when saving or syncing fails.
- **Make navigation predictable.** Keep the Content tree readable and the graph optional, so finding a course or following a relationship does not require a large always-open visualization.
- **Agree a small note vocabulary.** Document and validate the metadata already in use, then add only fields needed for study, such as a note's kind, the work or concept it concerns, and its source. Preserve existing Markdown rather than migrating everything into a database.
- **Study session v1 (implemented).** Start from the dashboard or use a command such as `:study start Macbeth`; stop with `:study stop`. Add an optional course, a related note, a reflection, and a next action. The dashboard shows recent activity and supports JSON export/import. Data stays on this device.
- **Support one repeatable active-recall routine.** Next, let learners answer a question before revealing its source, then record confidence and what needs correction. Begin with a small, user-authored set of prompts rather than automatically turning every paragraph into a flashcard.
- **Grow the dashboard only when learning evidence exists.** Keep session totals and logged time clearly labelled as activity; add recall and review measures only after those workflows exist. Show the selected date range and data source.

**Why it helps:** rereading can feel fluent without making knowledge retrievable. Short, effortful recall followed by checking against the lecture note helps expose gaps in understanding, while a brief session reflection gives the next study visit a clear starting point.

## Mid term — connect and revisit knowledge

**Goal:** help ideas survive beyond one lecture and become easier to retrieve in context.

- **Add a simple, adjustable review queue.** Let users schedule a return to a question or concept, mark whether recall was successful, and reschedule it. Start with a transparent rule and allow manual control; avoid opaque scores.
- **Represent literature concepts explicitly.** Link works, authors, periods, movements, themes, forms, and critical terms to course notes, with a source or explanation for interpretive claims.
- **Connect personal media notes.** Add a media entry for a film, series, anime, game, or other work, then link it to a literary or mythological idea with a short comparison and evidence. Keep media records separate from lecture notes, but searchable alongside them.
- **Make the graph answer study questions.** Add focused filters such as course, period, work, theme, or media type. Keep the graph navigational: relationships and readable labels matter more than node count or visual effects.
- **Improve search for retrieval.** Support useful filters and saved searches such as “unreviewed questions,” “notes from this period,” or “media linked to this work.”
- **Review privacy and sync before expanding dashboard scope.** Decide whether study records remain device-local, are exported as files, or are synchronized with the existing optional backend. Do not silently mix private activity data into public course notes.

**Why it helps:** literature study depends on relationships—between a text and its period, between form and meaning, and between an older source and a modern adaptation. Explicit, reviewable links turn those relationships into material for comparison and recall.

## Long term — a living literature journal

**Goal:** make JPR a durable personal archive that supports research, reflection, and creative synthesis across devices.

- **Offer a coherent cross-device web experience.** If the user opts in, synchronize notes and study records between browsers with conflict handling, backups, export, and a clear offline state.
- **Build a personal, evidence-aware knowledge graph.** Explore how lectures, texts, criticism, historical contexts, myths, films, series, anime, and games relate. Distinguish a sourced fact from a personal interpretation and preserve references back to their origins.
- **Support long-form synthesis.** Make it easy to gather connected notes into a comparison, essay outline, seminar preparation, or reading journal without copying fragments into an isolated workspace.
- **Refine progress views around learning questions.** Show which ideas are recalled over time, where confidence and accuracy differ, what has not been revisited, and how synthesis develops. Make every metric explain its meaning and limitations.
- **Keep the browser app dependable.** Prioritize accessibility, responsive layouts, reliable drafts, and straightforward recovery across browsers before adding platform-specific features.
- **Add integrations only when they remove real friction.** Prefer open formats, user-controlled imports, and reversible changes. Avoid automatic collection of browsing or media activity.

**Why it helps:** a long-lived journal can make a new film, game, or reading experience an opportunity to revisit and challenge an earlier interpretation—not merely another item in a watch list.

## How to judge progress

Use a small set of voluntary, interpretable measures:

- **Consistency:** study sessions the learner chose to record per week.
- **Recall:** prompts attempted and later answered successfully, with the review interval shown.
- **Calibration:** the difference between confidence and the result of checking against the source.
- **Synthesis:** useful links or short comparisons created between courses, texts, periods, and media.
- **Efficiency:** whether the learner can find a relevant note and resume a study task quickly—not simply whether a session was shorter.

Do not treat streaks, total keystrokes, time in the app, or graph size as learning outcomes. Keep private metrics optional, explain their limitations, and let the learner reset or export them.

## Recommended next update

M1 is implemented in its first form. The next update should be **M2: user-written active-recall prompts** with a reveal/check step, confidence rating, and a transparent “review again” action. Keep prompts connected to existing notes so the learner can verify an answer against lecture material.
