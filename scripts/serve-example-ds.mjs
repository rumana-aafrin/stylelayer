// Serves examples/design-system on http://localhost:8788 so the backend can fetch it.
// Usage: npm run example:ds   then set Settings → Design system → Manifest URL to
// http://localhost:8788/northwind-ds.json
import { createServer } from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../examples/design-system/", import.meta.url));
const types = { ".json": "application/json", ".css": "text/css" };
// Only files that exist in the folder are served; request paths never touch the filesystem directly.
const files = new Set((await readdir(root)).filter((f) => types[extname(f)]));

createServer(async (req, res) => {
  let name;
  try {
    name = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname).slice(1);
  } catch {
    return res.writeHead(400).end();
  }
  if (!files.has(name)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": types[extname(name)] }).end(await readFile(join(root, name)));
}).listen(8788, "127.0.0.1", () => console.log("Example design system at http://localhost:8788/northwind-ds.json"));
