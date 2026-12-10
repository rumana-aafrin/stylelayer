# Testing

```powershell
npm run typecheck
```

```powershell
npm test
```

```powershell
npx playwright install chromium
```

```powershell
npm run test:e2e
```

## Unit tests (Vitest, `tests/unit/`)

These are pure logic tests. `chromeMock.ts` provides an in-memory `chrome.storage` and `chrome.permissions` where needed.

| File | Covers |
|---|---|
| `sanitizeCss.test.ts` | `url()` exfiltration, `@import`, `expression()`, `javascript:`, escape smuggling (`\75 rl(`), `</style>` break-out, allowed origins, icon-font and `.md\:flex` escapes that must survive |
| `selectorsAndOps.test.ts` | Selector policy (forbidden characters, whole-page selectors, child combinator allowed) and operation → CSS compilation |
| `compose.test.ts` | Scope precedence (global → domain → page), path matching, filter merging (dark + CVD), paused/disabled profiles, guard blocking, re-sanitising stored CSS at render time |
| `accessibility.test.ts` | WCAG luminance and contrast ratios, AA thresholds including large text, colour-vision correction matrices |
| `aiValidation.test.ts` | Normalising AI plans: invalid selectors and operations dropped, variables namespaced, design-system mappings limited to catalogue classes and confidence ≥ 0.6 |
| `storage.test.ts` | Per-domain and global profiles, undo/redo, toggle, edit (including moving scope), delete, reset, bounded history with state references, transformation cap |
| `server.test.ts` | Origin gating, token check, request validation, AI output sanitised before it is returned, invalid-output and provider-error mapping (rate limit, refusal), rate limiter, MCP grounding check, non-https design-system URLs refused, and `ClaudeProvider` response handling against a mocked SDK client (refusal, missing output, MCP evidence, SDK rate-limit errors, missing credentials, empty credit balance); the rebuild route sends design tokens to the model and strips CSS using invented ones |
| `designTokens.test.ts` | Design-token grounding: token names from all themes, semantic tokens offered to the model, declarations using invented tokens or redefining tokens removed (including in `@media` and `var()` fallbacks), `data:` URLs kept intact |

## End-to-end tests (Playwright, `tests/e2e/`)

These tests load the real extension (`dist-e2e`) into real Chromium (headless, `channel: "chromium"`). They drive the real side panel against static fixture sites, with the real backend (`createApp`) in front.

The only stand-in is the AI provider: `ScriptedProvider` in `harness.ts` implements the same `AIProvider` interface as `ClaudeProvider`. Each test sets what it returns. Everything downstream of the provider is the production code: backend validation, extension normalisation, storage, rendering and the guard.

### Fixtures

The fixture site files are in `tests/fixtures/site/`:

- **`article.html`**: navigation, a promo banner, main article, low-contrast text, cards, a CTA, a search form holding a "secret" value, a sidebar ad, a newsletter overlay and a footer.
- **`page2.html`**
- **`spa.html`**: pushState routing, plus a button that adds content dynamically.
- **`big.html`**: 3,000 rows.
- **`design-system.json`** and **`ds.css`**: a two-component design system.

Two fixture servers run:

- one on `127.0.0.1`, reached as `localhost` (access granted);
- one on `127.0.0.2` (no access).

### Scenarios

| # | Scenario | Spec |
|---|---|---|
| 1 | Preset applies from the panel | `persistence` |
| 2 | Preference persists across navigation within the site | `persistence` |
| 3 | …across reload | `persistence` |
| 4 | …across a full browser restart (same profile) | `persistence` |
| 5 | Preferences don't leak to other domains | `persistence` |
| 6 | Undo / redo (from History) | `controls` |
| 7 | Temporary disable and resume | `controls` |
| 8 | Reset with confirmation clears styles and storage | `controls` |
| 9 | Edit a saved preference and change its scope to one page; toggle; delete | `controls` |
| 10 | Focus mode finds distractions, never proposes essential content, hides only what's ticked | `modes` |
| 11 | Element picker: link clicks don't navigate; hide, undo, save rule; rule persists after reload | `modes` |
| 12 | Contrast fix applies to content added after load; CVD filter composes with it | `modes` |
| 13 | SPA route change applies page-scoped preferences and removes them on the way back | `modes` |
| 14 | Performance on a 3,000-element page (audit completes; DOM mutations aren't blocked) | `modes` |
| 15 | AI transform applies; `url()` to a third party is stripped; hiding `<main>` is blocked by the guard and reported; no form values or emails are sent | `ai` |
| 16 | Invalid AI output → "Transformation failed", nothing applied or stored | `ai` |
| 17 | Rate limiting is reported clearly | `ai` |
| 18 | "No changes detected" with unsupported items explained | `ai` |
| 19 | Unreachable backend fails gracefully | `ai` |
| 20 | Consent dialog shown before any data is sent, with a preview that excludes form values | `ai` |
| 21 | Design-system rebuild: real components applied, a made-up component and an invented class dropped, a low-confidence mapping skipped, theme switching, reset removes classes | `ai` |
| 22 | A site without granted access gets no content script and no styles, even with saved preferences | `access` |
| 23 | Browser pages are reported as unsupported | `access` |

### How the E2E build differs from production

`npm run build:e2e` sets `STYLELAYER_E2E=1`, which does two things:

- adds `host_permissions` for `http://localhost/*` and `http://127.0.0.1/*`. Automation can't click Chrome's permission prompt;
- opens the element picker's shadow root (it's `closed` in production) so tests can reach its buttons.

Playwright also can't click the toolbar icon, so it can't open the real side panel. Tests load `sidepanel.html?tabId=<id>` in a tab instead, which pins the panel to that site tab.

### Not covered by automation (check by hand)

- **The live Claude API.** No automated test calls Anthropic. With credentials set, run `npm run server`, then `npm run live-check` in a second terminal. It sends one billed transform for a built-in sample page through the real backend and prints the summary, tokens, operations and CSS. Then try one prompt from the side panel on a real site.
- **A real MCP design-system server.** `DS_MCP_URL` must point to a server reachable from Anthropic's API. Use **Settings → Design system → Test MCP connection**, which calls `/v1/design-system/test`.
- **The permission flow.** Covers the "Enable on <domain>" button, Chrome's prompt, and revoking access in Settings.
- **The toolbar icon and Alt+L opening the side panel.**
- **Sites with strict CSP**, to exercise the `adoptedStyleSheets` fallback (for example GitHub).

## Results at the time of writing

- `npm run typecheck`: clean.
- Unit tests: 61 passed.
- E2E: 17 tests (covering the 23 scenarios above) passed in about 2 minutes.
