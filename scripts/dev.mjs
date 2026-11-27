import { watch } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as bundleEditor } from "esbuild";
import { syncDictionary } from "./dictionary-sync.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = path.join(projectRoot, "content");
const watchPaths = ["content", "themes", "static", "archetypes", "."];
let rebuildTimer;
let isBuilding = false;
let rebuildAgain = false;
let server;

async function build() {
  if (isBuilding) {
    rebuildAgain = true;
    return;
  }

  isBuilding = true;
  try {
    await bundleEditor({
      entryPoints: [path.join(projectRoot, "themes/transparent/assets/js/editor-entry.js")],
      bundle: true,
      format: "iife",
      minify: true,
      target: "es2020",
      outfile: path.join(projectRoot, "themes/transparent/assets/js/editor.bundle.js"),
    });
    await syncDictionary(contentRoot);
    await new Promise((resolve, reject) => {
      server = spawn("hugo", ["--cleanDestinationDir", "--destination", "public"], {
        cwd: projectRoot,
        stdio: "inherit",
      });
      server.once("error", reject);
      server.once("exit", (code) => {
        server = undefined;
        if (code === 0) resolve();
        else reject(new Error(`Hugo exited with code ${code}`));
      });
    });
  } catch (error) {
    console.error("Site build failed:", error);
  } finally {
    isBuilding = false;
    if (rebuildAgain) {
      rebuildAgain = false;
      scheduleBuild();
    }
  }
}

function scheduleBuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(build, 250);
}

for (const relativePath of watchPaths) {
  const watchedPath = path.join(projectRoot, relativePath);
  const watcher = watch(watchedPath, { recursive: relativePath !== "." }, (event, filename) => {
    if (relativePath === "." && (!filename || filename.toString() !== "hugo.toml")) return;
    if (relativePath === "themes" && filename?.toString().endsWith("editor.bundle.js")) return;
    scheduleBuild();
  });
  watcher.on("error", (error) => {
    console.error(`Could not watch ${relativePath}:`, error);
  });
}

console.log("Building site; watching Markdown, theme, and configuration changes.");
await build();

function stop() {
  server?.kill();
  process.exit();
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
