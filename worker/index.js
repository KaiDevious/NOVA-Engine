const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers
    }
  });

function policyCheck(rawUrl, allowedHosts) {
  let target;
  try { target = new URL(rawUrl); }
  catch { return { valid: false, allowed: false, reason: "invalid_url" }; }

  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return { valid: true, allowed: false, reason: "unsupported_protocol" };
  }

  const hostname = target.hostname.toLowerCase();
  if (
    hostname === "localhost" || hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") || hostname.endsWith(".internal") ||
    /^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(hostname) ||
    hostname.includes(":")
  ) {
    return { valid: true, allowed: false, reason: "private_or_local_destination" };
  }

  const allowed = allowedHosts.has(hostname);
  return { valid: true, allowed, hostname, reason: allowed ? "allowed" : "destination_not_allowlisted" };
}

function authorized(request, env) {
  const expected = env.NOVA_SESSION_KEY;
  const supplied = request.headers.get("Authorization") || "";
  return Boolean(expected && supplied === `Bearer ${expected}`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigin = env.NOVA_FRONTEND_ORIGIN || "https://kaidevious.github.io";
    const cors = origin === allowedOrigin ? {
      "access-control-allow-origin": allowedOrigin,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-max-age": "86400",
      "vary": "Origin"
    } : {};

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        name: "NOVA Engine",
        status: "online",
        version: "0.2.2",
        browserRendering: env.BROWSER ? "configured" : "not_configured",
        browserTest: "restricted_to_nova_site"
      }, 200, cors);
    }

    // Safe runtime diagnostic: reports binding presence and method availability only.
    // It never returns credentials, session IDs, browser data, or provider responses.
    if (request.method === "GET" && url.pathname === "/diagnostics/browser") {
      const browser = env.BROWSER;
      return json({
        name: "NOVA Engine Browser Run diagnostic",
        version: "0.2.2",
        sessionKeyConfigured: Boolean(env.NOVA_SESSION_KEY),
        bindingPresent: Boolean(browser),
        bindingType: typeof browser,
        acquireAvailable: typeof browser?.acquire === "function",
        getLiveViewAvailable: typeof browser?.getLiveView === "function",
        closeSessionAvailable: typeof browser?.closeSession === "function",
        devtoolsAvailable: typeof browser?.devtools === "object" && browser.devtools !== null,
        newTargetAvailable: typeof browser?.devtools?.newTarget === "function"
      }, 200, cors);
    }

    if (request.method === "POST" && url.pathname === "/api/session/start") {
      if (!authorized(request, env)) return json({ error: "unauthorized" }, 401, cors);
      if (!env.BROWSER) return json({ error: "browser_binding_not_configured" }, 503, cors);

      let session;
      try {
        session = await env.BROWSER.acquire({
          keepAlive: 600000,
          targets: true,
          liveViewUrlExpiresInMs: 300000,
          guardrails: { allowedDomains: ["kaidevious.github.io", "nova-api.kssteele89.workers.dev", "nova-engine.kssteele89.workers.dev"] }
        });
        const target = await env.BROWSER.devtools.newTarget(
          session.sessionId,
          "https://kaidevious.github.io/NOVA-OS/"
        );
        const liveView = await env.BROWSER.getLiveView(session.sessionId, {
          targetId: target.id,
          mode: "tab",
          expiresInMs: 300000
        });
        return json({
          status: "started",
          sessionId: session.sessionId,
          url: "https://kaidevious.github.io/NOVA-OS/",
          liveViewUrl: liveView.devtoolsFrontendUrl,
          expiresInMs: 300000,
          keepAliveMs: 600000
        }, 201, cors);
      } catch (error) {
        if (session?.sessionId) {
          try { await env.BROWSER.closeSession(session.sessionId); } catch {}
        }
        return json({ error: "browser_session_start_failed", detail: String(error?.message || error) }, 502, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/session/close") {
      if (!authorized(request, env)) return json({ error: "unauthorized" }, 401, cors);
      if (!env.BROWSER) return json({ error: "browser_binding_not_configured" }, 503, cors);
      let body;
      try { body = await request.json(); }
      catch { return json({ error: "invalid_json" }, 400, cors); }
      if (typeof body.sessionId !== "string" || !/^[a-f0-9-]{20,50}$/i.test(body.sessionId)) {
        return json({ error: "valid_session_id_required" }, 400, cors);
      }
      try {
        const result = await env.BROWSER.closeSession(body.sessionId);
        return json({ status: result }, 200, cors);
      } catch {
        return json({ error: "session_close_failed" }, 502, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/policy/check") {
      if (!authorized(request, env)) return json({ error: "unauthorized" }, 401, cors);
      const raw = await request.text();
      if (raw.length > 8192) return json({ error: "request_too_large" }, 413, cors);
      let body;
      try { body = JSON.parse(raw || "{}"); }
      catch { return json({ error: "invalid_json" }, 400, cors); }
      if (typeof body.url !== "string") return json({ error: "url_required" }, 400, cors);
      const hosts = new Set((env.NOVA_ALLOWED_HOSTS || "")
        .split(",").map(host => host.trim().toLowerCase()).filter(Boolean));
      const result = policyCheck(body.url, hosts);
      return json(result, result.valid ? 200 : 400, cors);
    }

    return json({ error: "not_found" }, 404, cors);
  }
};
