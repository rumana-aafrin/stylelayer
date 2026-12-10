# StyleLayer

StyleLayer is a Chrome extension (Manifest V3) that restyles websites to fit you. You describe what you want in the side panel ("make this calmer and easier to read", "dark mode but keep the photos"). Claude plans the change, the extension checks it, and the plan is applied as injected CSS and reversible class changes. StyleLayer never edits the site's source code. Your preferences are saved per site, per page or globally, and are re-applied whenever you come back.

## Try it now (no setup)

1. Click the green **Code** button above → **Download ZIP**, and unzip it. (Or `git clone https://github.com/rumana-aafrin/stylelayer.git`.)
2. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the **`extension`** folder inside the download. It's ready to run: no Node, no build.
4. Pin StyleLayer from the puzzle-piece menu, open any article and press **Alt+L**.

Presets, accessibility aids, focus mode, the element picker and undo all work straight away. [TESTERS.md](TESTERS.md) lists what to try. Found a site it breaks? [Open an issue](https://github.com/rumana-aafrin/stylelayer/issues/new).

> Choose the `extension` folder, not the top folder. The top folder is the source code, and Chrome will say the manifest is missing.

> **Status: working prototype (v0.3.0).**
>
> - The extension, the presets and the accessibility tools all run with no AI. So do focus mode, the element picker, persistence and history.
> - Automated tests cover them.
> - The AI path has also been tested end to end, but **against a scripted test provider, not the live Claude API**. No API credentials were available while it was built.
> - The design-system MCP connector is implemented but **untested against a real MCP server**.
>
> See [Known limitations](#known-limitations).

## What's in the box

| Area | What it does |
|---|---|
| Side panel | Prompt box, presets, saved preferences, history, undo/redo, temporary disable, reset |
| Presets (no AI) | Minimalist (Scandinavian), Dark mode, Larger typography, 90s GeoCities, Custom theme (your colours/fonts), Accessibility, Focus mode |
| AI transforms | Claude returns a structured plan: summary, tokens, typography, colours, spacing, layout, element operations, accessibility notes, risks and unsupported requests. The plan is validated, sanitised and only then applied |
| Accessibility | Contrast fixer (WCAG AA maths, also runs on content that loads later), reduced motion, readable text, dyslexia-friendly spacing, stronger focus indicators, non-colour link cues, and colour-vision filters (protan/deutan/tritan). These are aids. StyleLayer does **not** claim to make a site WCAG compliant |
| Focus mode | Finds likely distractions (overlays, ads, cookie walls, sticky promos, sidebars) and hides only the ones you tick. Headings, main content, forms and navigation are never proposed |
| Element picker | Click any element and choose an action: hide, enlarge, simplify, make readable, or "ask AI to change this". You can also undo, or save the change as a rule for the whole site or this page |
| History | Bounded log of every change (prompt, domain, time, summary, before/after state). You can undo, redo, reapply, edit, delete or reset |
| Design-system rebuild (experimental) | Maps page elements to components of a real design system loaded from a manifest or an MCP server. Then applies that system's classes and themes, with theme switching and reset |

## Requirements

- Node.js 22+ (developed on Node 25)
- Chrome 120+ (side panel and `chrome.scripting` dynamic content scripts)
- For AI features: Anthropic API access (see [Configure Claude](#configure-claude))

## Quick start

```powershell
npm install
npm run build
```

Then load the extension in Chrome:

1. Open `chrome://extensions` and switch on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. Pin StyleLayer. Click its icon (or press **Alt+L**) on any website to open the side panel.
4. On a new site the panel asks you to **Enable on &lt;domain&gt;**. Chrome then shows its own permission prompt, for that domain only.

Presets, accessibility, focus mode and the picker now work. AI needs the backend.

### Run the backend

The API key lives only in the backend. The extension never sees it.

```powershell
Copy-Item .env.example .env
```

```powershell
npm run server
```

The backend listens on `http://127.0.0.1:8787` by default. The panel's header shows whether it can reach it, and **Settings → AI backend** shows the URL, an optional token and today's usage.

### Configure Claude

Use either of these:

- **Sign in in your browser** (no key to copy): run `ant auth login` with the Anthropic CLI and leave `ANTHROPIC_API_KEY` empty. The SDK picks up the profile.
- **API key**: put `ANTHROPIC_API_KEY=...` in `.env`. You can get a key from the Anthropic Console.

On Windows, `ant` has no installer yet. Install it with `go install github.com/anthropics/anthropic-cli/v2/cmd/ant@latest` or from the zips on its GitHub releases page, or use an API key.

If you use Claude Code and it warns that its own `/login` is expiring, run `/login` there first. Otherwise Claude Code may switch to the `ant` sign-in without asking.

Other settings (all in `.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `CLAUDE_MODEL` | `claude-opus-5-5` | Model used for plans |
| `CLAUDE_EFFORT` | `medium` | `low` … `max`; higher is slower and more thorough |
| `HOST`, `PORT` | `127.0.0.1`, `8787` | Where the backend listens |
| `BACKEND_TOKEN` | – | Optional shared secret. Enter the same value in Settings → AI backend |
| `ALLOWED_EXTENSION_IDS` | – | Restrict requests to your extension ID(s) |
| `RATE_LIMIT_PER_MINUTE`, `DAILY_REQUEST_LIMIT` | `12`, `300` | Request limits |
| `DS_MCP_URL`, `DS_MCP_TOKEN`, `DS_MCP_NAME` | – | Optional design-system MCP server |
| `DATA_DIR` | `server/.data` | Where usage counters are stored |

The first time you press **Apply changes**, StyleLayer shows a consent dialog. It explains, and can show you, exactly what will be sent. Nothing is sent until you allow it.

### Try the design-system rebuild

```powershell
npm run example:ds
```

This serves a small example design system on `http://localhost:8788`. In **Settings → Design system**, choose *Manifest* and enter `http://localhost:8788/northwind-ds.json`. Then open **Design system redesign** in the panel. The format is described in [docs/design-system-manifest.md](docs/design-system-manifest.md).

**Eddie (Brad Frost Web).** The same server also serves `http://localhost:8788/eddie-ds.json`, generated from Eddie's published npm packages by `npm run eddie:manifest`. Run that command once first: the file isn't in this repository, because Eddie's packages don't declare a license that allows redistributing them. Eddie is Brad Frost Web's design system; StyleLayer isn't affiliated with it. The manifest contains:

- Eddie's `bfw` and `bfw-dark` themes (735 tokens each), its fonts and its utility classes;
- the light-DOM forms of its Heading, Primary nav and Link list components.

Most Eddie components (Button, Card and others) are web components styled inside their own shadow DOM, so they can't be added to a website's existing elements. They aren't in the manifest as components. Instead, the rebuild styles the site's own buttons, inputs, cards, tables and other uncovered elements with Eddie's real tokens (for example `var(--ed-theme-button-primary-color-background-default)`). StyleLayer deletes any declaration that uses a token Eddie doesn't define, and the result says the elements were "styled with Eddie tokens", not that they are Eddie components.

Eddie's `base.css` is left out too: it makes `<body>` a flex column, which breaks most layouts. Instead, a small StyleLayer adapter (`eddie-adapter.css`) applies Eddie's body type, colours and link colours.

## Development

| Command | What it does |
|---|---|
| `npm run build` | Production build into `dist/` (side panel + background, then the content script as an IIFE) |
| `npm run watch` / `npm run watch:content` | Rebuild on change (reload the extension in `chrome://extensions` afterwards) |
| `npm run typecheck` | Type-check the extension and the backend |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Builds the E2E variant into `dist-e2e/` and runs Playwright against real Chromium |
| `npm run server` | Start the backend |
| `npm run example:ds` | Serve the example design system |
| `npm run eddie:manifest` | Regenerate the Eddie design-system manifest from its npm packages (`-- <version>` to pin another) |
| `npm run live-check` | Send one real (billed) transform through a running backend to Claude and print the plan |
| `npm run package` | Production build, then `release/stylelayer-<version>-webstore.zip` (for the Web Store) and `release/stylelayer-<version>.zip` (for testers) |
| `npm run icons` | Render `icons/icon.svg` to the 16/32/48/128 px PNGs |
| `npm run store:screenshots` | Photograph the real extension on a demo page for the Web Store listing (`store/screenshots/`) |

Playwright's Chromium is needed once: `npx playwright install chromium`.

Project layout and data flow are in [ARCHITECTURE.md](ARCHITECTURE.md). The threat model is in [SECURITY.md](SECURITY.md), the test strategy in [TESTING.md](TESTING.md), and what's next in [ROADMAP.md](ROADMAP.md).

## Publishing to the Chrome Web Store

1. Run `npm run package` and upload `release/stylelayer-<version>-webstore.zip`.
2. Copy the listing text, permission justifications and data-usage answers from [store/LISTING.md](store/LISTING.md), and the images from `store/screenshots/`.
3. Host [PRIVACY.md](PRIVACY.md) at a public address (a GitHub repository or GitHub Pages works) and give that address as the privacy policy URL. Fill in the contact address first.
4. For each update, raise `version` in `manifest.config.ts` and `package.json`, then repeat.

Users who install from the store get everything except the AI features, which need a backend they run themselves. The panel says so ("AI isn't set up") instead of failing.

Versions before 0.3.0 were called Burndown. On update, saved preferences are migrated to the new names automatically (`src/storage/migrate.ts`).

## Known limitations

- **No successful live Claude response yet.** Every AI test uses a scripted provider behind the real backend, validation and extension code. Real requests have reached Anthropic and authenticated, but stopped at the account's "credit balance too low" error, so no real plan has been applied yet. Run `npm run live-check` once credits are added.
- **The MCP design-system connector is untested.** It is wired up (`mcp_servers` + `mcp_toolset`), and its output is checked against the MCP tool results, but no real MCP server has been connected. The MCP server must be reachable from Anthropic's API, so `localhost` will not work.
- **Strict CSP sites.** StyleLayer uses a `<style>` element and falls back to constructable stylesheets when a site's CSP blocks inline styles. Sites that restyle themselves aggressively with JavaScript can still override some changes.
- **Dark mode is a filter.** The preset inverts the page and re-inverts media. It works on most sites but can look off on pages that are already dark or use many background images. An AI "dark mode" request produces real colour overrides instead.
- **Shadow DOM and iframes.** Styles reach the main document only. Content inside closed shadow roots and cross-origin iframes is not restyled.
- **Restricted pages.** Chrome does not allow extensions on `chrome://` pages, the Web Store or the PDF viewer.
- **Some first-paint flash is possible.** Saved styles are applied at `document_start`, but the preferences are read from `chrome.storage` asynchronously, so a very fast first paint can briefly show the original page.
- **The E2E build differs slightly.** `dist-e2e` pre-grants `localhost`/`127.0.0.1` and opens the picker's shadow root, so Playwright can drive it (automation cannot click Chrome's permission prompt or the toolbar icon). The production `dist` build does neither.
