// Builds the release zips from dist/ (run `npm run build` first; `npm run package` does both):
//   release/stylelayer-<version>-webstore.zip  upload to the Chrome Web Store (manifest.json at the root)
//   release/stylelayer-<version>.zip           for testers: a "stylelayer" folder + HOW-TO-TEST.md
// Source maps are left out. Fails if dist/ looks like the E2E build or contains anything secret-like.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const manifest = JSON.parse(readFileSync(join(dist, "manifest.json"), "utf8"));
const version = manifest.version;

if (manifest.host_permissions?.length) throw new Error("dist/ is the E2E build (it has host_permissions). Run `npm run build`.");

const files = [];
const walk = (d) => readdirSync(d).forEach((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : files.push(join(d, n))));
walk(dist);
for (const f of files) {
  if (f.endsWith(".map")) continue;
  if (/sk-ant-|ANTHROPIC_API_KEY/.test(readFileSync(f, "latin1"))) throw new Error(`Secret-like text in ${f}`);
}

const stage = join(tmpdir(), `stylelayer-package-${Date.now()}`);
const ext = join(stage, "stylelayer");
mkdirSync(ext, { recursive: true });
cpSync(dist, ext, { recursive: true, filter: (src) => !src.endsWith(".map") });
cpSync(join(root, "TESTERS.md"), join(stage, "HOW-TO-TEST.md"));

const out = join(root, "release");
mkdirSync(out, { recursive: true });
const webstore = join(out, `stylelayer-${version}-webstore.zip`);
const testers = join(out, `stylelayer-${version}.zip`);
for (const z of [webstore, testers]) if (existsSync(z)) rmSync(z);

// Windows 10+ ships bsdtar, which writes zips (called by full path: Git Bash's GNU tar can't).
// Elsewhere, use the zip command.
function zip(out, cwd, entries) {
  if (process.platform === "win32") {
    execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-a", "-c", "-f", out, ...entries], { cwd });
  } else {
    execFileSync("zip", ["-r", "-q", out, ...entries], { cwd });
  }
}
// extension/ in the repository: the same built files, committed, so people who download or
// clone the repo can "Load unpacked" it straight away without Node or a build.
const repoCopy = join(root, "extension");
rmSync(repoCopy, { recursive: true, force: true });
cpSync(ext, repoCopy, { recursive: true });

zip(webstore, ext, readdirSync(ext));
zip(testers, stage, ["stylelayer", "HOW-TO-TEST.md"]);
rmSync(stage, { recursive: true, force: true });

for (const z of [webstore, testers]) console.log(`${z}  (${Math.round(statSync(z).size / 1024)} KB)`);
