import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedContentPath, normalizeMarkdown } from "./index.js";

test("allows Markdown content paths but rejects traversal and non-content files", () => {
  assert.equal(isAllowedContentPath("content/courses/a-r-w-e-i/notes.md"), true);
  assert.equal(isAllowedContentPath("content/dictionary/take-for-granted.md"), true);
  assert.equal(isAllowedContentPath("content/../.github/workflows/pages.yml"), false);
  assert.equal(isAllowedContentPath("themes/transparent/layouts/index.html"), false);
  assert.equal(isAllowedContentPath("content/courses/notes.js"), false);
  assert.equal(isAllowedContentPath("content\\courses\\notes.md"), false);
});

test("normalizes line endings without changing Markdown content", () => {
  assert.equal(normalizeMarkdown("\uFEFF# Notes\r\nLine 2\rLine 3"), "# Notes\nLine 2\nLine 3");
});
