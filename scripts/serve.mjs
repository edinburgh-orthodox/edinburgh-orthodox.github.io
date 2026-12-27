#!/usr/bin/env node
// Tiny static server for the MiniSearch prototype preview. Replaces
// `pagefind --serve` while Pagefind is not part of this branch's build.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const root = resolve(process.argv[2] || "edinburgh-orthodox/public");
const port = Number(process.argv[3] || 1414);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Cache-Control": "no-store", ...headers });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    let file = resolve(root, "." + pathname);

    if (file !== root && !file.startsWith(root + sep)) {
      send(res, 403, "Forbidden");
      return;
    }

    let info = await stat(file).catch(() => null);

    if (info?.isDirectory()) {
      if (!pathname.endsWith("/")) {
        send(res, 301, "", { Location: `${pathname}/${url.search}` });
        return;
      }
      file = join(file, "index.html");
      info = await stat(file).catch(() => null);
    }

    if (!info?.isFile()) {
      send(res, 404, "Not found");
      return;
    }

    const data = await readFile(file);
    const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
    send(res, 200, data, { "Content-Type": type });
  } catch {
    send(res, 500, "Server error");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving ${root} at http://localhost:${port}/`);
});
