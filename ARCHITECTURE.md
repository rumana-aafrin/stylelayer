# Architecture

StyleLayer has three parts, each running somewhere different:

```
┌──────────────────────── Chrome ─────────────────────────┐          ┌──────── Backend (Node) ────────┐
│                                                          │          │                                │
│  Side panel (React)  ──messages──►  Service worker       │  HTTPS/  │  origin + token check          │
│  sidepanel.html          ◄─progress─  (router, pipeline, │  local   │  rate limit + daily cap        │
│  src/sidepanel, hooks,              access, backend     │ ───────► │  zod request validation        │
│  components, services               client)            │          │  AIProvider ─► ClaudeProvider  │──► Claude API
│        │                                │                │          │  design-system fetch/MCP       │   (+ MCP server)
│        │ chrome.storage.local (source of truth)          │          │  usage tracking                │
│        ▼                                ▼                │          └────────────────────────────────┘
│  Content script (per approved site, document_start)     │
│  src/content: style engine, DOM engine, guard, picker,  │
│  contrast fixer, page context, navigation               │
└──────────────────────────────────────────────────────────┘
```

- **The side panel** is the only UI. It lives in the extension's own page, so its DOM is never mixed with the website's.
- **The service worker** routes messages. It runs the AI pipeline and keeps content-script registration in step with the sites you approved. It is also the only part that talks to the backend.
- **The content script** renders. It reads the saved preferences for the current domain and path, then applies them. It re-renders whenever storage changes, the SPA route changes or the page is restored from the back/forward cache.
- **The backend** holds the API credentials. It validates every request and every model output, and it enforces limits.

## Source layout

```
manifest.config.ts       MV3 manifest, generated at build time (E2E variant adds localhost host permissions)
src/
  types/                 Shared domain types (Transformation, SiteProfile, HistoryEntry, Settings…)
  lib/                   Pure helpers: CSS sanitiser, selector policy, domain/path parsing, message types, ids
  ai/                    Zod schemas shared by extension and backend; normalisers for AI output
  storage/               chrome.storage access: profiles (per site + global), history, settings, write lock
  transformations/       Operations → CSS compiler, presets, render-plan composer
  accessibility/         WCAG contrast maths, colour-vision matrices, accessibility presets
  focus-mode/            Distraction heuristics and the "essential content" selector
  design-system/         Design-system manifest schema and helpers
  content/               Content script: engines, guard, picker, page context, navigation
  background/            Service worker: router, site access, backend client, AI pipeline, progress
  services/              Side-panel side: tab bridge, access requests, preset application
  hooks/                 React hooks (active tab, access, storage values, profiles, settings, job, backend status)
  components/            UI primitives (ui/), feature components, panels/
  sidepanel/             App shell, entry, Tailwind theme
server/
  app.ts, index.ts       HTTP server (Node http), routing, CORS/origin gating
  config.ts              Environment configuration
  providers/             AIProvider interface, Claude adapter, provider factory
  prompts/               System prompts and prompt builders
  routes/                /v1/transform, /v1/reconstruct, /v1/design-system/{fetch,test}
  lib/                   Body parsing, rate limiter, usage tracker, safe fetch
tests/unit, tests/e2e, tests/fixtures
examples/design-system   A small example design system
```

## Data model

Everything persistent is in `chrome.storage.local`:

| Key | Contents |
|---|---|
| `site:<domain>` | `SiteProfile`: ordered `transformations`, a `redo` stack, a `paused` flag |
| `site:*` | The global profile (transformations that apply on every approved site) |
| `history:<domain>` | Bounded `HistoryEntry[]` (prompt, timestamp, summary, action, active-ID snapshots before and after) |
| `settings` | Backend URL and token, AI consent, design-system source, defaults |

A **Transformation** is data, never code. It has these fields:

- `css`: sanitised.
- `variables`: `--sl-*` custom properties only.
- `htmlFilters`: merged into a single `html { filter }`.
- `operations`: allowlisted kinds (`hide`, `dim`, `emphasize`, `enlarge`, `simplify`, `readable`), each with a checked selector.
- `classMappings`: design system only. Classes must come from the design system's catalogue.
- `features`: runtime helpers such as `contrast-fix` and `cvd:<type>`.
- `scope`: `global`, `domain`, or `page` with a path.
- `enabled`.

**Scopes.** A page-scoped transformation matches its exact path (a trailing slash is ignored), or every path under a prefix if the scope path ends in `*`. Global, domain and page layers are composed in that order, so the more specific layer wins.

**Bounds.** These limits are set in `src/storage/keys.ts`:

- 40 transformations per profile
- 100 history entries per domain
- redo depth of 20

Writes go through a small in-process lock, so concurrent panel actions cannot lose updates.

## Rendering (content script)

`composeRenderPlan` (in `src/transformations/compose.ts`) turns the active transformations into one render plan:

1. Variables go on `:root`.
2. Filters are merged into a single `html` rule. This avoids several `filter` declarations overwriting one another.
3. Operations are compiled to CSS. For example, `hide` becomes `display: none !important`.
4. Each layer's CSS is sanitised again before use. This is defence in depth: storage could have been edited by another extension or by hand.
5. Design-system stylesheets and class mappings are added.

`StyleEngine` writes the plan into one `<style id="stylelayer-style">`. It is created at `document_start` and re-attached by a `MutationObserver` if the site removes it. If the site's CSP blocks inline styles, the engine falls back to constructable stylesheets (`adoptedStyleSheets`). Each render replaces the previous output, so CSS is never duplicated.

`DomEngine` makes the only DOM changes that aren't CSS, and all of them are reversible:

- **Class additions** (design-system mappings). They are recorded in `data-sl-classes` and removed on reset.
- **SVG colour-vision filters.** One `<svg>` per filter, inserted only while needed.
- **The contrast fixer.** It sets `data-sl-contrast` and observes new nodes, with a debounce, so it also covers content that loads later.

The **guard** (`src/content/guard.ts`) runs before any AI or preset `hide`/`dim` operation is applied. It blocks an operation if:

- the selector matches essential content (main, article, headings, forms, navigation), or
- the selector would hide more than 40% of the page's text.

Blocked operations are reported back to the panel as notes. Only operations you choose yourself (the picker, or focus-mode selections you tick) are exempt from the text-share check, and essential content is still never offered in focus mode.

**SPA navigation** is detected through the Navigation API (`navigatesuccess`), with `popstate`/`hashchange` as fallbacks. On each route change the content script renders again for the new path.

## The AI pipeline

```
panel: Apply changes
  → (first time) consent dialog showing exactly what will be sent
  → SW pipeline.runTransform
      1. check consent + site access              ─ progress: submitted
      2. content script builds PageContext         ─ analysing
         (structure, sampled text, colours, fonts, an element inventory; redacted:
          no form values or field text at all, no query strings, cookies or storage; emails and long numbers masked)
      3. POST /v1/transform → backend                ─ generating
           origin/token check, rate limit, zod-validate body
           ClaudeProvider: structured output (zod schema), cached system prompt
           output parsed against TransformPlanSchema; errors mapped (429, overload, refusal…)
      4. normalizeTransformPlan (in the extension):   ─ applying
           sanitise CSS, drop invalid selectors/operations/variables, cap sizes
      5. save transformation + history entry → storage
      6. content script re-renders from storage, runs the guard, reports back
      7. panel: success / no changes / failed, with notes, risks, unsupported items
```

Model output is never executed. There is no `eval`, no `Function` and no `innerHTML` from AI text. The schema is the contract, and anything outside it is dropped.

### Provider layer

`server/providers/types.ts` defines `AIProvider` with `transform`, `reconstruct` and `testDesignSystem`, plus `ProviderError`. Errors carry an HTTP status and a short code the panel can show.

`ClaudeProvider` uses `@anthropic-ai/sdk`:

- `client.beta.messages.parse` with Zod output formats
- the system prompt cached through `cache_control`
- effort from the environment
- the MCP connector (`mcp_servers` + `mcp_toolset`) when `DS_MCP_URL` is set

`createProvider` picks the provider from `AI_PROVIDER`. Tests inject a scripted provider through the same interface.

### Design-system reconstruction

This is an isolated, opt-in module. StyleLayer supports two sources:

1. **Manifest.** The backend fetches it from https, or http on localhost. Each fetch has a timeout and a 2 MB cap. One level of `@import` is inlined from the same origins, relative URLs are made absolute, and the result is sanitised. The manifest lists stylesheets, themes and components with their exact classes. Format: [docs/design-system-manifest.md](docs/design-system-manifest.md).
2. **MCP.** Claude queries the design-system MCP server during the request. The backend then checks that every component and class Claude used actually appears in the MCP tool results. Anything else is treated as made up and dropped.

Either way, each mapping must also pass these checks, or it is dropped and that element keeps its original design:

- the component must be in the catalogue;
- the classes must belong to that component and variant;
- confidence must be at least 0.6;
- the selector must pass the selector policy.

Elements no component covers can be styled with CSS made only of the design system's tokens. `src/design-system/tokens.ts` (`enforceTokens`) deletes any declaration that references an unknown custom property, or that redefines one other than `--sl-*`. It runs in the backend route and again in the extension pipeline.

Theme switching swaps which token set is active, which also restyles the token-styled elements. Reset removes every added class.

## Site access

The manifest asks only for `sidePanel`, `storage`, `scripting` and `activeTab`, plus `optional_host_permissions: ["*://*/*"]`. When you enable a site, the panel calls `chrome.permissions.request` for that domain's origins, and Chrome shows its own prompt.

`background/access.ts` keeps one dynamically registered content script (`document_start`, persists across sessions) whose `matches` are exactly the granted origins. This is why preferences re-apply automatically on approved sites and nowhere else. Revoking access in Settings removes the origin and unregisters it.

## Messaging

All messages are typed in `src/lib/messages.ts`:

- `BackgroundRequest` (panel → service worker)
- `ContentRequest` (→ content script)
- `Broadcast` (progress events)

The service worker classifies each sender by `sender.url`. Only pages whose URL starts with the extension's own origin can call panel-only handlers such as running AI jobs or changing access. Content scripts get a smaller handler table.
