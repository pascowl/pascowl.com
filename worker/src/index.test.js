import assert from "node:assert/strict";
import test from "node:test";
import {
  isAllowedContentFolder,
  isAllowedEntryPath,
  isAllowedContentPath,
  normalizeMarkdown,
  rewriteMarkdownLinks,
  trashPathFor,
} from "./index.js";

test("allows Markdown content paths but rejects traversal and non-content files", () => {
  assert.equal(
    isAllowedContentPath("Content/Courses/Academic Research, Writing and Ethics I/A. R. W. E. I.md"),
    true,
  );
  assert.equal(
    isAllowedContentPath("Content/Courses/Reading and Writing Skills in English I/R. & W. S. I.md"),
    true,
  );
  assert.equal(isAllowedContentPath("Content/Dictionary/take-for-granted.md"), true);
  assert.equal(isAllowedContentPath("Content/../.github/workflows/pages.yml"), false);
  assert.equal(isAllowedContentPath("content/courses/notes.md"), false);
  assert.equal(isAllowedContentPath("themes/transparent/layouts/index.html"), false);
  assert.equal(isAllowedContentPath("Content/Courses/notes.js"), false);
  assert.equal(isAllowedContentPath("content\\courses\\notes.md"), false);
});

test("validates nested Markdown destinations for file moves", () => {
  assert.equal(isAllowedContentPath("Content/Courses/archive/notes.md"), true);
  assert.equal(isAllowedContentPath("Content/Courses/../notes.md"), false);
  assert.equal(isAllowedContentPath("Content/Courses/archive/notes.txt"), false);
});

test("allows only simple Markdown entries in the Content/Entries root", () => {
  assert.equal(isAllowedEntryPath("Content/Entries/2026-12-14.md"), true);
  assert.equal(isAllowedEntryPath("Content/Entries/2026-02-30.md"), false);
  assert.equal(isAllowedEntryPath("Content/Entries/2026-12-14-study-notes.md"), false);
  assert.equal(isAllowedEntryPath("Content/Entries/../notes.md"), false);
  assert.equal(isAllowedEntryPath("Content/Entries/nested/study.md"), false);
  assert.equal(isAllowedEntryPath("Content/Courses/study.md"), false);
  assert.equal(isAllowedEntryPath("Content/Entries/not markdown.txt"), false);
});

test("validates folder paths without allowing traversal", () => {
  assert.equal(isAllowedContentFolder("Content/Courses/archive"), true);
  assert.equal(isAllowedContentFolder("Content/Courses/Academic Research, Writing and Ethics I"), true);
  assert.equal(isAllowedContentFolder("Content/Courses/../archive"), false);
  assert.equal(isAllowedContentFolder("content\\courses\\archive"), false);
});

test("rewrites links to moved pages and preserves relative links outside moved folders", () => {
  const content = "[Course](/courses/old/)\n";
  assert.equal(
    rewriteMarkdownLinks(content, "Content/notes.md", "Content/notes.md", "/courses/old/", "/archive/old/"),
    "[Course](/archive/old/)\n",
  );
  assert.equal(
    rewriteMarkdownLinks(
      "[Child](./child/)\n[Outside](../../elsewhere/)\n",
      "Content/Courses/old/_index.md",
      "Content/archive/old/_index.md",
      "/courses/old/",
      "/archive/old/",
      true,
    ),
    "[Child](/archive/old/child/)\n[Outside](/elsewhere/)\n",
  );
});

test("normalizes line endings without changing Markdown content", () => {
  assert.equal(normalizeMarkdown("\uFEFF# Notes\r\nLine 2\rLine 3"), "# Notes\nLine 2\nLine 3");
});

test("places only valid content files into timestamped Trash paths", () => {
  assert.equal(
    trashPathFor(
      "Content/Courses/Reading and Writing Skills in English I/R. & W. S. I.md",
      1_800_000_000_000,
    ),
    "trash/1800000000000/Courses/Reading and Writing Skills in English I/R. & W. S. I.md",
  );
  assert.equal(trashPathFor("Content/../README.md", 1_800_000_000_000), null);
  assert.equal(trashPathFor("Content/notes.md", -1), null);
});
