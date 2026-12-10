// Sends ONE real transform request through a running StyleLayer backend (npm run server) to Claude,
// using a small built-in page description, and prints what came back. This makes a billed API call.
//
// Usage: npm run live-check            (backend at http://127.0.0.1:8787)
//        npm run live-check -- http://127.0.0.1:9000
// Uses BACKEND_TOKEN from the environment if your backend requires one.
const backend = (process.argv[2] ?? "http://127.0.0.1:8787").replace(/\/$/, "");
// Any well-formed extension origin passes the backend's origin check unless ALLOWED_EXTENSION_IDS is set.
const origin = `chrome-extension://${process.env.EXTENSION_ID ?? "abcdefghijklmnopabcdefghijklmnop"}`;
const headers = { "Content-Type": "application/json", Origin: origin };
if (process.env.BACKEND_TOKEN) headers["X-StyleLayer-Token"] = process.env.BACKEND_TOKEN;

const page = {
  url: "https://news.example.com/articles/city-council-budget",
  title: "City council passes budget | Example News",
  lang: "en",
  colorScheme: "light",
  baseStyles: { background: "rgb(255, 255, 255)", color: "rgb(51, 51, 51)", fontFamily: "Georgia, serif", fontSize: "15px" },
  landmarks: ["header.site-header", "nav.primary", "main#content", "aside.sidebar", "footer.site-footer"],
  headings: ["h1: City council passes budget", "h2: What changes for residents", "h2: Related stories"],
  structure: ["header.site-header > nav.primary (8 links)", "main#content > article.story (12 paragraphs)", "aside.sidebar (3 ad slots, newsletter box)", "div.cookie-banner (fixed)"],
  inventory: [
    { kind: "header", selector: "header.site-header", count: 1, sample: "Example News" },
    { kind: "nav", selector: "nav.primary", count: 1, sample: "World Politics Business Sport" },
    { kind: "link", selector: "article.story a", count: 14, sample: "budget documents" },
    { kind: "card", selector: "aside.sidebar .promo", count: 3, sample: "Subscribe for [number] a month" },
    { kind: "footer", selector: "footer.site-footer", count: 1, sample: "About Contact Privacy" },
  ],
};

async function main() {
const t0 = Date.now();
const health = await fetch(`${backend}/health`, { headers }).catch((e) => ({ ok: false, statusText: e.message }));
if (!health.ok) {
  console.error(`Backend not reachable at ${backend}: ${health.status ?? ""} ${health.statusText}. Start it with: npm run server`);
  return 1;
}
console.log("health:", await health.json());

const res = await fetch(`${backend}/v1/transform`, {
  method: "POST",
  headers,
  body: JSON.stringify({ prompt: "Make this article calmer and easier to read: larger text, more line spacing, softer colours, and tone down the sidebar.", mode: "custom", page, existingCss: "" }),
});
const body = await res.json().catch(() => null);
console.log(`\nPOST /v1/transform → HTTP ${res.status} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (!res.ok) {
  console.error(body);
  return 1;
}
const plan = body.plan ?? body;
console.log("\nsummary:", plan.summary);
console.log("tokens:", plan.tokens?.map((t) => `${t.name}=${t.value}`).join(", ") || "(none)");
console.log("operations:", plan.operations?.map((o) => `${o.op} ${o.selector}`).join("; ") || "(none)");
console.log("risks:", plan.risks?.join(" | ") || "(none)");
console.log("unsupported:", plan.unsupported?.join(" | ") || "(none)");
console.log(`\ncss (${plan.css?.length ?? 0} chars):\n${(plan.css ?? "").slice(0, 1500)}`);
if (body.usage) console.log("\nusage:", body.usage);
return 0;
}

// exitCode (not process.exit) lets open sockets close; process.exit trips a libuv assertion on Windows.
process.exitCode = await main();
