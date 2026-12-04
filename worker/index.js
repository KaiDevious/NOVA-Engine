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
  try {
    target = new URL(rawUrl);
  } catch {
    return { valid: false, allowed: false, reason: "invalid_url" };
  }

  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return { valid: true, allowed: false, reason: "unsupported_protocol" };
  }

  const hostname = target.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    /^\d+\.\d+\.\d+\.\d+$/.test(hostname) ||
    hostname.includes(":")
  ) {
    return { valid: true, allowed: false, reason: "private_or_local_destination" };
  }

  const allowed = allowedHosts.has(hostname);
  return {
    valid: true,
    allowed,
    hostname,
    reason: allowed ? "allowed" : "destination_not_allowlisted"
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigin = env.NOVA_FRONTEND_ORIGIN || "https://kaidevious.github.io";
    const cors = origin === allowedOrigin
      ? {
          "access-control-allow-origin": allowedOrigin,
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type, authorization",
          "vary": "Origin"
        }
      : {};

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        name: "NOVA Engine",
        status: "online",
        version: "0.1.0",
        browserRendering: "not_configured",
        wispTransport: "not_configured"
      }, 200, cors);
    }

    if (request.method === "POST" && url.pathname === "/api/policy/check") {
      const raw = await request.text();
      if (raw.length > 8192) return json({ error: "request_too_large" }, 413, cors);

      let body;
      try {
        body = JSON.parse(raw || "{}");
      } catch {
        return json({ error: "invalid_json" }, 400, cors);
      }

      if (typeof body.url !== "string") {
        return json({ error: "url_required" }, 400, cors);
      }

      const hosts = new Set(
        (env.NOVA_ALLOWED_HOSTS || "")
          .split(",")
          .map((host) => host.trim().toLowerCase())
          .filter(Boolean)
      );
      const result = policyCheck(body.url, hosts);
      return json(result, result.valid ? 200 : 400, cors);
    }

    return json({ error: "not_found" }, 404, cors);
  }
};
