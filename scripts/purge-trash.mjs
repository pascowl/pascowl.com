import { readdir, rm } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RETENTION_MS = 14 * 24 * 60 * 60 * 1000;
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function purgeExpiredTrash(trashDirectory, now = Date.now(), retentionMs = RETENTION_MS) {
  let entries;
  try {
    entries = await readdir(trashDirectory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  const trashRoot = resolve(trashDirectory);
  const purged = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d{13}$/u.test(entry.name)) continue;
    const trashedAt = Number(entry.name);
    if (trashedAt > now || now - trashedAt < retentionMs) continue;

    const target = resolve(trashRoot, entry.name);
    if (!target.startsWith(`${trashRoot}${sep}`)) {
      throw new Error("Refusing to purge a path outside the Trash folder.");
    }
    await rm(target, { recursive: true });
    purged.push(entry.name);
  }
  return purged;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const purged = await purgeExpiredTrash(join(repositoryRoot, "trash"));
  console.log(purged.length
    ? `Permanently removed ${purged.length} expired Trash item(s).`
    : "No Trash items are due for permanent removal.");
}
