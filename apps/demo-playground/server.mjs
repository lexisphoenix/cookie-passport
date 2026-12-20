import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const sdkBundlePath = path.resolve(__dirname, "../../packages/sdk/dist/index.global.js");
const PORT = Number(process.env.PORT) || 4173;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/sdk/passport.js") {
    if (!fs.existsSync(sdkBundlePath)) {
      res.writeHead(404);
      res.end("SDK bundle not built yet. Run pnpm build.");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[".js"] });
    fs.createReadStream(sdkBundlePath).pipe(res);
    return;
  }

  const fileRel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const safePath = path.resolve(publicDir, fileRel);
  if (!safePath.startsWith(publicDir) || !fs.existsSync(safePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(safePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(safePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`EU Consent Passport Playground running at http://127.0.0.1:${PORT}`);
});
