# Roadmap

## Done (v0.2.0)

| Phase | Status |
|---|---|
| 1. Foundation: MV3 manifest, build, typed messaging, per-domain access with Chrome's prompt, dynamic content scripts | Done |
| 2. Side panel UI: header, prompt, presets, saved preferences, history, undo, disable, reset, all job states | Done |
| 3. AI engine: backend, provider abstraction, Claude adapter, structured output, validation, sanitising, guard, consent | Done. **Tested only with a scripted provider** |
| 4. Persistence: per-domain, per-page and global scopes; SPA routes; dynamic content; `document_start`; no duplicate CSS | Done |
| 5. Presets: Minimalist, Dark, Larger typography, GeoCities, Custom theme | Done |
| 6. Accessibility and focus mode | Done |
| 7. Manual element picker | Done |
| 8. History: bounded, with undo/redo/reapply/edit/delete/reset | Done |
| 9. Design-system reconstruction (experimental): manifest source, MCP source, themes, reset | Manifest source tested. **MCP untested against a real server** |
| 10. Testing, security, docs | Done: 61 unit tests, 17 E2E tests covering 23 scenarios |

## Next: verification

1. **Run the live Claude path.** Make a real transform on a handful of sites (news, docs, a web app). Record prompt sizes, latency and cost per request. Tune `CLAUDE_EFFORT`, and tune how much page context is worth sending.
2. **Connect a real design-system MCP server** that is reachable from Anthropic's API. Confirm that the grounding check accepts real tool results and rejects invented components.
3. **Build a small eval set**: prompts plus page snapshots, with expected properties such as "headings larger" or "nothing essential hidden". Use it to catch prompt or model regressions.
4. **Manual pass on strict-CSP sites** and sites that restyle themselves with JavaScript.

## Later

- **Streaming progress.** Show the plan as it's generated instead of a spinner.
- **Before/after preview.** Apply AI plans to a temporary layer first and confirm before saving. The picker already stages changes this way in `src/content/preview.ts`, and the same approach could be reused.
- **Shadow DOM support.** Adopt stylesheets into open shadow roots so web components are styled too.
- **Smarter dark mode.** Compute real colour overrides from the page's palette instead of inverting.
- **Sync.** Optional `chrome.storage.sync` for small preference sets, with an export/import file for everything.
- **Per-element diffs in History.** Show which elements a change touched.
- **More providers.** The `AIProvider` interface allows other adapters, chosen with `AI_PROVIDER`.
- **Hosted backend option.** User accounts and per-user quotas, for people who don't want to run a local server. This needs real authentication, beyond the shared token.
- **Firefox/Edge.** Edge should work as is. Firefox needs a `sidebar_action` port.
- **Web Store packaging.** Icons, store listing, privacy policy, and a production backend URL in the default settings.
