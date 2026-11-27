const textEncoder = new TextEncoder();
const MAX_MARKDOWN_BYTES = 250_000;
const MAX_JSON_BYTES = MAX_MARKDOWN_BYTES * 2 + 4096;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function isAllowedContentPath(path) {
  if (typeof path !== "string" || path.length > 240 || !path.startsWith("content/")) {
    return false;
  }
  if (!path.endsWith(".md") || path.includes("\\") || path.includes("\0")) return false;
  return path.split("/").every((part) =>
    part !== "" && part !== "." && part !== ".." && /^[\p{L}\p{N}_. -]+$/u.test(part),
  );
}

export function normalizeMarkdown(content) {
  return content.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n");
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

async function getSource(path, env, token) {
  if (!isAllowedContentPath(path)) return { error: "Only Markdown files in content/ can be edited.", status: 400 };
  const repository = await getRepository(env, token);
  if (!repository?.default_branch) return { error: "The repository could not be reached.", status: 502 };

  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await githubRequest(
    `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}?ref=${encodeURIComponent(repository.default_branch)}`,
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
  return { content, sha: file.sha, branch: repository.default_branch };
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
        message: `Update note: ${draft.path.slice("content/".length)}`,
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
  if (url.pathname === "/api/draft" && request.method === "POST") return createDraft(request, env);
  if (url.pathname === "/api/draft" && request.method === "GET") return findDraft(request, env, false);
  if (url.pathname === "/api/draft" && request.method === "PUT") return findDraft(request, env, true);
  if (url.pathname === "/api/auth/status" && request.method === "GET") return authStatus(request, env);
  if (url.pathname === "/api/auth/logout" && request.method === "POST") return logout(request, env);
  if (url.pathname === "/api/commit" && request.method === "POST") return commitDraft(request, env);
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
