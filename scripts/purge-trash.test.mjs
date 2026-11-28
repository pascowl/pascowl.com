import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { purgeExpiredTrash } from "./purge-trash.mjs";

test("purges only Trash batches at least fourteen days old", async () => {
  const directory = await mkdtemp(join(tmpdir(), "pascowl-trash-"));
  const now = 1_800_000_000_000;
  const expired = String(now - 14 * 24 * 60 * 60 * 1000);
  const recent = String(now - 13 * 24 * 60 * 60 * 1000);
  const expiredNote = join(directory, expired, "courses", "note.md");
  const recentNote = join(directory, recent, "courses", "note.md");

  try {
    await mkdir(join(directory, expired, "courses"), { recursive: true });
    await mkdir(join(directory, recent, "courses"), { recursive: true });
    await mkdir(join(directory, "not-a-trash-timestamp"));
    await writeFile(expiredNote, "expired");
    await writeFile(recentNote, "keep");

    assert.deepEqual(await purgeExpiredTrash(directory, now), [expired]);
    await assert.rejects(readFile(expiredNote));
    assert.equal(await readFile(recentNote, "utf8"), "keep");
    assert.ok((await readdir(directory)).includes("not-a-trash-timestamp"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
