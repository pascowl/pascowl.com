import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { syncDictionary } from "./dictionary-sync.mjs";

test("creates empty dictionary pages for new wikilinks and preserves existing entries", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "pascowl-dictionary-"));
  const course = path.join(root, "courses", "literature");
  const dictionary = path.join(root, "dictionary");
  await mkdir(course, { recursive: true });
  await mkdir(dictionary);
  await writeFile(
    path.join(course, "notes.md"),
    "A [[word]] and [[take for granted|take it for granted]], but not ![[image]].",
  );
  const existing = path.join(dictionary, "word.md");
  await writeFile(existing, "Do not replace this entry.");

  try {
    assert.equal(await syncDictionary(root), 1);
    assert.equal(await readFile(existing, "utf8"), "Do not replace this entry.");
    const phrase = await readFile(path.join(dictionary, "take-for-granted.md"), "utf8");
    assert.match(phrase, /title: "take for granted"/u);
    assert.match(phrase, /kind: "phrase"/u);
    assert.equal(phrase.trimEnd().split("\n").at(-1), "---");
    assert.equal(await syncDictionary(root), 0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
