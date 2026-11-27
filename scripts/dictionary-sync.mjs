import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { watch } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

async function markdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await markdownFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(fullPath);
    }
  }

  return files;
}

export async function syncDictionary(contentRoot) {
  const dictionaryRoot = path.join(contentRoot, "dictionary");
  await mkdir(dictionaryRoot, { recursive: true });

  const existingFiles = await markdownFiles(dictionaryRoot);
  const existingSlugs = new Set(
    existingFiles.map((file) => slugify(path.basename(file, ".md"))),
  );
  const noteFiles = (await markdownFiles(contentRoot)).filter(
    (file) => !file.startsWith(`${dictionaryRoot}${path.sep}`),
  );
  const terms = new Map();

  for (const file of noteFiles) {
    const markdown = await readFile(file, "utf8");
    for (const match of markdown.matchAll(/\[\[([^[\]]+)\]\]/gu)) {
      if (match.index > 0 && markdown[match.index - 1] === "!") continue;
      const term = match[1].split("|", 1)[0].split("#", 1)[0].trim();
      const slug = slugify(term);
      if (term && slug && !existingSlugs.has(slug)) terms.set(slug, term);
    }
  }

  let created = 0;
  for (const [slug, term] of terms) {
    const kind = /\s/u.test(term) ? "phrase" : "word";
    const file = path.join(dictionaryRoot, `${slug}.md`);
    const content = [
      "---",
      `title: ${JSON.stringify(term)}`,
      `kind: "${kind}"`,
      'source: "Cambridge Dictionary"',
      "---",
      "",
      "## Meaning",
      "",
      "## Lexical chunks",
      "",
      "## Examples",
      "",
    ].join("\n");

    try {
      await writeFile(file, content, { flag: "wx" });
      existingSlugs.add(slug);
      created += 1;
      console.log(`Created dictionary entry: content/dictionary/${slug}.md`);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      existingSlugs.add(slug);
    }
  }

  return created;
}

async function main() {
  const contentRoot = path.resolve("content");
  const watchMode = process.argv.includes("--watch");
  const initialCount = await syncDictionary(contentRoot);
  if (!watchMode) {
    console.log(`Dictionary sync complete (${initialCount} new entr${initialCount === 1 ? "y" : "ies"}).`);
    return;
  }

  console.log("Watching Markdown notes for new dictionary links.");
  let timeout;
  const watcher = watch(contentRoot, { recursive: true }, () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      syncDictionary(contentRoot).catch((error) => {
        console.error("Dictionary sync failed:", error);
      });
    }, 200);
  });
  watcher.on("error", (error) => {
    console.error("Dictionary watcher failed:", error);
    process.exitCode = 1;
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => {
    console.error("Dictionary sync failed:", error);
    process.exitCode = 1;
  });
}
