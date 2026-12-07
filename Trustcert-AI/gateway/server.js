const express = require("express");

const app = express();

function getBackendBaseUrl() {
  const raw = process.env.BACKEND_URL || "http://127.0.0.1:5000";
  return raw.endsWith("/") ? raw : `${raw}/`;
}

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

app.all("*", async (req, res) => {
  try {
    const requestPath = (req.originalUrl || "/api").replace(/^\/+/, "");
    const targetUrl = new URL(requestPath, getBackendBaseUrl());

    const forwardHeaders = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      const lower = key.toLowerCase();
      if (
        ["host", "connection", "content-length", "transfer-encoding", "accept-encoding"].includes(
          lower
        )
      ) {
        continue;
      }
      forwardHeaders.set(key, Array.isArray(value) ? value.join(", ") : value);
    }

    if (process.env.INTERNAL_API_KEY) {
      forwardHeaders.set("x-internal-api-key", process.env.INTERNAL_API_KEY);
    }

    const publicHost = req.headers["x-forwarded-host"] || req.headers.host;
    if (publicHost && !forwardHeaders.has("x-forwarded-host")) {
      forwardHeaders.set("x-forwarded-host", Array.isArray(publicHost) ? publicHost[0] : publicHost);
    }

    const method = (req.method || "GET").toUpperCase();
    const hasBody = method !== "GET" && method !== "HEAD";
    let body;
    if (hasBody) {
      const rawBody = await readRawBody(req);
      body = rawBody.length > 0 ? rawBody : undefined;
    }

    const upstream = await fetch(targetUrl, {
      method,
      headers: forwardHeaders,
      body,
    });

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (["content-encoding", "content-length", "transfer-encoding", "connection"].includes(lower)) {
        return;
      }
      res.setHeader(key, value);
    });

    const responseBuffer = Buffer.from(await upstream.arrayBuffer());
    return res.send(responseBuffer);
  } catch (err) {
    console.error("Gateway proxy error:", err.message);
    return res.status(502).json({ error: "Unable to reach internal backend service" });
  }
});

const PORT = process.env.PORT || 4000;
if (require.main === module) {
  app.listen(PORT, () => console.log("Gateway running on http://localhost:" + PORT));
}

module.exports = app;
