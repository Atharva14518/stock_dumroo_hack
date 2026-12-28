// Small dependency-free local counterpart to the two Vercel functions.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import research from "../api/research.mjs";
import news from "../api/news.mjs";
import search from "../api/search.mjs";
const root = fileURLToPath(new URL("../public/", import.meta.url));
const types = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".csv": "text/csv",
  ".md": "text/plain",
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const handler = {
        "/api/news": news,
        "/api/research": research,
        "/api/search": search,
      }[url.pathname];
      if (typeof handler === "function") {
        req.query = Object.fromEntries(url.searchParams);
        res.status = (n) => {
          res.statusCode = n;
          return res;
        };
        res.json = (data) => {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
        };
        return await handler(req, res);
      }
      const filename = path.resolve(
        root,
        "." +
          decodeURIComponent(
            url.pathname === "/" ? "/index.html" : url.pathname,
          ),
      );
      if (!filename.startsWith(root)) throw Error("Missing");
      const body = await fs.readFile(filename);
      res.setHeader(
        "Content-Type",
        types[path.extname(filename)] || "application/octet-stream",
      );
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  })
  .listen(8000, "127.0.0.1", () =>
    console.log("Stock scanner and replay at http://127.0.0.1:8000"),
  );
