const textEncoder = new TextEncoder();
const MAX_MARKDOWN_BYTES = 250_000;
const MAX_JSON_BYTES = MAX_MARKDOWN_BYTES * 2 + 4096;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function isAllowedContentPath(path) {
  if (typeof path !== "string" || path.length > 240 || !path.startsWith("Content/")) {
    return false;
  }
  if (!path.endsWith(".md") || path.includes("\\") || path.includes("\0")) return false;
  return path.split("/").every((part) =>
    part !== "" && part !== "." && part !== ".." && /^[\p{L}\p{N}_. ,&-]+$/u.test(part),
  );
}

export function isAllowedEntryPath(path) {
  if (!isAllowedContentPath(path)) return false;
  const match = /^Content\/Entries\/(\d{4}-\d{2}-\d{2})\.md$/u.exec(path);
  if (!match) return false;
  const date = new Date(`${match[1]}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === match[1];
}

export function isAllowedContentFolder(path) {
  if (typeof path !== "string" || path.length > 240 || !path.startsWith("Content/")) return false;
  if (path.includes("\\") || path.includes("\0") || path.endsWith("/")) return false;
  return path.split("/").every((part) =>
    part !== "" && part !== "." && part !== ".." && /^[\p{L}\p{N}_. ,&-]+$/u.test(part),
  );
}

export function normalizeMarkdown(content) {
  return content.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n");
}

export function trashPathFor(contentPath, trashedAt) {
  if (!isAllowedContentPath(contentPath) || !Number.isSafeInteger(trashedAt) || trashedAt < 0) {
    return null;
  }
  return `trash/${trashedAt}/${contentPath.slice("Content/".length)}`;
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/u, "");
}

function fromBase64(value) {
  const normalized = value.replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeBase64Utf8(value) {
  return new TextDecoder().decode(fromBase64(value.replace(/\s/gu, "")));
}

function encodeBase64Utf8(value) {
  const bytes = textEncoder.encode(value);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function randomToken() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  return base64Url(new Uint8Array(digest));
}

async function encryptToken(value, secret) {
  const keyBytes = fromBase64(secret);
  if (keyBytes.length !== 32) throw new Error("SESSION_ENCRYPTION_KEY must decode to 32 bytes.");
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    textEncoder.encode(value),
  );
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  return base64Url(combined);
}

async function decryptToken(value, secret) {
  const keyBytes = fromBase64(secret);
  if (keyBytes.length !== 32) throw new Error("SESSION_ENCRYPTION_KEY must decode to 32 bytes.");
  const combined = fromBase64(value);
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: combined.slice(0, 12) },
    key,
    combined.slice(12),
  );
  return new TextDecoder().decode(decrypted);
}

function jsonResponse(request, env, data, status = 200) {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  if (origin === env.SITE_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", env.SITE_ORIGIN);
    headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    headers.set("Access-Control-Max-Age", "600");
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(request, env, message, status = 400) {
  return jsonResponse(request, env, { error: message }, status);
}

function getBearer(request) {
  const value = request.headers.get("Authorization") || "";
  const match = /^Bearer ([A-Za-z0-9_-]{40,64})$/u.exec(value);
  return match?.[1] || null;
}

function cookieValue(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  const entry = cookie.split(";").map((part) => part.trim()).find((part) =>
    part.startsWith(`${name}=`),
  );
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
}

function safeReturnPath(value, env) {
  try {
    const url = new URL(value || "/", env.SITE_ORIGIN);
    if (url.origin !== env.SITE_ORIGIN || !url.pathname.startsWith("/") || url.pathname.startsWith("//")) {
      return "/";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/";
  }
}

function redirectToSite(env, returnTo, result, sessionId) {
  const url = new URL(returnTo || "/", env.SITE_ORIGIN);
  url.searchParams.set("github", result);
  if (sessionId) url.hash = `session=${sessionId}`;
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.href,
      "Cache-Control": "no-store",
      "Set-Cookie": "oauth_state=; Path=/auth/callback; Secure; HttpOnly; SameSite=Lax; Max-Age=0",
    },
  });
}

function githubHeaders(token) {
  const headers = new Headers({
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "pascowl-editor",
  });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

async function githubRequest(url, token) {
  return fetch(url, { headers: githubHeaders(token) });
}

async function getRepository(env, token) {
  const response = await githubRequest(
    `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`,
    token,
  );
  if (!response.ok) return null;
  return response.json();
}

async function getSource(path, env, token, ref) {
  if (!isAllowedContentPath(path)) return { error: "Only Markdown files in Content/ can be edited.", status: 400 };
  const repository = await getRepository(env, token);
  if (!repository?.default_branch) return { error: "The repository could not be reached.", status: 502 };

  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const sourceRef = ref || repository.default_branch;
  const response = await githubRequest(
    `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}?ref=${encodeURIComponent(sourceRef)}`,
    token,
  );
  if (response.status === 404) return { error: "The Markdown source file was not found.", status: 404 };
  if (!response.ok) return { error: "GitHub could not return the Markdown source.", status: 502 };
  const file = await response.json();
  if (file.type !== "file" || typeof file.content !== "string" || typeof file.sha !== "string") {
    return { error: "GitHub returned an unsupported source file.", status: 502 };
  }
  const content = normalizeMarkdown(decodeBase64Utf8(file.content));
  if (textEncoder.encode(content).length > MAX_MARKDOWN_BYTES) {
    return { error: "This Markdown file is too large to edit in the browser.", status: 413 };
  }
  return { content, sha: file.sha, branch: sourceRef };
}

async function githubWrite(url, token, method, body) {
  const headers = githubHeaders(token);
  headers.set("Content-Type", "application/json");
  return fetch(url, { method, headers, body: JSON.stringify(body) });
}

async function getRepositoryTree(env, token, commitSha) {
  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`;
  const commitResponse = await githubRequest(`${apiRoot}/git/commits/${encodeURIComponent(commitSha)}`, token);
  if (!commitResponse.ok) return { error: "GitHub could not read the current repository commit.", status: 502 };
  const commit = await commitResponse.json();
  if (typeof commit.tree?.sha !== "string") {
    return { error: "GitHub returned an invalid repository tree.", status: 502 };
  }
  const treeResponse = await githubRequest(`${apiRoot}/git/trees/${encodeURIComponent(commit.tree.sha)}?recursive=1`, token);
  if (!treeResponse.ok) return { error: "GitHub could not list the repository files.", status: 502 };
  const tree = await treeResponse.json();
  if (tree.truncated || !Array.isArray(tree.tree)) {
    return { error: "The repository tree is too large to move safely.", status: 413 };
  }
  return { tree: tree.tree, baseTree: commit.tree.sha };
}

async function getGitBlobText(path, sha, env, token) {
  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`;
  const response = await githubRequest(`${apiRoot}/git/blobs/${encodeURIComponent(sha)}`, token);
  if (!response.ok) return { error: `GitHub could not read ${path}.`, status: 502 };
  const blob = await response.json();
  if (blob.encoding !== "base64" || typeof blob.content !== "string") {
    return { error: `GitHub returned an unsupported Markdown file: ${path}.`, status: 502 };
  }
  const content = normalizeMarkdown(decodeBase64Utf8(blob.content));
  if (textEncoder.encode(content).length > MAX_MARKDOWN_BYTES) {
    return { error: `${path} is too large to update links safely.`, status: 413 };
  }
  return { content };
}

function routeForContentPath(path) {
  const relative = path.slice("Content/".length)
    .replace(/(?:^|\/)(?:_index|index)\.md$/u, "")
    .replace(/\.md$/u, "")
    .replace(/^\/+|\/+$/gu, "")
    .toLowerCase();
  return `/${relative ? `${relative}/` : ""}`;
}

function rewriteLinkTarget(target, sourcePath, newSourcePath, oldRoute, newRoute, isFolderMove) {
  if (!target || target.startsWith("#") || target.startsWith("//") ||
      /^[a-z][a-z0-9+.-]*:/iu.test(target)) return target;
  try {
    const oldTarget = new URL(target, `https://pascowl.local${routeForContentPath(sourcePath)}`);
    let newPath = oldTarget.pathname;
    const oldRouteWithoutSlash = oldRoute.replace(/\/$/u, "");
    const targetMoved = newPath === oldRoute || newPath === oldRouteWithoutSlash ||
      (isFolderMove && newPath.startsWith(oldRoute));
    if (targetMoved) {
      if (newPath === oldRouteWithoutSlash) newPath = newRoute.replace(/\/$/u, "");
      else if (newPath.startsWith(oldRoute)) newPath = `${newRoute}${newPath.slice(oldRoute.length)}`;
      return `${newPath}${oldTarget.search}${oldTarget.hash}`;
    }
    if (sourcePath !== newSourcePath && !target.startsWith("/")) {
      return `${oldTarget.pathname}${oldTarget.search}${oldTarget.hash}`;
    }
    return target;
  } catch {
    return target;
  }
}

export function rewriteMarkdownLinks(content, sourcePath, newSourcePath, oldRoute, newRoute, isFolderMove = false) {
  const rewrite = (target) =>
    rewriteLinkTarget(target, sourcePath, newSourcePath, oldRoute, newRoute, isFolderMove);
  return content
    .replace(/(\]\(\s*)(<?)([^\s)>]+)(>?)(\s*(?:["'][^)]*?)?\))/gu,
      (match, prefix, open, target, close, suffix) => `${prefix}${open}${rewrite(target)}${close}${suffix}`)
    .replace(/^(\s*\[[^\]]+\]:\s*)(<?)(\S+?)(>?)(\s*(?:"[^"]*"|'[^']*'|\([^)]*\))?\s*)$/gmu,
      (match, prefix, open, target, close, suffix) => `${prefix}${open}${rewrite(target)}${close}${suffix}`)
    .replace(/(\{\{<\s*(?:relref|ref)\s+["'])([^"']+)(["'][^>]*>\})/gu,
      (match, prefix, target, suffix) => `${prefix}${rewrite(target)}${suffix}`)
    .replace(/(\bhref=["'])([^"']+)(["'])/gu,
      (match, prefix, target, suffix) => `${prefix}${rewrite(target)}${suffix}`);
}

async function readJson(request) {
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > MAX_JSON_BYTES) return null;
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function validMarkdown(content) {
  return typeof content === "string" && textEncoder.encode(content).length <= MAX_MARKDOWN_BYTES;
}

async function reserveDraftCreation(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipHash = await hash(`${env.SESSION_ENCRYPTION_KEY}:${ip}`);
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare("DELETE FROM draft_rate_limits WHERE day < ?").bind(day).run();
  const result = await env.DB.prepare(
    "INSERT INTO draft_rate_limits (day, ip_hash, request_count) VALUES (?, ?, 1) ON CONFLICT(day, ip_hash) DO UPDATE SET request_count = request_count + 1 WHERE request_count < 20",
  ).bind(day, ipHash).run();
  return result.meta.changes > 0;
}

async function createDraft(request, env) {
  const body = await readJson(request);
  if (!body || !isAllowedContentPath(body.path) || !validMarkdown(body.content)) {
    return errorResponse(request, env, "Invalid Markdown draft.", 400);
  }
  if (!await reserveDraftCreation(request, env)) {
    return errorResponse(request, env, "Draft creation limit reached for today. Your local draft is unchanged.", 429);
  }
  const source = await getSource(body.path, env);
  if (source.error) return errorResponse(request, env, source.error, source.status);
  if (source.content !== normalizeMarkdown(body.content)) {
    return jsonResponse(request, env, {
      error: "The published page is out of date. Reload it before editing.",
      latestContent: source.content,
    }, 409);
  }

  const token = randomToken();
  const tokenHash = await hash(token);
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO drafts (token_hash, path, content, base_sha, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(tokenHash, body.path, normalizeMarkdown(body.content), source.sha, now, now).run();
  return jsonResponse(request, env, { token, path: body.path, content: normalizeMarkdown(body.content), baseSha: source.sha }, 201);
}

async function findDraft(request, env, update) {
  const token = getBearer(request);
  if (!token) return errorResponse(request, env, "Draft recovery key is missing.", 401);
  const tokenHash = await hash(token);
  const draft = await env.DB.prepare(
    "SELECT path, content, base_sha, updated_at FROM drafts WHERE token_hash = ?",
  ).bind(tokenHash).first();
  if (!draft) return errorResponse(request, env, "Draft not found. Check the recovery link.", 404);

  if (!update) {
    return jsonResponse(request, env, {
      path: draft.path,
      content: draft.content,
      baseSha: draft.base_sha,
      updatedAt: draft.updated_at,
    });
  }

  const body = await readJson(request);
  if (!body || body.path !== draft.path || !validMarkdown(body.content)) {
    return errorResponse(request, env, "Invalid Markdown draft update.", 400);
  }
  const now = Date.now();
  await env.DB.prepare(
    "UPDATE drafts SET content = ?, updated_at = ? WHERE token_hash = ?",
  ).bind(normalizeMarkdown(body.content), now, tokenHash).run();
  return jsonResponse(request, env, { path: draft.path, baseSha: draft.base_sha, updatedAt: now });
}

async function getSession(request, env) {
  const sessionId = getBearer(request);
  if (!sessionId) return null;
  const sessionHash = await hash(sessionId);
  const session = await env.DB.prepare(
    "SELECT username, encrypted_token, expires_at FROM sessions WHERE session_hash = ?",
  ).bind(sessionHash).first();
  if (!session || session.expires_at <= Date.now()) {
    if (session) await env.DB.prepare("DELETE FROM sessions WHERE session_hash = ?").bind(sessionHash).run();
    return null;
  }
  return { sessionId, sessionHash, ...session, token: await decryptToken(session.encrypted_token, env.SESSION_ENCRYPTION_KEY) };
}

async function authStatus(request, env) {
  const session = await getSession(request, env);
  if (!session || session.username !== env.GITHUB_OWNER) {
    return errorResponse(request, env, "Sign in with the repository owner to save.", 401);
  }
  const userResponse = await githubRequest("https://api.github.com/user", session.token);
  if (!userResponse.ok) return errorResponse(request, env, "GitHub sign-in has expired. Sign in again.", 401);
  const user = await userResponse.json();
  if (user.login !== env.GITHUB_OWNER) return errorResponse(request, env, "Only the repository owner can save.", 403);
  return jsonResponse(request, env, { authenticated: true, username: user.login });
}

async function logout(request, env) {
  const sessionId = getBearer(request);
  if (sessionId) {
    await env.DB.prepare("DELETE FROM sessions WHERE session_hash = ?").bind(await hash(sessionId)).run();
  }
  return jsonResponse(request, env, { loggedOut: true });
}

async function commitDraft(request, env) {
  const session = await getSession(request, env);
  if (!session || session.username !== env.GITHUB_OWNER) {
    return errorResponse(request, env, "Sign in as the repository owner before saving.", 401);
  }
  const body = await readJson(request);
  if (!body || typeof body.draftToken !== "string") return errorResponse(request, env, "Draft key is missing.", 400);
  const draftHash = await hash(body.draftToken);
  const draft = await env.DB.prepare(
    "SELECT path, content, base_sha FROM drafts WHERE token_hash = ?",
  ).bind(draftHash).first();
  if (!draft || !isAllowedContentPath(draft.path)) return errorResponse(request, env, "Draft not found.", 404);

  const userResponse = await githubRequest("https://api.github.com/user", session.token);
  if (!userResponse.ok) return errorResponse(request, env, "GitHub sign-in has expired. Sign in again.", 401);
  const user = await userResponse.json();
  if (user.login !== env.GITHUB_OWNER) return errorResponse(request, env, "Only the repository owner can save.", 403);
  const repository = await getRepository(env, session.token);
  if (!repository?.permissions?.push) {
    return errorResponse(request, env, "GitHub no longer grants this app permission to update the repository.", 403);
  }

  const source = await getSource(draft.path, env, session.token);
  if (source.error) return errorResponse(request, env, source.error, source.status);
  if (source.sha !== draft.base_sha) {
    return errorResponse(request, env, "This note changed on GitHub after the draft began. Keep the draft and resolve the conflict before saving.", 409);
  }
  if (source.content === normalizeMarkdown(draft.content)) {
    return jsonResponse(request, env, { saved: true, unchanged: true, sha: source.sha });
  }

  const encodedPath = draft.path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}`,
    {
      method: "PUT",
      headers: new Headers({
        ...Object.fromEntries(githubHeaders(session.token)),
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({
        message: `Update note: ${draft.path.slice("Content/".length)}`,
        content: encodeBase64Utf8(normalizeMarkdown(draft.content)),
        sha: source.sha,
        branch: source.branch,
      }),
    },
  );
  if (!response.ok) {
    const status = response.status === 409 || response.status === 422 ? 409 : 502;
    return errorResponse(request, env, "GitHub rejected the save. Your draft is still available.", status);
  }
  const result = await response.json();
  const newSha = result.content?.sha;
  if (!newSha) return errorResponse(request, env, "GitHub accepted the save but did not return a file revision.", 502);
  await env.DB.prepare(
    "UPDATE drafts SET base_sha = ?, updated_at = ? WHERE token_hash = ?",
  ).bind(newSha, Date.now(), draftHash).run();
  return jsonResponse(request, env, {
    saved: true,
    sha: result.commit?.sha || newSha,
    fileSha: newSha,
    commitUrl: result.commit?.html_url || "",
  });
}

async function listContentTree(request, env) {
  const session = await getSession(request, env);
  if (!session || session.username !== env.GITHUB_OWNER) {
    return errorResponse(request, env, "Sign in as the repository owner to load the content tree.", 401);
  }
  const repository = await getRepository(env, session.token);
  if (!repository?.default_branch) return errorResponse(request, env, "The repository could not be reached.", 502);
  const encodedBranch = repository.default_branch.split("/").map(encodeURIComponent).join("/");
  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`;
  const refResponse = await githubRequest(`${apiRoot}/git/ref/heads/${encodedBranch}`, session.token);
  if (!refResponse.ok) return errorResponse(request, env, "GitHub could not read the repository branch.", 502);
  const ref = await refResponse.json();
  if (typeof ref.object?.sha !== "string") {
    return errorResponse(request, env, "GitHub returned an invalid repository branch.", 502);
  }
  const result = await getRepositoryTree(env, session.token, ref.object.sha);
  if (result.error) return errorResponse(request, env, result.error, result.status);
  const paths = new Set(["Content"]);
  for (const entry of result.tree) {
    if (typeof entry.path !== "string" || !entry.path.startsWith("Content/")) continue;
    if (entry.type === "tree") paths.add(entry.path);
    if (entry.type === "blob" && entry.path.endsWith(".md")) paths.add(entry.path);
  }
  return jsonResponse(request, env, { paths: [...paths] });
}

function movedContentPath(path, kind, sourcePath, sourceFolder, targetPath, targetFolder) {
  if (kind === "file") return path === sourcePath ? targetPath : path;
  return path.startsWith(`${sourceFolder}/`)
    ? `${targetFolder}${path.slice(sourceFolder.length)}`
    : path;
}

async function createEntry(request, env) {
  const session = await getSession(request, env);
  if (!session || session.username !== env.GITHUB_OWNER) {
    return errorResponse(request, env, "Sign in as the repository owner before saving entries.", 401);
  }
  const body = await readJson(request);
  if (!body || !isAllowedEntryPath(body.path) || !validMarkdown(body.content)) {
    return errorResponse(request, env, "Invalid Markdown entry.", 400);
  }

  const userResponse = await githubRequest("https://api.github.com/user", session.token);
  if (!userResponse.ok) return errorResponse(request, env, "GitHub sign-in has expired. Sign in again.", 401);
  const user = await userResponse.json();
  if (user.login !== env.GITHUB_OWNER) return errorResponse(request, env, "Only the repository owner can save.", 403);
  const repository = await getRepository(env, session.token);
  if (!repository?.permissions?.push) {
    return errorResponse(request, env, "GitHub no longer grants this app permission to update the repository.", 403);
  }

  const encodedPath = body.path.split("/").map(encodeURIComponent).join("/");
  const response = await githubWrite(
    `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}`,
    session.token,
    "PUT",
    {
      message: `Add quick entry: ${body.path.slice("Content/Entries/".length)}`,
      content: encodeBase64Utf8(normalizeMarkdown(body.content)),
      branch: repository.default_branch,
    },
  );
  if (!response.ok) {
    const status = response.status === 409 || response.status === 422 ? 409 : 502;
    return errorResponse(request, env, "GitHub could not create the entry. Check whether a file with that name already exists.", status);
  }
  const result = await response.json();
  if (typeof result.content?.sha !== "string") {
    return errorResponse(request, env, "GitHub accepted the entry but did not return a file revision.", 502);
  }
  return jsonResponse(request, env, {
    created: true,
    path: body.path,
    sha: result.commit?.sha || result.content.sha,
    fileSha: result.content.sha,
    commitUrl: result.commit?.html_url || "",
  }, 201);
}

async function moveDraft(request, env) {
  const session = await getSession(request, env);
  if (!session || session.username !== env.GITHUB_OWNER) {
    return errorResponse(request, env, "Sign in as the repository owner before moving a file.", 401);
  }
  const body = await readJson(request);
  if (!body || typeof body.draftToken !== "string" ||
      !["file", "folder"].includes(body.kind) || !isAllowedContentPath(body.targetPath)) {
    return errorResponse(request, env, "A valid draft key, move type, and destination Markdown path are required.", 400);
  }
  const kind = body.kind;
  const targetFolder = kind === "folder" ? body.targetPath.slice(0, -"/_index.md".length) : "";
  if (kind === "folder" && (!body.targetPath.endsWith("/_index.md") || !isAllowedContentFolder(targetFolder))) {
    return errorResponse(request, env, "Choose a valid destination outside the folder being moved.", 400);
  }
  const draftHash = await hash(body.draftToken);
  const draft = await env.DB.prepare(
    "SELECT path, content, base_sha FROM drafts WHERE token_hash = ?",
  ).bind(draftHash).first();
  if (!draft || !isAllowedContentPath(draft.path)) return errorResponse(request, env, "Draft not found.", 404);
  if (!validMarkdown(draft.content)) return errorResponse(request, env, "The draft is too large to move.", 413);
  const sourceFolder = kind === "folder" ? draft.path.slice(0, draft.path.lastIndexOf("/")) : "";
  if (kind === "folder" && (
    !isAllowedContentFolder(sourceFolder) || sourceFolder === "Content" ||
    targetFolder === sourceFolder || targetFolder.startsWith(`${sourceFolder}/`)
  )) {
    return errorResponse(request, env, "Choose a valid destination outside the folder being moved.", 400);
  }
  if (kind === "folder" && draft.path !== `${sourceFolder}/_index.md`) {
    return errorResponse(request, env, "Move a folder from its index page.", 400);
  }
  if (kind === "file" && draft.path === body.targetPath) {
    return errorResponse(request, env, "Choose a different destination folder.", 400);
  }

  const userResponse = await githubRequest("https://api.github.com/user", session.token);
  if (!userResponse.ok) return errorResponse(request, env, "GitHub sign-in has expired. Sign in again.", 401);
  const user = await userResponse.json();
  if (user.login !== env.GITHUB_OWNER) return errorResponse(request, env, "Only the repository owner can move files.", 403);
  const repository = await getRepository(env, session.token);
  if (!repository?.permissions?.push) {
    return errorResponse(request, env, "GitHub no longer grants this app permission to update the repository.", 403);
  }

  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`;
  const encodedBranch = repository.default_branch.split("/").map(encodeURIComponent).join("/");
  const refResponse = await githubRequest(`${apiRoot}/git/ref/heads/${encodedBranch}`, session.token);
  if (!refResponse.ok) return errorResponse(request, env, "GitHub could not read the repository branch.", 502);
  const ref = await refResponse.json();
  const headSha = ref.object?.sha;
  if (typeof headSha !== "string") return errorResponse(request, env, "GitHub returned an invalid repository branch.", 502);

  const repositoryTree = await getRepositoryTree(env, session.token, headSha);
  if (repositoryTree.error) {
    return errorResponse(request, env, repositoryTree.error, repositoryTree.status);
  }
  const entries = repositoryTree.tree.filter((entry) =>
    typeof entry.path === "string" && entry.path.startsWith("Content/"),
  );
  const sourceFiles = kind === "folder"
    ? entries.filter((entry) => entry.type === "blob" && entry.path.startsWith(`${sourceFolder}/`))
    : entries.filter((entry) => entry.type === "blob" && entry.path === draft.path);
  if (sourceFiles.length > 1_000) {
    return errorResponse(request, env, "This folder contains too many files to move in one operation.", 413);
  }
  if (!sourceFiles.some((entry) => entry.path === draft.path)) {
    return errorResponse(request, env, "The current Markdown file is missing from the repository.", 409);
  }
  if (kind === "folder" && !sourceFiles.some((entry) => entry.path === `${sourceFolder}/_index.md`)) {
    return errorResponse(request, env, "The folder index file was not found.", 409);
  }
  const destinationExists = kind === "folder"
    ? entries.some((entry) => entry.path === targetFolder || entry.path.startsWith(`${targetFolder}/`))
    : entries.some((entry) => entry.path === body.targetPath);
  if (destinationExists) {
    return errorResponse(request, env, "A file or folder already exists at that destination.", 409);
  }
  const targetParts = body.targetPath.split("/");
  const parentIsFile = targetParts.slice(1, -1).some((_, index) =>
    entries.some((entry) => entry.type === "blob" && entry.path === targetParts.slice(0, index + 2).join("/")),
  );
  if (parentIsFile) return errorResponse(request, env, "A destination parent is a Markdown file.", 409);

  const source = await getSource(draft.path, env, session.token, headSha);
  if (source.error) return errorResponse(request, env, source.error, source.status);
  if (source.sha !== draft.base_sha) {
    return errorResponse(request, env, "This note changed on GitHub after the draft began. Keep the draft and resolve the conflict before moving.", 409);
  }
  if (sourceFiles.find((entry) => entry.path === draft.path)?.sha !== source.sha) {
    return errorResponse(request, env, "The repository changed while preparing the move. Reload and try again.", 409);
  }

  const markdownFiles = entries.filter((entry) => entry.type === "blob" && entry.path.endsWith(".md"));
  const totalMarkdownBytes = markdownFiles.reduce((sum, entry) => sum + (Number(entry.size) || 0), 0);
  if (markdownFiles.length > 200 || totalMarkdownBytes > 8_000_000) {
    return errorResponse(request, env, "The repository has too many Markdown files to safely update links in one move.", 413);
  }

  const sourceContents = new Map();
  const readResults = await Promise.all(markdownFiles.map(async (entry) => {
    if (entry.path === draft.path) return { path: entry.path, content: source.content };
    const result = await getGitBlobText(entry.path, entry.sha, env, session.token);
    return { path: entry.path, ...result };
  }));
  const readError = readResults.find((result) => result.error);
  if (readError) return errorResponse(request, env, readError.error, readError.status);
  for (const result of readResults) sourceContents.set(result.path, result.content);

  const oldRoute = routeForContentPath(kind === "folder" ? `${sourceFolder}/_index.md` : draft.path);
  const newRoute = routeForContentPath(body.targetPath);
  const movedPaths = new Map(sourceFiles.map((entry) => [
    entry.path,
    movedContentPath(entry.path, kind, draft.path, sourceFolder, body.targetPath, targetFolder),
  ]));
  const movedDestinationPaths = new Set(movedPaths.values());
  const contentByPath = new Map();
  for (const entry of markdownFiles) {
    const nextPath = movedPaths.get(entry.path) || entry.path;
    const content = entry.path === draft.path ? normalizeMarkdown(draft.content) : sourceContents.get(entry.path);
    contentByPath.set(nextPath, rewriteMarkdownLinks(
      content,
      entry.path,
      nextPath,
      oldRoute,
      newRoute,
      kind === "folder",
    ));
  }

  const blobContentByPath = new Map();
  const shaByNewPath = new Map();
  for (const entry of sourceFiles) {
    const nextPath = movedPaths.get(entry.path);
    const rewritten = entry.type === "blob" && entry.path.endsWith(".md")
      ? contentByPath.get(nextPath)
      : null;
    const original = entry.path === draft.path ? source.content : sourceContents.get(entry.path);
    if (rewritten !== null && rewritten !== original) blobContentByPath.set(nextPath, rewritten);
    else shaByNewPath.set(nextPath, entry.sha);
  }
  for (const entry of markdownFiles) {
    if (movedPaths.has(entry.path)) continue;
    const rewritten = contentByPath.get(entry.path);
    if (rewritten !== sourceContents.get(entry.path)) blobContentByPath.set(entry.path, rewritten);
  }

  const blobResults = await Promise.all([...blobContentByPath].map(async ([path, content]) => {
    const response = await githubWrite(`${apiRoot}/git/blobs`, session.token, "POST", {
      content,
      encoding: "utf-8",
    });
    if (!response.ok) return { path, error: "GitHub could not prepare the moved Markdown files.", status: 502 };
    const blob = await response.json();
    return typeof blob.sha === "string"
      ? { path, sha: blob.sha }
      : { path, error: "GitHub did not return a Markdown file revision.", status: 502 };
  }));
  const blobError = blobResults.find((result) => result.error);
  if (blobError) return errorResponse(request, env, blobError.error, blobError.status);
  for (const result of blobResults) {
    shaByNewPath.set(result.path, result.sha);
  }

  const treeChanges = [];
  for (const entry of sourceFiles) {
    const nextPath = movedPaths.get(entry.path);
    treeChanges.push({ path: entry.path, mode: entry.mode, type: "blob", sha: null });
    treeChanges.push({ path: nextPath, mode: entry.mode, type: "blob", sha: shaByNewPath.get(nextPath) });
  }
  for (const path of blobContentByPath.keys()) {
    if (movedPaths.has(path) || movedDestinationPaths.has(path)) continue;
    const entry = markdownFiles.find((item) => item.path === path);
    treeChanges.push({ path, mode: entry.mode, type: "blob", sha: shaByNewPath.get(path) });
  }

  const treeResponse = await githubWrite(`${apiRoot}/git/trees`, session.token, "POST", {
    base_tree: repositoryTree.baseTree,
    tree: treeChanges,
  });
  if (!treeResponse.ok) return errorResponse(request, env, "GitHub could not prepare the file move and link updates.", 502);
  const tree = await treeResponse.json();
  if (typeof tree.sha !== "string") return errorResponse(request, env, "GitHub did not return the moved repository tree.", 502);

  const commitResponse = await githubWrite(`${apiRoot}/git/commits`, session.token, "POST", {
    message: `Move ${kind}: ${draft.path.slice("Content/".length)} to ${body.targetPath.slice("Content/".length)}`,
    tree: tree.sha,
    parents: [headSha],
  });
  if (!commitResponse.ok) return errorResponse(request, env, "GitHub could not create the file move commit.", 502);
  const commit = await commitResponse.json();
  if (typeof commit.sha !== "string") return errorResponse(request, env, "GitHub did not return the move commit.", 502);

  const updateResponse = await githubWrite(
    `${apiRoot}/git/refs/heads/${encodedBranch}`,
    session.token,
    "PATCH",
    { sha: commit.sha, force: false },
  );
  if (!updateResponse.ok) {
    const status = updateResponse.status === 409 || updateResponse.status === 422 ? 409 : 502;
    return errorResponse(request, env, "The repository changed during the move. Reload the note and try again.", status);
  }

  const draftRows = kind === "folder"
    ? await env.DB.prepare(
      "SELECT token_hash, path FROM drafts WHERE path = ? OR substr(path, 1, ?) = ?",
    ).bind(draft.path, `${sourceFolder}/`.length, `${sourceFolder}/`).all()
    : await env.DB.prepare(
      "SELECT token_hash, path FROM drafts WHERE path = ?",
    ).bind(draft.path).all();
  for (const row of draftRows.results || []) {
    const nextPath = movedPaths.get(row.path);
    const nextSha = nextPath && shaByNewPath.get(nextPath);
    if (!nextPath || !nextSha) continue;
    await env.DB.prepare(
      "UPDATE drafts SET path = ?, base_sha = ?, updated_at = ? WHERE token_hash = ?",
    ).bind(nextPath, nextSha, Date.now(), row.token_hash).run();
  }
  const fileSha = shaByNewPath.get(body.targetPath);
  if (!fileSha) return errorResponse(request, env, "The move committed but the current file revision could not be identified.", 502);
  return jsonResponse(request, env, {
    moved: true,
    path: body.targetPath,
    fileSha,
    commitUrl: commit.html_url || "",
  });
}

async function trashDraft(request, env) {
  const session = await getSession(request, env);
  if (!session || session.username !== env.GITHUB_OWNER) {
    return errorResponse(request, env, "Sign in as the repository owner before moving a note to Trash.", 401);
  }
  const body = await readJson(request);
  if (!body || typeof body.draftToken !== "string") {
    return errorResponse(request, env, "The current draft key is missing.", 400);
  }
  const draftHash = await hash(body.draftToken);
  const draft = await env.DB.prepare(
    "SELECT path, content, base_sha FROM drafts WHERE token_hash = ?",
  ).bind(draftHash).first();
  if (!draft || !isAllowedContentPath(draft.path)) {
    return errorResponse(request, env, "Draft not found.", 404);
  }

  const userResponse = await githubRequest("https://api.github.com/user", session.token);
  if (!userResponse.ok) return errorResponse(request, env, "GitHub sign-in has expired. Sign in again.", 401);
  const user = await userResponse.json();
  if (user.login !== env.GITHUB_OWNER) return errorResponse(request, env, "Only the repository owner can move files to Trash.", 403);
  const repository = await getRepository(env, session.token);
  if (!repository?.permissions?.push) {
    return errorResponse(request, env, "GitHub no longer grants this app permission to update the repository.", 403);
  }

  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`;
  const encodedBranch = repository.default_branch.split("/").map(encodeURIComponent).join("/");
  const refResponse = await githubRequest(`${apiRoot}/git/ref/heads/${encodedBranch}`, session.token);
  if (!refResponse.ok) return errorResponse(request, env, "GitHub could not read the repository branch.", 502);
  const ref = await refResponse.json();
  const headSha = ref.object?.sha;
  if (typeof headSha !== "string") return errorResponse(request, env, "GitHub returned an invalid repository branch.", 502);

  const repositoryTree = await getRepositoryTree(env, session.token, headSha);
  if (repositoryTree.error) {
    return errorResponse(request, env, repositoryTree.error, repositoryTree.status);
  }
  const sourceEntry = repositoryTree.tree.find((entry) => entry.type === "blob" && entry.path === draft.path);
  if (!sourceEntry) return errorResponse(request, env, "The current Markdown file is missing from the repository.", 404);
  const source = await getSource(draft.path, env, session.token, headSha);
  if (source.error) return errorResponse(request, env, source.error, source.status);
  if (source.sha !== draft.base_sha || sourceEntry.sha !== source.sha) {
    return errorResponse(request, env, "This note changed on GitHub after the draft began. Reload before moving it to Trash.", 409);
  }

  const trashedAt = Date.now();
  const destination = trashPathFor(draft.path, trashedAt);
  if (!destination) return errorResponse(request, env, "This note cannot be moved to Trash.", 400);
  if (repositoryTree.tree.some((entry) => entry.path === destination || entry.path.startsWith(`${destination}/`))) {
    return errorResponse(request, env, "The Trash destination already exists. Try again.", 409);
  }
  const treeResponse = await githubWrite(`${apiRoot}/git/trees`, session.token, "POST", {
    base_tree: repositoryTree.baseTree,
    tree: [
      { path: draft.path, mode: sourceEntry.mode, type: "blob", sha: null },
      { path: destination, mode: sourceEntry.mode, type: "blob", sha: source.sha },
    ],
  });
  if (!treeResponse.ok) return errorResponse(request, env, "GitHub could not prepare the Trash move.", 502);
  const tree = await treeResponse.json();
  if (typeof tree.sha !== "string") return errorResponse(request, env, "GitHub returned an invalid Trash tree.", 502);

  const commitResponse = await githubWrite(`${apiRoot}/git/commits`, session.token, "POST", {
    message: `Move to Trash: ${draft.path.slice("Content/".length)}`,
    tree: tree.sha,
    parents: [headSha],
  });
  if (!commitResponse.ok) return errorResponse(request, env, "GitHub could not create the Trash commit.", 502);
  const commit = await commitResponse.json();
  if (typeof commit.sha !== "string") return errorResponse(request, env, "GitHub did not return the Trash commit.", 502);

  const updateResponse = await githubWrite(
    `${apiRoot}/git/refs/heads/${encodedBranch}`,
    session.token,
    "PATCH",
    { sha: commit.sha, force: false },
  );
  if (!updateResponse.ok) {
    const status = updateResponse.status === 409 || updateResponse.status === 422 ? 409 : 502;
    return errorResponse(request, env, "The repository changed during the Trash move. Reload and try again.", status);
  }

  await env.DB.prepare("DELETE FROM drafts WHERE path = ?").bind(draft.path).run();
  return jsonResponse(request, env, {
    trashed: true,
    path: draft.path,
    destination,
    trashedAt,
    commitUrl: commit.html_url || "",
  });
}

async function startLogin(request, env) {
  const url = new URL(request.url);
  const state = randomToken();
  const returnTo = safeReturnPath(url.searchParams.get("return"), env);
  await env.DB.prepare(
    "INSERT INTO oauth_states (state, return_to, expires_at) VALUES (?, ?, ?)",
  ).bind(state, returnTo, Date.now() + 10 * 60 * 1000).run();
  const authorization = new URL("https://github.com/login/oauth/authorize");
  authorization.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
  authorization.searchParams.set("redirect_uri", env.GITHUB_CALLBACK_URL);
  authorization.searchParams.set("state", state);
  authorization.searchParams.set("allow_signup", "false");
  return new Response(null, {
    status: 302,
    headers: {
      Location: authorization.href,
      "Cache-Control": "no-store",
      "Set-Cookie": `oauth_state=${encodeURIComponent(state)}; Path=/auth/callback; Secure; HttpOnly; SameSite=Lax; Max-Age=600`,
    },
  });
}

async function finishLogin(request, env) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") || "";
  const stateCookie = cookieValue(request, "oauth_state");
  const saved = state && state === stateCookie
    ? await env.DB.prepare("SELECT return_to, expires_at FROM oauth_states WHERE state = ?").bind(state).first()
    : null;
  if (state) await env.DB.prepare("DELETE FROM oauth_states WHERE state = ?").bind(state).run();
  const returnTo = saved?.return_to || "/";
  if (!saved || saved.expires_at <= Date.now()) return redirectToSite(env, returnTo, "failed");
  if (url.searchParams.has("error")) return redirectToSite(env, returnTo, "denied");

  const code = url.searchParams.get("code");
  if (!code || !env.GITHUB_CLIENT_SECRET || !env.SESSION_ENCRYPTION_KEY) {
    return redirectToSite(env, returnTo, "failed");
  }
  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: env.GITHUB_CALLBACK_URL,
    }),
  });
  if (!tokenResponse.ok) return redirectToSite(env, returnTo, "failed");
  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) return redirectToSite(env, returnTo, "failed");

  const userResponse = await githubRequest("https://api.github.com/user", tokenData.access_token);
  if (!userResponse.ok) return redirectToSite(env, returnTo, "failed");
  const user = await userResponse.json();
  if (user.login !== env.GITHUB_OWNER) return redirectToSite(env, returnTo, "denied");

  const repository = await getRepository(env, tokenData.access_token);
  if (!repository?.permissions?.push) return redirectToSite(env, returnTo, "denied");

  const sessionId = randomToken();
  const sessionHash = await hash(sessionId);
  const expiresAt = Date.now() + Math.min(
    Math.max(Number(tokenData.expires_in || 3600) * 1000, 60_000),
    SESSION_TTL_MS,
  );
  const encryptedToken = await encryptToken(tokenData.access_token, env.SESSION_ENCRYPTION_KEY);
  await env.DB.prepare(
    "INSERT INTO sessions (session_hash, username, encrypted_token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(sessionHash, user.login, encryptedToken, expiresAt, Date.now()).run();
  return redirectToSite(env, returnTo, "connected", sessionId);
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    if (request.headers.get("Origin") !== env.SITE_ORIGIN) {
      return errorResponse(request, env, "Origin not allowed.", 403);
    }
    const response = jsonResponse(request, env, {}, 200);
    return new Response(null, { status: 204, headers: response.headers });
  }
  if (request.headers.get("Origin") !== env.SITE_ORIGIN) {
    return errorResponse(request, env, "Origin not allowed.", 403);
  }

  if (url.pathname === "/api/source" && request.method === "GET") {
    const source = await getSource(url.searchParams.get("path"), env);
    return source.error
      ? errorResponse(request, env, source.error, source.status)
      : jsonResponse(request, env, { path: url.searchParams.get("path"), content: source.content, baseSha: source.sha });
  }
  if (url.pathname === "/api/tree" && request.method === "GET") return listContentTree(request, env);
  if (url.pathname === "/api/draft" && request.method === "POST") return createDraft(request, env);
  if (url.pathname === "/api/draft" && request.method === "GET") return findDraft(request, env, false);
  if (url.pathname === "/api/draft" && request.method === "PUT") return findDraft(request, env, true);
  if (url.pathname === "/api/auth/status" && request.method === "GET") return authStatus(request, env);
  if (url.pathname === "/api/auth/logout" && request.method === "POST") return logout(request, env);
  if (url.pathname === "/api/commit" && request.method === "POST") return commitDraft(request, env);
  if (url.pathname === "/api/entries" && request.method === "POST") return createEntry(request, env);
  if (url.pathname === "/api/move" && request.method === "POST") return moveDraft(request, env);
  if (url.pathname === "/api/trash" && request.method === "POST") return trashDraft(request, env);
  return errorResponse(request, env, "Not found.", 404);
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if (url.pathname === "/auth/login" && request.method === "GET") return await startLogin(request, env);
      if (url.pathname === "/auth/callback" && request.method === "GET") return await finishLogin(request, env);
      if (url.pathname.startsWith("/api/")) return await handleApi(request, env);
      return new Response("Not found.", { status: 404 });
    } catch (error) {
      console.error("Editor worker request failed:", error);
      const isApi = new URL(request.url).pathname.startsWith("/api/");
      return isApi
        ? errorResponse(request, env, "The editor service could not complete the request.", 500)
        : new Response("The editor service could not complete the request.", { status: 500 });
    }
  },
};
