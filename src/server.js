import http from "node:http";

const PORT = Number(process.env.PORT || 8787);
const allowedHosts = new Set(
  (process.env.NOVA_ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

function isAllowedDestination(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, allowed: false, reason: "invalid_url" };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: true, allowed: false, reason: "unsupported_protocol" };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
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

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  // CORS is intentionally not opened to arbitrary origins. Configure the NOVA
  // frontend origin at deployment time before enabling browser-based calls.
  if (origin && origin === process.env.NOVA_FRONTEND_ORIGIN) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("vary", "Origin");
    res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
    res.setHeader("access-control-allow-headers", "content-type, authorization");
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const pathname = new URL(req.url, "http://localhost").pathname;

  if (req.method === "GET" && pathname === "/health") {
    return sendJson(res, 200, {
      name: "NOVA Engine",
      status: "online",
      version: "0.1.0",
      browserRendering: "not_configured"
    });
  }

  if (req.method === "POST" && pathname === "/api/policy/check") {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 8192) {
        return sendJson(res, 413, { error: "request_too_large" });
      }
    }

    let body;
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      return sendJson(res, 400, { error: "invalid_json" });
    }

    if (typeof body.url !== "string") {
      return sendJson(res, 400, { error: "url_required" });
    }

    const result = isAllowedDestination(body.url);
    return sendJson(res, result.valid ? 200 : 400, result);
  }

  return sendJson(res, 404, { error: "not_found" });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`NOVA Engine listening on port ${PORT}`);
});
