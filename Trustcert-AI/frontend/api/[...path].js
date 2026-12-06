export const config = {
  api: {
    bodyParser: false,
  },
};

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

export default async function handler(req, res) {
  try {
    const requestPath = (req.url || "/api").replace(/^\/+/, "");
    const targetUrl = new URL(requestPath, getBackendBaseUrl());

    const forwardHeaders = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      const lower = key.toLowerCase();
      if (["host", "connection", "content-length", "transfer-encoding"].includes(lower)) {
        continue;
      }
      forwardHeaders.set(key, Array.isArray(value) ? value.join(", ") : value);
    }

    if (process.env.INTERNAL_API_KEY) {
      forwardHeaders.set("x-internal-api-key", process.env.INTERNAL_API_KEY);
    }

    const method = (req.method || "GET").toUpperCase();
    const hasBody = method !== "GET" && method !== "HEAD";
    const body = hasBody ? await readRawBody(req) : undefined;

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
    console.error("Frontend API proxy error:", err);
    return res.status(502).json({ error: "Unable to reach internal backend service" });
  }
}
